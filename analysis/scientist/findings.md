# Sales — data-science findings (2020–2023, 9,994 order lines, $2.30M sales, $286.4k profit)

1. **2024 sales forecast: $873k, +19% on 2023 ($733k); Holt-Winters backtest MAPE 20.7% vs 24.5% for seasonal naive.** So what: plan for roughly the trend of the last two years (+29%, +20%), but expect any single month to miss by about a fifth.
2. **Every loss-making line is discounted: 1,871 lines lost $156.1k, equal to 55% of net profit; no undiscounted line lost money.** So what: discount policy is the single biggest profit lever.
3. **Margin turns negative at a ~22–25% discount: 29.5% at 0%, 11.9% at 1–20%, −15.3% at 21–40%, −77.4% above 40%; 90% of lines at 21–40% lose money.** So what: cap routine discounts at 20%.
4. **Binders (−$38.5k, all at 70–80% discounts), Tables (−$32.4k) and Machines (−$30.1k) account for 65% of discounted losses; Furniture earns 2.5% margin on 32% of sales.** So what: fix these three discount rules first.
5. **Regional margin gaps are discount mix: at 0% discount every region earns 27–31%, but Central sells 25.8% of revenue above 20% off (West 2.4%) and has the lowest margin (7.9% vs 14.9%) and largest losses ($56.3k).** So what: Central's problem is pricing practice, not demand.
6. **Growth comes from existing customers, not new ones: first-time customers fell 595 → 136 → 51 → 11 (2020–2023) while orders rose 74% and orders per active customer went 1.6 → 2.4; average order value fell $500 → $435.** So what: acquisition has stalled; future growth depends on retention.
7. **"At risk" customers — 131 (16.5%) high-value buyers silent for 235 days on average — hold 24.8% of sales, about as much as the 134 Champions (29.7%); top 20% of customers = 48.2% of sales.** So what: a win-back on 131 named accounts protects a quarter of revenue.
8. **Seasonality is strong (STL strength 0.86): September, November and December bring 42.9% of sales; Q4 is 37–39% of every year.** So what: stock and staffing should peak in Sep and Nov–Dec, and February (2.6% of sales) is the quiet month.

## Method notes
- Forecast: five models trained on 2020–2022 and scored on 12-step-ahead forecasts for 2023 (MAPE): Holt-Winters 20.65%, log-linear trend + month dummies 22.00%, seasonal naive 24.52%, seasonal naive × YoY growth 27.62%, SARIMA airline 27.65%. Holt-Winters (log sales, damped additive trend, additive seasonality) refit on all 48 months; 80% intervals from 5,000 bootstrap simulations.
- Robustness: 1-step-ahead rolling-origin MAPE over 2023 ranks the same, but closely: Holt-Winters 23.6%, regression 23.9%, seasonal naive 24.5%.
- Break-even: 25.4% from interpolating aggregate margin between the 20% and 30% discount levels; 22.0% from a sales-weighted regression of line margin on discount. No lines sit between 20% and 30%, so the exact point is not observed.
- RFM: quintile scores (1–5) for recency to 2023-12-31, distinct orders and sales; ordered rules in `segments.json`. Cohort = year of first order.
- Everything comes from `analysis.py`; `extras.json` holds the supporting numbers.

## Caveats
- The forecast is backtested on one year (12 points); Holt-Winters beats seasonal naive by 3.9 MAPE points on the holdout and 0.9 on the rolling check, so its edge is modest. Forecasts are medians (back-transformed from log).
- Discount results are descriptive. Discount is not randomly assigned (it is higher on some products and regions), so the break-even shows where losses happen, not the effect of changing a discount.
- Cohort retention: 98.5% of customers ordered more than once, and the 2020 cohort covers most of the base (595 of 793). Newer cohorts are small (51 and 11), so their rates are noisy.
- The data ends 2023-12-31; recency-based segments mark customers who were quiet near year-end as at risk, and some of them will order again in Q1.
