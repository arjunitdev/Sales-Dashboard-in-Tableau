"""Sales analyst pass: data quality, KPIs, profit drivers, seasonality, products.

Usage: python3 analysis.py /path/to/sales_clean.csv
Writes kpis.json, breakdowns.json and quality_raw.json next to this script,
and prints the figures used in quality.md / findings.md.
"""
import json
import sys
from pathlib import Path

import numpy as np
import pandas as pd

OUT = Path(__file__).resolve().parent
R = lambda x: None if x is None or (isinstance(x, float) and np.isnan(x)) else round(float(x), 4)


def load(path):
    d = pd.read_csv(path)
    d["Order Date"] = pd.to_datetime(d["Order Date"])
    d["Ship Date"] = pd.to_datetime(d["Ship Date"])
    d["year"] = d["Order Date"].dt.year
    d["month"] = d["Order Date"].dt.month
    d["ship_days"] = (d["Ship Date"] - d["Order Date"]).dt.days
    return d


# ---------------------------------------------------------------- quality
def quality(d):
    q = {}
    q["rows"] = len(d)
    q["nulls"] = {k: int(v) for k, v in d.isna().sum().items() if v}
    q["dup_row_id"] = int(d["Row ID"].duplicated().sum())
    key = [c for c in d.columns if c not in ("Row ID",)]
    q["dup_full_lines_excl_rowid"] = int(d.duplicated(subset=key).sum())
    q["dup_order_product"] = int(d.duplicated(subset=["Order ID", "Product ID"]).sum())
    q["sales_le_0"] = int((d["Sales"] <= 0).sum())
    q["qty_le_0"] = int((d["Quantity"] <= 0).sum())
    q["neg_profit_lines"] = int((d["Profit"] < 0).sum())
    q["neg_profit_share"] = R((d["Profit"] < 0).mean())
    q["ship_before_order"] = int((d["ship_days"] < 0).sum())
    q["ship_days_range"] = [int(d["ship_days"].min()), int(d["ship_days"].max())]
    q["discount_values"] = sorted(map(float, d["Discount"].unique()))
    q["countries"] = d["Country/Region"].unique().tolist()
    q["date_range"] = [str(d["Order Date"].min().date()), str(d["Order Date"].max().date())]
    # one product ID -> several names / one customer ID -> several names
    q["product_ids_multi_names"] = int((d.groupby("Product ID")["Product Name"].nunique() > 1).sum())
    q["customer_ids_multi_names"] = int((d.groupby("Customer ID")["Customer Name"].nunique() > 1).sum())
    q["orders_multi_customer"] = int((d.groupby("Order ID")["Customer ID"].nunique() > 1).sum())
    q["orders_multi_date"] = int((d.groupby("Order ID")["Order Date"].nunique() > 1).sum())
    q["postal_codes_lt5_digits"] = int((d["Postal Code"].astype(str).str.len() < 5).sum())
    # outliers
    s = d["Sales"]
    q["sales_quantiles"] = {k: R(s.quantile(v)) for k, v in
                            {"p50": .5, "p90": .9, "p99": .99, "max": 1}.items()}
    iqr = s.quantile(.75) - s.quantile(.25)
    out = s > s.quantile(.75) + 3 * iqr
    q["sales_outliers_3iqr"] = int(out.sum())
    q["sales_outliers_3iqr_share_of_sales"] = R(s[out].sum() / s.sum())
    top = d.nlargest(5, "Sales")[["Order ID", "Order Date", "Product Name", "Sales", "Quantity", "Discount", "Profit"]]
    q["largest_lines"] = [{**r, "Order Date": str(r["Order Date"].date())} for r in top.to_dict("records")]
    worst = d.nsmallest(5, "Profit")[["Order ID", "Product Name", "Sales", "Discount", "Profit"]]
    q["worst_profit_lines"] = worst.to_dict("records")
    q["top10_lines_share_of_sales"] = R(s.nlargest(10).sum() / s.sum())
    q["top10_lines_share_of_profit"] = R(d.nlargest(10, "Profit")["Profit"].sum() / d["Profit"].sum())
    # margins outside [-?]
    m = d["Profit"] / d["Sales"]
    q["line_margin_min_max"] = [R(m.min()), R(m.max())]
    q["lines_margin_below_-100pct"] = int((m < -1).sum())
    q["discount_0.8_rows"] = int((d["Discount"] == .8).sum())
    k = [c for c in d.columns if c not in ("Row ID",)]
    q["exact_duplicate_row_ids"] = d.loc[d.duplicated(subset=k, keep=False), "Row ID"].tolist()
    q["short_postal_by_state"] = d.loc[d["Postal Code"].astype(str).str.len() < 5, "State"].value_counts().to_dict()
    return q


