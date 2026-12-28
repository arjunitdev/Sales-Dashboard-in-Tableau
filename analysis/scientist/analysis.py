"""Sales dashboard - data-science layer.

Usage: python analysis.py /path/to/sales_clean.csv
Writes forecast.json, segments.json, discount.json, extras.json next to this script.

Sections
 1. Monthly sales forecast for 2024 (backtest: train 2020-2022, test 2023, 12-step-ahead).
 2. Discount -> profit (bands, break-even, loss-making discounted lines).
 3. Customers: RFM segments as of 2023-12-31, annual cohort retention, Pareto concentration.
 4. Extras: seasonality strength, peak months, growth.
"""
import json
import sys
import warnings
from pathlib import Path

import numpy as np
import pandas as pd
import statsmodels.api as sm
from statsmodels.tsa.holtwinters import ExponentialSmoothing
from statsmodels.tsa.seasonal import STL
from statsmodels.tsa.statespace.sarimax import SARIMAX

warnings.filterwarnings("ignore")
OUT = Path(__file__).resolve().parent
RNG_SEED = 42
ALPHA = 0.20  # 80% intervals
Z80 = 1.2815515655446004


def r4(x):
    if x is None or (isinstance(x, float) and not np.isfinite(x)):
        return None
    return round(float(x), 4)


def mape(actual, pred):
    a, p = np.asarray(actual, float), np.asarray(pred, float)
    return float(np.mean(np.abs((a - p) / a)) * 100)


# --------------------------------------------------------------------------- data
df = pd.read_csv(sys.argv[1], parse_dates=["Order Date", "Ship Date"])
monthly = df.set_index("Order Date")["Sales"].resample("MS").sum().asfreq("MS")
assert len(monthly) == 48, len(monthly)

# --------------------------------------------------------------------------- 1. forecast
H = 12


def fc_snaive(y, h):
    last = y.iloc[-12:].values
    mean = np.tile(last, int(np.ceil(h / 12)))[:h]
    # 80% PI from seasonal-naive residual sd (sqrt(k) growth per full season ahead)
    resid = (y - y.shift(12)).dropna()
    sd = resid.std(ddof=1)
    k = np.arange(h) // 12 + 1
    return mean, mean - Z80 * sd * np.sqrt(k), mean + Z80 * sd * np.sqrt(k)


def fc_snaive_drift(y, h):
    """Seasonal naive scaled by trailing year-over-year growth (last 12m / prior 12m)."""
    g = y.iloc[-12:].sum() / y.iloc[-24:-12].sum()
    mean = np.tile(y.iloc[-12:].values, int(np.ceil(h / 12)))[:h] * g
    return mean, None, None


def fc_ets(y, h, sims=True):
    """Holt-Winters on log sales: additive damped trend + additive seasonality (=multiplicative on level)."""
    ly = np.log(y)
    m = ExponentialSmoothing(ly, trend="add", damped_trend=True, seasonal="add",
                             seasonal_periods=12, initialization_method="estimated").fit(optimized=True)
    mean_log = m.forecast(h).values
    if not sims:
        return np.exp(mean_log), None, None
    s = m.simulate(h, repetitions=5000, error="add", random_errors="bootstrap",
                   random_state=RNG_SEED)
    s = np.exp(np.asarray(s))
    return np.exp(mean_log), np.percentile(s, 10, axis=1), np.percentile(s, 90, axis=1)


def fc_sarima(y, h):
    """Airline model SARIMA(0,1,1)(0,1,1)12 on log sales."""
    m = SARIMAX(np.log(y), order=(0, 1, 1), seasonal_order=(0, 1, 1, 12)).fit(disp=False)
    f = m.get_forecast(h)
    ci = f.conf_int(alpha=ALPHA)
    return np.exp(f.predicted_mean.values), np.exp(ci.iloc[:, 0].values), np.exp(ci.iloc[:, 1].values)


