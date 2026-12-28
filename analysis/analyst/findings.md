# Sales — analyst findings (2020–2023)

Totals: **$2.30M sales · $286.4K profit · 12.5% margin · 5,009 orders · 793 customers · AOV $459**.

## Findings

1. **Sales +51% in 3 years ($484K → $733K), but 2023 margin slipped to 12.7% from 13.4%** — profit grew 14% vs sales 20%; growth is being bought, not earned.
2. **2022 was the best year (sales +29.5%, profit +32.7%, margin 13.4%); 2020 the weakest (10.2% margin, $49.5K profit)** — 2021 is the only year sales fell (−2.8%) yet profit rose 24%.
3. **Ten states run at a loss: 30.7% of sales, −$98.2K profit (34% of company profit wiped out)** — Texas (−$25.7K on $170K), Ohio (−$17.0K), Pennsylvania (−$15.6K), Illinois (−$12.6K) lead; every line in these states is discounted (vs 22% elsewhere), sales-weighted discount 31.9% vs 6.1%.
4. **Lines discounted above 20% are 15.8% of sales and lose $135.4K** — losing lines in total erase 35% of the gross profit made by profitable lines; discount policy is the #1 profit lever (modeling handled by the data-science track).
5. **Furniture is 32% of sales but 2.5% margin ($18.5K profit) vs ~17% for Technology and Office Supplies** — Tables (−$17.7K, −8.6%), Bookcases (−$3.5K) and Supplies (−$1.2K) lose money; with Machines (1.8%) the sub-3%-margin group is 24.3% of sales and nets −$19.0K.
6. **Profit is concentrated: Copiers earn $55.6K at 37% margin on 6.5% of sales; the top 10 products deliver 23.5% of profit** — one copier model alone makes $25.2K; 296 of 1,817 products lose a combined $76.7K, led by Cubify 3D printers (−$12.7K across two models).
7. **Central region margin is 7.9% vs West 14.9%, and South fell from 19.2% to 7.4% in 2023** — regional margin is volatile year to year and needs its own trend view.
8. **38% of annual sales land in Q4 (stable 37–39% every year); Sept/Nov/Dec index 161/184/170 vs Feb 31** — growth came from more orders (+74% 2020→23, 2.43 orders per customer vs 1.63) while AOV fell 13% to $435.

## Recommended dashboard layout (priority order)

1. **KPI strip** — Sales, Profit, Margin, Orders, Customers, AOV with YoY delta and sparkline.
2. **Monthly sales & profit trend** — 48 months, profit-margin line on secondary axis; Q4 shading.
3. **Profit by sub-category** — diverging bar (sorted), bar width or label = sales share; losers in red.
4. **US state map — profit margin** (diverging colour), tooltip with sales, profit, avg discount.
5. **Discount vs margin** — margin by discount band (0 / ≤20% / ≤30% / ≤50% / >50%) with sales share; links to the data-science discount model.
6. **Region × year margin heatmap** — surfaces Central/South swings.
7. **Top 10 / bottom 10 products by profit** — paired tables.
8. **Seasonality index** — month-of-year bars (avg month = 100).

**Filters that matter:** Year (or date range) · Region → State · Category → Sub-Category · Segment. Ship Mode is not a useful filter (margins 12.1–13.9%; days to ship 0.0 / 2.2 / 3.2 / 5.0 for Same Day / First / Second / Standard — show once as a static fact if at all).

## Caveats

- Public sample-retail data, US only, 4 years; months with low volume (Feb 2020: $4.5K) make monthly margins noisy.
- Customer acquisition can't be judged: 75% of customers first appear in 2020 (left-censored) and only 11 are new in 2023.
- Wednesday's half-volume and the state-specific discount menu look like data-generation artefacts — present as observations, not causes.
- Segment differences are small (margin 11.6% Consumer → 14.0% Home Office); don't over-weight them.
- One exact duplicate line kept in totals (impact $281).