# ---------------------------------------------------------------- KPIs
def kpi_block(g):
    sales, profit = g["Sales"].sum(), g["Profit"].sum()
    orders = g["Order ID"].nunique()
    return {"sales": R(sales), "profit": R(profit), "margin": R(profit / sales),
            "orders": int(orders), "customers": int(g["Customer ID"].nunique()),
            "aov": R(sales / orders), "units": int(g["Quantity"].sum())}


def kpis(d):
    years = []
    prev = None
    for y, g in d.groupby("year"):
        k = {"year": int(y), **kpi_block(g)}
        k["sales_yoy"] = R(k["sales"] / prev["sales"] - 1) if prev else None
        k["profit_yoy"] = R(k["profit"] / prev["profit"] - 1) if prev else None
        for f in ("orders", "customers", "aov", "units", "margin"):
            k[f"_{f}_yoy"] = R(k[f] / prev[f] - 1) if prev else None
        years.append(k)
        prev = k
    # month-of-year index: avg sales in month m across years / avg monthly sales
    ym = d.groupby(["year", "month"])["Sales"].sum()
    by_m = ym.groupby(level="month").mean()
    idx = by_m / ym.mean() * 100
    month_index = [{"month": int(m), "index": R(v)} for m, v in idx.items()]
    q4 = d[d["month"] >= 10].groupby("year")["Sales"].sum() / d.groupby("year")["Sales"].sum()
    ship = (d.drop_duplicates("Order ID").groupby("Ship Mode")["ship_days"].mean().sort_values())
    out = {
        "years": [{k: v for k, v in y.items() if not k.startswith("_")} for y in years],
        "totals": kpi_block(d),
        "month_index": month_index,
        "q4_share": R(d.loc[d["month"] >= 10, "Sales"].sum() / d["Sales"].sum()),
        "ship_days": [{"mode": m, "avg_days": R(v)} for m, v in ship.items()],
    }
    extra = {"years_full": years, "q4_share_by_year": {int(k): R(v) for k, v in q4.items()}}
    return out, extra


# ---------------------------------------------------------------- breakdowns
def agg(d, by, extra_cols=()):
    g = d.groupby(list(by)).agg(sales=("Sales", "sum"), profit=("Profit", "sum")).reset_index()
    g["margin"] = g["profit"] / g["sales"]
    g["sales_share"] = g["sales"] / d["Sales"].sum()
    return g


def recs(g, name_col, extra=None):
    rows = []
    for _, r in g.iterrows():
        o = {"name": r[name_col]}
        if extra:
            o[extra[1]] = r[extra[0]]
        o.update({k: R(r[k]) for k in ("sales", "profit", "margin", "sales_share")})
        rows.append(o)
    return rows


def breakdowns(d):
    sub = agg(d, ["Sub-Category", "Category"]).sort_values("profit", ascending=False)
    reg = agg(d, ["Region"]).sort_values("profit", ascending=False)
    seg = agg(d, ["Segment"]).sort_values("profit", ascending=False)
    st = agg(d, ["State"]).sort_values("profit", ascending=False)
    prod = (d.groupby(["Product Name", "Sub-Category"])
              .agg(sales=("Sales", "sum"), profit=("Profit", "sum")).reset_index())
    p = lambda df: [{"name": r["Product Name"], "subcategory": r["Sub-Category"],
                     "sales": R(r["sales"]), "profit": R(r["profit"])} for _, r in df.iterrows()]
    return {
        "subcategory": recs(sub, "Sub-Category", ("Category", "category")),
        "region": recs(reg, "Region"),
        "segment": recs(seg, "Segment"),
        "state_top": recs(st.head(5), "State"),
        "state_bottom": recs(st.tail(5).sort_values("profit"), "State"),
        "products_top": p(prod.nlargest(10, "profit")),
        "products_bottom": p(prod.nsmallest(10, "profit")),
    }, {"category": agg(d, ["Category"]), "ship": agg(d, ["Ship Mode"]), "state": st, "sub": sub}