def _design(idx, t0):
    t = ((idx.year - t0.year) * 12 + (idx.month - t0.month)).values.astype(float)
    X = pd.get_dummies(pd.Categorical(idx.month, categories=range(1, 13)), drop_first=True).astype(float)
    X.insert(0, "trend", t)
    return sm.add_constant(X, has_constant="add")


def fc_reg(y, h):
    """OLS on log sales: linear trend + 11 month dummies; 80% PI on log scale."""
    t0 = y.index[0]
    X = _design(y.index, t0)
    m = sm.OLS(np.log(y.values), X.values).fit()
    fidx = pd.date_range(y.index[-1] + pd.offsets.MonthBegin(1), periods=h, freq="MS")
    pr = m.get_prediction(_design(fidx, t0).values).summary_frame(alpha=ALPHA)
    return (np.exp(pr["mean"].values), np.exp(pr["obs_ci_lower"].values),
            np.exp(pr["obs_ci_upper"].values))


MODELS = {
    "seasonal naive": fc_snaive,
    "seasonal naive x YoY growth": fc_snaive_drift,
    "Holt-Winters ETS (log, damped additive trend, seasonal)": fc_ets,
    "SARIMA(0,1,1)(0,1,1)12 on log": fc_sarima,
    "Regression: log-linear trend + month dummies": fc_reg,
}

train, test = monthly[:"2022-12"], monthly["2023-01":"2023-12"]
cands, backtest_preds = [], {}
for name, fn in MODELS.items():
    pred = fn(train, H)[0]
    backtest_preds[name] = pred
    cands.append({"name": name, "mape": r4(mape(test.values, pred)),
                  "annual_2023_error_pct": r4((pred.sum() / test.sum() - 1) * 100)})

# Rolling-origin robustness check: 1-step-ahead forecasts across 2023 (origin = each month-end 2022-12..2023-11)
rolling = {}
for name, fn in MODELS.items():
    errs = []
    for k in range(12):
        tr = monthly[: 36 + k]
        p = fn(tr, 1)[0] if name != "Holt-Winters ETS (log, damped additive trend, seasonal)" else fn(tr, 1, sims=False)[0]
        a = monthly.iloc[36 + k]
        errs.append(abs(a - p[0]) / a)
    rolling[name] = r4(np.mean(errs) * 100)

baseline_val = next(c["mape"] for c in cands if c["name"] == "seasonal naive")
best = min(cands, key=lambda c: c["mape"])
beats_baseline = best["name"] != "seasonal naive"

# Refit best on full history; PI. If best has no PI method, fall back to best model that does.
best_fn = MODELS[best["name"]]
mean, lo, hi = best_fn(monthly, H)
pi_source = best["name"]
if lo is None:
    # pick the best candidate with a native PI, scale its relative interval around the chosen mean
    pi_cands = [c for c in sorted(cands, key=lambda c: c["mape"]) if c["name"] not in
                ("seasonal naive x YoY growth",)]
    pi_source = pi_cands[0]["name"]
    m2, l2, h2 = MODELS[pi_source](monthly, H)
    lo, hi = mean * l2 / m2, mean * h2 / m2

fidx = pd.date_range("2024-01-01", periods=H, freq="MS")
series = [{"month": d.strftime("%Y-%m"), "actual": r4(v), "forecast": None, "lo": None, "hi": None}
          for d, v in monthly.items()]
series += [{"month": d.strftime("%Y-%m"), "actual": None, "forecast": r4(m), "lo": r4(l), "hi": r4(h)}
           for d, m, l, h in zip(fidx, mean, lo, hi)]

fc_total = float(np.sum(mean))
forecast = {
    "method": best["name"] + (" (refit on 2020-01..2023-12)" if beats_baseline else ""),
    "backtest": {
        "metric": "MAPE",
        "value": best["mape"],
        "test_period": "2023-01..2023-12",
        "baseline": "seasonal naive",
        "baseline_value": baseline_val,
        "candidates": [{"name": c["name"], "mape": c["mape"]} for c in cands],
    },
    "series": series,
    "note": (f"Solid line is actual monthly sales 2020-2023; the 2024 line is the {best['name']} forecast "
             f"(total ${fc_total:,.0f}) and the band is the 80% prediction interval, so roughly 1 month in 5 "
             f"should land outside it."),
}
(OUT / "forecast.json").write_text(json.dumps(forecast, indent=2))

