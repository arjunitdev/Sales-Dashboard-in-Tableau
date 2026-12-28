# Retail Sales Performance Dashboard

Interactive analytics for a US retailer: **9,994 order lines · 5,009 orders · 793 customers · Jan 2020 – Dec 2023 · $2.30M sales · $286.4K profit (12.5% margin)**.

A rebuild of my original Tableau dashboard as a fast static web app, backed by a reproducible Python analysis and a backtested 2024 forecast. The Tableau workbook and source files are kept in [`original/`](original/).

**Live dashboard:** https://arjunitdev.github.io/Sales-Dashboard-in-Tableau/

![Profit by sub-category](docs/subcategory-profit.png)

## Key insights

1. **Discounting drives every loss.** All 1,871 loss-making lines were discounted, and no full-price line lost money. Margin is 29.5% at full price, 11.9% at 1–20% off, −15.3% at 21–40% off and −77.4% above 40% off. It turns negative at about **25% off**.
2. **Revenue is growing faster than profit.** Sales rose 51% from 2020 to 2023 ($484K to $733K). In 2023 sales grew 20% and profit grew 14%, so the margin slipped from 13.4% to 12.7%.
3. **Ten states lose money.** They carry 30.7% of sales and lose $98.2K, which wipes out a third of company profit. Texas (−$25.7K), Ohio, Pennsylvania and Illinois lose the most. Their sales-weighted discount is 31.9%, against 6.1% in every other state.
4. **Regional gaps come from pricing, not demand.** At full price every region earns 27–31%. Central sells 25.8% of its revenue at more than 20% off (West: 2.4%), so it ends at a 7.9% margin against 14.9% for West.
5. **Furniture barely pays.** It is 32% of sales at a 2.5% margin. Tables lose $17.7K, and Copiers earn $55.6K at a 37% margin on 6.5% of sales.
6. **Growth comes from existing customers.** First-time customers fell from 595 (2020) to 11 (2023). Orders per active customer rose from 1.6 to 2.4 while the average order fell from $500 to $435.
7. **Revenue is concentrated in a few customers.** The top 20% of customers bring 48.2% of sales. 131 "At risk" customers, high value but quiet for 235 days on average, hold 24.8% of sales.
8. **Q4 is 37–39% of every year.** September, November and December alone bring 42.9% of sales, and February is the quietest month.

![US profit margin by state](docs/state-margin-map.png)

## 2024 forecast

**$873K for 2024 (+19% on 2023)**, from a Holt-Winters model on log sales with a damped trend and monthly seasonality. Each month has an 80% prediction interval from 5,000 bootstrap simulations.

| Model, backtested on 2023 (12 months ahead) | MAPE |
|---|---|
| **Holt-Winters ETS (chosen)** | **20.7%** |
| Log-linear trend + month effects | 22.0% |
| Seasonal naive (baseline) | 24.5% |
| SARIMA(0,1,1)(0,1,1)₁₂ | 27.6% |

The forecast beats the baseline, though not by much, so any single month can miss by about a fifth.

![2024 forecast](docs/forecast.png)

![Margin by discount level](docs/discount-margin.png)

## The dashboard

- **Filters:** year, region → state, category → sub-category and segment. Every chart and KPI recomputes in the browser, and clicking a bar or a state filters too. Filters are kept in the URL so a view can be shared.
- **KPIs:** sales, profit, margin, orders, AOV and customers, each with change vs the prior year and a monthly sparkline.
- **Views:**
  - Key findings
  - Sales and profit trend
  - Seasonality index
  - Profit by sub-category
  - Margin by discount level
  - US state margin map
  - Region × year margin heatmap
  - Top and bottom 10 products
  - 2024 forecast
  - RFM customer segments and cohort retention
- **Design:** light and dark themes, a colour-blind-safe palette and a table view behind every chart.

## Stack

| Layer | Tools |
|---|---|
| Analysis | Python, pandas, statsmodels (ETS, SARIMA, STL), SciPy, scikit-learn |
| App | Vite 8, React 19, TypeScript (strict), Tailwind CSS 4, Apache ECharts 6 |
| Hosting | Static build, deployed to GitHub Pages by `.github/workflows/deploy-pages.yml` |

```bash
# rebuild data, analyses and dashboard JSON
pip install -r analysis/requirements.txt
python analysis/run_all.py

# run the dashboard
cd dashboard && npm ci && npm run dev
```

## Repository

```
analysis/   build_data.py (cleans and joins the source CSVs) · analyst/ · scientist/ · run_all.py
dashboard/  web app (src/), data the app reads (public/data/)
original/   Tableau workbook, screenshots and source data from the first version
docs/       chart images used above
```

## Notes

- **Data:** Superstore-style sample retail data (US only), taken from the original project's source files. The CSVs use `;`, Windows-1252 encoding and day-first dates. 32 product IDs repeat with different names; the first name is kept. Postal codes are padded to 5 digits.
- **Discounts:** the findings describe what happened, not what changing a discount would do, because discounts are not randomly assigned. There are no lines between 20% and 30% off, so the 25% break-even is interpolated.
- **Customers:** 75% of customers first appear in 2020, when the data starts, so acquisition trends are only indicative.
- **Reproducibility:** every number above comes from `analysis/analyst/analysis.py` or `analysis/scientist/analysis.py`. Their write-ups are in each folder's `findings.md`.

**Author:** Arjun S.
