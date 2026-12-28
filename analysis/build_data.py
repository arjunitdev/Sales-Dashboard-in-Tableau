"""Build the dashboard dataset from the original Tableau source files.

Reads original/Sales-Dashboard-Materials.zip (US dataset, ';'-separated, cp1252,
dd/mm/yyyy), joins orders to customers, products and locations, writes
  analysis/output/sales_clean.csv      (full joined table, used by the analyses)
  dashboard/public/data/sales.json     (compact columnar table for the web app)
"""
import io, json, sys, zipfile
from pathlib import Path
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
ZIP = ROOT / "original" / "Sales-Dashboard-Materials.zip"
OUT = ROOT / "analysis" / "output"
WEB = ROOT / "dashboard" / "public" / "data"


def read(z, name):
    with z.open(f"Sales Dashboard Materials/Non-EU Dataset/{name}") as f:
        return pd.read_csv(io.TextIOWrapper(f, encoding="cp1252", errors="replace"), sep=";")


def main():
    with zipfile.ZipFile(ZIP) as z:
        o, c, p, l = (read(z, n) for n in ("Orders.csv", "Customers.csv", "Products.csv", "Location.csv"))
    for col in ("Order Date", "Ship Date"):
        o[col] = pd.to_datetime(o[col], format="%d/%m/%Y")
    # Products.csv repeats 32 IDs with different names; keep the first, as Tableau's join would.
    p = p.drop_duplicates("Product ID")
    l = l.dropna(subset=["Postal Code"]).drop_duplicates("Postal Code")
    df = (o.merge(c, on="Customer ID", how="left")
            .merge(p, on="Product ID", how="left")
            .merge(l, on="Postal Code", how="left"))
    assert len(df) == len(o) and not df[["Customer Name", "Category", "State"]].isna().any().any()
    df["Postal Code"] = df["Postal Code"].astype(int).astype(str).str.zfill(5)
    df["Ship Days"] = (df["Ship Date"] - df["Order Date"]).dt.days
    OUT.mkdir(parents=True, exist_ok=True)
    df.to_csv(OUT / "sales_clean.csv", index=False)

    dims = {}
    def code(col):
        cats = sorted(df[col].unique().tolist())
        dims[col] = cats
        idx = {v: i for i, v in enumerate(cats)}
        return [idx[v] for v in df[col]]
    rows = {
        "date": df["Order Date"].dt.strftime("%Y-%m-%d").tolist(),
        "order": code("Order ID"),
        "customer": code("Customer Name"),
        "segment": code("Segment"),
        "region": code("Region"),
        "state": code("State"),
        "category": code("Category"),
        "subcategory": code("Sub-Category"),
        "product": code("Product Name"),
        "shipMode": code("Ship Mode"),
        "shipDays": df["Ship Days"].tolist(),
        "sales": df["Sales"].round(4).tolist(),
        "profit": df["Profit"].round(4).tolist(),
        "quantity": df["Quantity"].tolist(),
        "discount": df["Discount"].round(2).tolist(),
    }
    sub_to_cat = df.drop_duplicates("Sub-Category").set_index("Sub-Category")["Category"].to_dict()
    payload = {"dims": {k.replace(" ", "").replace("-", ""): v for k, v in dims.items()},
               "subcategoryCategory": sub_to_cat, "rows": rows, "n": len(df)}
    WEB.mkdir(parents=True, exist_ok=True)
    (WEB / "sales.json").write_text(json.dumps(payload, separators=(",", ":")))
    print(f"{len(df):,} lines, {df['Order Date'].min():%Y-%m-%d}..{df['Order Date'].max():%Y-%m-%d}, "
          f"sales {df['Sales'].sum():,.2f}, profit {df['Profit'].sum():,.2f}")


if __name__ == "__main__":
    main()