# --------------------------------------------------------------------------- 2. discount
d = df.copy()
bins = [-0.001, 0.0, 0.2, 0.4, 1.0]
labels = ["0%", "1-20%", "21-40%", "41-80%"]
d["band"] = pd.cut(d["Discount"], bins=bins, labels=labels)
bands = d.groupby("band", observed=True).agg(lines=("Sales", "size"), sales=("Sales", "sum"),
                                              profit=("Profit", "sum"))
bands["margin"] = bands.profit / bands.sales
bands_extra = d.groupby("band", observed=True).agg(loss_line_share=("Profit", lambda s: (s < 0).mean()))

# Break-even: aggregate margin per distinct discount level, linear interpolation at first sign change.
lvl = d.groupby("Discount").agg(lines=("Sales", "size"), sales=("Sales", "sum"), profit=("Profit", "sum"))
lvl["margin"] = lvl.profit / lvl.sales
lvl["loss_share"] = d.groupby("Discount")["Profit"].apply(lambda s: (s < 0).mean())
breakeven = None
xs, ys = lvl.index.values, lvl.margin.values
for i in range(1, len(xs)):
    if ys[i - 1] > 0 >= ys[i]:
        breakeven = xs[i - 1] + (0 - ys[i - 1]) * (xs[i] - xs[i - 1]) / (ys[i] - ys[i - 1])
        break
# Line-level check: sales-weighted OLS of line margin on discount
d["line_margin"] = d.Profit / d.Sales
wls = sm.WLS(d.line_margin, sm.add_constant(d.Discount), weights=d.Sales).fit()
breakeven_wls = -wls.params["const"] / wls.params["Discount"]

loss = d[(d.Discount > 0) & (d.Profit < 0)]
loss_sub = loss.groupby("Sub-Category").Profit.sum().sort_values()
loss_reg = loss.groupby("Region").Profit.sum().sort_values()
all_loss = d[d.Profit < 0]

discount = {
    "bands": [{"band": b, "lines": int(r.lines), "sales": r4(r.sales), "profit": r4(r.profit),
               "margin": r4(r.margin)} for b, r in bands.iterrows()],
    "breakeven_discount": r4(breakeven),
    "loss_lines": int(len(loss)),
    "loss_total": r4(loss.Profit.sum()),
    "loss_by_subcategory": [{"name": k, "loss": r4(v)} for k, v in loss_sub.items()],
}
(OUT / "discount.json").write_text(json.dumps(discount, indent=2))

# --------------------------------------------------------------------------- 3. customers
AS_OF = pd.Timestamp("2023-12-31")
c = df.groupby("Customer ID").agg(last=("Order Date", "max"), first=("Order Date", "min"),
                                  F=("Order ID", "nunique"), M=("Sales", "sum"))
c["R"] = (AS_OF - c["last"]).dt.days
c["r"] = pd.qcut(c.R.rank(method="first", ascending=False), 5, labels=[1, 2, 3, 4, 5]).astype(int)
c["f"] = pd.qcut(c.F.rank(method="first"), 5, labels=[1, 2, 3, 4, 5]).astype(int)
c["m"] = pd.qcut(c.M.rank(method="first"), 5, labels=[1, 2, 3, 4, 5]).astype(int)
c["fm"] = (c.f + c.m) / 2

