# Data quality — sales_clean.csv

Source: `analysis.py` → `quality_raw.json`. 9,994 lines · 5,009 orders · 793 customers · 1,817 products · orders 2020-01-03 → 2023-12-30 · United States only.

- **Nulls:** none in any column.
- **Duplicates:** Row ID unique. 1 exact duplicate line (Row IDs 3406/3407, order US-2020-150119, $281.37) — likely a true duplicate; impact negligible. 8 further (Order ID, Product ID) pairs repeat with different values — legitimate split lines, keep.
- **Integrity:** no zero/negative Sales or Quantity; no Ship Date before Order Date (0–7 days); every Order ID maps to one customer and one date; IDs map 1:1 to names.
- **Postal Code stored as integer:** 438 lines (MA, NJ, CT, RI, NH…) lost their leading zero. Cast to 5-char string before any map join.
- **Discount is a fixed menu** of 12 values (0–0.80). 300 lines at 80%. Discounts ≥70% occur only in 10 states (all loss-making — see findings).
- **Negative profit is common, not an error:** 1,871 lines (18.7%); 349 lines lose more than their sales value (line margin down to −275%).
- **Skewed sales:** median line $54.49, p99 $2,482, max $22,638 (Cisco TelePresence, 50% off, −$1,811). 668 lines above Q3+3·IQR carry 50.8% of sales — treat as real high-ticket items, do not trim.
- **Concentration:** top 10 lines = 5.3% of sales but 15.6% of profit; one product (Canon imageCLASS 2200 copier) = $25.2K profit, 8.8% of total.
- **Odd:** Wednesday has half the volume of other weekdays (337 orders vs 647–908) — probably a synthetic-data artefact; don't present as a business insight.
- **Customer base is near-closed:** 595 of 793 customers first appear in 2020; only 11 new in 2023 and 98.5% ordered more than once. Likely a property of the dataset; caveat any "acquisition" metric.