def main(path):
    d = load(path)
    q = quality(d)
    k, kx = kpis(d)
    b, bx = breakdowns(d)
    (OUT / "kpis.json").write_text(json.dumps(k, indent=2))
    (OUT / "breakdowns.json").write_text(json.dumps(b, indent=2))
    (OUT / "quality_raw.json").write_text(json.dumps(q, indent=2, default=str))

    pd.set_option("display.width", 200, "display.max_columns", 20)
    print("== QUALITY ==");  print(json.dumps(q, indent=1, default=str))
    print("== YEARS ==");    print(pd.DataFrame(kx["years_full"]).to_string())
    print("Q4 by year", kx["q4_share_by_year"], "overall", k["q4_share"])
    print("month index", [(m["month"], round(m["index"])) for m in k["month_index"]])
    print("ship days", k["ship_days"])
    print("== CATEGORY ==");  print(bx["category"].to_string())
    print("== SHIP MODE =="); print(bx["ship"].to_string())
    print("== SUB ==");       print(bx["sub"].to_string())
    weak = bx["sub"][bx["sub"]["margin"] < .03]
    print("weak subs (<3% margin) sales share", round(weak["sales_share"].sum(), 4),
          "profit", round(weak["profit"].sum(), 2))
    st = bx["state"]
    print("== STATES ==");  print(st.head(8).to_string()); print(st.tail(12).to_string())
    neg = st[st["profit"] < 0]
    print("neg-profit states", len(neg), "sales share", round(neg["sales_share"].sum(), 4),
          "loss", round(neg["profit"].sum(), 2))
    negs = set(neg["State"])
    inneg = d["State"].isin(negs)
    print("share of lines discounted: loss states", round((d.loc[inneg, "Discount"] > 0).mean(), 4),
          "other states", round((d.loc[~inneg, "Discount"] > 0).mean(), 4))
    print("states with any discount >=0.7:", sorted(d.loc[d["Discount"] >= .7, "State"].unique()))
    wdisc = d.groupby("State").apply(lambda g: (g.Sales * g.Discount).sum() / g.Sales.sum(), include_groups=False)
    print("sales-weighted discount: loss states", round((d.Sales[inneg] * d.Discount[inneg]).sum() / d.Sales[inneg].sum(), 4),
          "other", round((d.Sales[~inneg] * d.Discount[~inneg]).sum() / d.Sales[~inneg].sum(), 4))
    print("states ranked by sales with neg profit:")
    st2 = st.sort_values("sales", ascending=False).reset_index(drop=True)
    print(st2[st2["profit"] < 0].to_string())
    print("== REGION =="); print(pd.DataFrame(b["region"]))
    print("== SEGMENT =="); print(pd.DataFrame(b["segment"]))
    # region x year margins
    ry = d.groupby(["Region", "year"]).apply(lambda g: g["Profit"].sum() / g["Sales"].sum(),
                                             include_groups=False).unstack()
    print("region margin by year\n", ry.round(4))
    # discount bands
    bands = pd.cut(d["Discount"], [-.01, 0, .1, .2, .3, .5, .8], labels=["0", "≤10", "≤20", "≤30", "≤50", ">50"])
    db = d.groupby(bands, observed=True).agg(lines=("Sales", "size"), sales=("Sales", "sum"), profit=("Profit", "sum"))
    db["margin"] = db.profit / db.sales; db["sales_share"] = db.sales / d.Sales.sum()
    print("== DISCOUNT BANDS (context only) ==\n", db.round(4))
    # loss from lines with discount > 20%
    hi = d[d["Discount"] > .2]
    print("disc>20% lines", len(hi), "sales share", round(hi.Sales.sum() / d.Sales.sum(), 4),
          "profit", round(hi.Profit.sum(), 2))
    print("total profit from losing lines", round(d.loc[d.Profit < 0, "Profit"].sum(), 2))
    # weekday
    wd = d.groupby(d["Order Date"].dt.day_name()).agg(lines=("Sales", "size"), sales=("Sales", "sum"))
    wd["share"] = wd.sales / wd.sales.sum()
    days = d.drop_duplicates("Order ID")["Order Date"].dt.day_name().value_counts()
    print("== WEEKDAY ==\n", wd.round(4), "\norders by weekday\n", days)
    # products concentration
    prod = d.groupby("Product Name")["Profit"].sum()
    print("products", len(prod), "loss-making products", int((prod < 0).sum()),
          "their loss", round(prod[prod < 0].sum(), 2))
    print("top 10 products by profit share of profit", round(prod.nlargest(10).sum() / d.Profit.sum(), 4))
    print("== PRODUCTS TOP ==");    print(pd.DataFrame(b["products_top"]).to_string())
    print("== PRODUCTS BOTTOM =="); print(pd.DataFrame(b["products_bottom"]).to_string())
    # customers
    cust = d.groupby("Customer ID")["Order ID"].nunique()
    print("customers", len(cust), "repeat (>1 order)", round((cust > 1).mean(), 4))
    first = d.groupby("Customer ID")["year"].min().value_counts().sort_index()
    print("new customers by first year", first.to_dict())
    # monthly trend extremes
    ym = d.groupby([d.year, d.month])["Sales"].sum()
    print("best month", ym.idxmax(), round(ym.max(), 2), "worst", ym.idxmin(), round(ym.min(), 2))
    print("Q4 vs Q1 avg", round(ym[ym.index.get_level_values(1) >= 10].mean() /
                                ym[ym.index.get_level_values(1) <= 3].mean(), 3))


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else str(Path(__file__).resolve().parents[1] / "output" / "sales_clean.csv"))