SEG_RULES = [  # evaluated in order, first match wins
    ("Champions", "R score >= 4 and avg(F,M) score >= 4", lambda x: (x.r >= 4) & (x.fm >= 4)),
    ("Loyal", "R score >= 3 and avg(F,M) score >= 3", lambda x: (x.r >= 3) & (x.fm >= 3)),
    ("Promising", "R score >= 4 and avg(F,M) score < 3", lambda x: (x.r >= 4)),
    ("Needs attention", "R score = 3 and avg(F,M) score < 3", lambda x: (x.r == 3)),
    ("At risk", "R score <= 2 and avg(F,M) score >= 3", lambda x: (x.r <= 2) & (x.fm >= 3)),
    ("Hibernating", "R score <= 2 and avg(F,M) score < 3", lambda x: (x.r <= 2)),
]
c["segment"] = None
for name, _, rule in SEG_RULES:
    mask = c.segment.isna() & rule(c)
    c.loc[mask, "segment"] = name
assert c.segment.notna().all()

tot_c, tot_s = len(c), c.M.sum()
segs = []
for name, rule_txt, _ in SEG_RULES:
    g = c[c.segment == name]
    segs.append({"name": name, "rule": rule_txt, "customers": int(len(g)),
                 "share_customers": r4(len(g) / tot_c), "share_sales": r4(g.M.sum() / tot_s),
                 "avg_recency_days": r4(g.R.mean()), "avg_orders": r4(g.F.mean()),
                 "avg_sales": r4(g.M.mean())})

srt = c.M.sort_values(ascending=False)
pareto = {"top10_share_sales": r4(srt.iloc[: int(np.ceil(0.1 * tot_c))].sum() / tot_s),
          "top20_share_sales": r4(srt.iloc[: int(np.ceil(0.2 * tot_c))].sum() / tot_s)}

df["year"] = df["Order Date"].dt.year
yrs_by_cust = df.groupby("Customer ID")["year"].apply(set)
c["cohort"] = c["first"].dt.year
cohorts, cohort_any_later = [], {}
for y in sorted(c.cohort.unique()):
    ids = c.index[c.cohort == y]
    nxt = None if y >= 2023 else float(np.mean([(y + 1) in yrs_by_cust[i] for i in ids]))
    later = None if y >= 2023 else float(np.mean([any(v > y for v in yrs_by_cust[i]) for i in ids]))
    cohorts.append({"cohort": int(y), "customers": int(len(ids)), "retained_next_year": r4(nxt)})
    cohort_any_later[int(y)] = r4(later)
active_by_year = df.groupby("year")["Customer ID"].nunique()
repeat_any = float((c.F > 1).mean())

segments = {"method": "RFM quintile scores (1-5) on recency (days to 2023-12-31), frequency (distinct orders) "
                      "and monetary (sales); segments assigned by the ordered rules below.",
            "as_of": "2023-12-31", "segments": segs, "pareto": pareto, "cohorts": cohorts}
(OUT / "segments.json").write_text(json.dumps(segments, indent=2))

# --------------------------------------------------------------------------- 4. extras
stl = STL(np.log(monthly), period=12, robust=True).fit()
F_season = max(0.0, 1 - np.var(stl.resid) / np.var(stl.seasonal + stl.resid))
F_trend = max(0.0, 1 - np.var(stl.resid) / np.var(stl.trend + stl.resid))
mshare = df.groupby(df["Order Date"].dt.month).Sales.sum() / df.Sales.sum()
yearly = df.groupby("year").agg(sales=("Sales", "sum"), profit=("Profit", "sum"),
                                orders=("Order ID", "nunique"), customers=("Customer ID", "nunique"))
yearly["margin"] = yearly.profit / yearly.sales
yearly["aov"] = yearly.sales / yearly.orders
cat = df.groupby("Category").agg(sales=("Sales", "sum"), profit=("Profit", "sum"))
cat["margin"] = cat.profit / cat.sales
sub = df.groupby("Sub-Category").agg(sales=("Sales", "sum"), profit=("Profit", "sum"))
sub["margin"] = sub.profit / sub.sales
reg = df.groupby("Region").agg(sales=("Sales", "sum"), profit=("Profit", "sum"),
                               avg_discount=("Discount", "mean"))
reg["margin"] = reg.profit / reg.sales
q4 = df[df["Order Date"].dt.month >= 10].groupby("year").Sales.sum() / yearly.sales

extras = {
    "backtest_detail": cands,
    "rolling_origin_1step_mape_2023": rolling,
    "beats_seasonal_naive": beats_baseline,
    "pi_source": pi_source,
    "forecast_2024_total": r4(fc_total),
    "forecast_2024_total_lo_sum": r4(float(np.sum(lo))),
    "forecast_2024_total_hi_sum": r4(float(np.sum(hi))),
    "actual_2023_total": r4(monthly["2023"].sum()),
    "stl_seasonal_strength": r4(F_season), "stl_trend_strength": r4(F_trend),
    "month_share_of_sales": {int(k): r4(v) for k, v in mshare.items()},
    "q4_share_by_year": {int(k): r4(v) for k, v in q4.items()},
    "yearly": {int(k): {kk: r4(vv) for kk, vv in v.items()} for k, v in yearly.to_dict("index").items()},
    "category": {k: {kk: r4(vv) for kk, vv in v.items()} for k, v in cat.to_dict("index").items()},
    "subcategory_margin_sorted": {k: r4(v) for k, v in sub.margin.sort_values().items()},
    "subcategory_profit_sorted": {k: r4(v) for k, v in sub.profit.sort_values().items()},
    "region": {k: {kk: r4(vv) for kk, vv in v.items()} for k, v in reg.to_dict("index").items()},
    "discount_levels": {str(k): {kk: r4(vv) for kk, vv in v.items()} for k, v in lvl.to_dict("index").items()},
    "band_loss_line_share": {k: r4(v) for k, v in bands_extra.loss_line_share.items()},
    "breakeven_wls_line_level": r4(breakeven_wls),
    "wls_slope_margin_per_unit_discount": r4(wls.params["Discount"]),
    "loss_by_region_discounted": {k: r4(v) for k, v in loss_reg.items()},
    "all_loss_lines": int(len(all_loss)), "all_loss_total": r4(all_loss.Profit.sum()),
    "undiscounted_loss_lines": int(((d.Discount == 0) & (d.Profit < 0)).sum()),
    "discounted_loss_share_of_all_loss": r4(loss.Profit.sum() / all_loss.Profit.sum()),
    "total_profit": r4(df.Profit.sum()), "total_sales": r4(df.Sales.sum()),
    "repeat_customer_share": r4(repeat_any),
    "cohort_retained_any_later_year": cohort_any_later,
    "active_customers_by_year": {int(k): int(v) for k, v in active_by_year.items()},
    "customers_total": int(tot_c),
}
rb = d.groupby(["Region", "band"], observed=True).agg(s=("Sales", "sum"), p=("Profit", "sum"))
extras["region_margin_at_zero_discount"] = {r: r4(rb.loc[(r, "0%"), "p"] / rb.loc[(r, "0%"), "s"])
                                            for r in sorted(d.Region.unique())}
extras["region_sales_share_over_20pct_discount"] = {
    r: r4(g.Sales[g.Discount > 0.2].sum() / g.Sales.sum()) for r, g in d.groupby("Region")}
extras["binders_loss_at_70_80pct"] = r4(loss[(loss["Sub-Category"] == "Binders") & (loss.Discount >= 0.7)].Profit.sum())
extras["loss_as_share_of_net_profit"] = r4(-loss.Profit.sum() / df.Profit.sum())
extras["sep_nov_dec_share"] = r4(mshare.loc[[9, 11, 12]].sum())
(OUT / "extras.json").write_text(json.dumps(extras, indent=2))
print(json.dumps({k: extras[k] for k in ["backtest_detail", "rolling_origin_1step_mape_2023", "pi_source",
                                          "forecast_2024_total", "forecast_2024_total_lo_sum",
                                          "forecast_2024_total_hi_sum", "actual_2023_total"]}, indent=1))
