# Taxflow

[Explore the live site](https://taxflow-production-de76e352.up.railway.app/)

An interactive $100 view of U.S. public spending. Choose a state, D.C., or the United States, switch government levels and fiscal years, and select a category to see what it covers. The table and CSV show full dollar amounts. Links preserve the selected view.

### Data

- [Census Bureau GS00LOCALFIN](https://data.census.gov/table/GOVSLOCALFINTIMESERIES.GS00LOCALFIN) for FY 2022–24. We use total direct expenditure by function (LF0102) for combined, state or local governments. Local represents all local governments in the selected area. D.C. has no state-only record. The individual line codes for each group are in [scripts/data.py](scripts/data.py). Transfers between governments and insurance trust payments are outside this measure.
- [OMB Historical Tables 3.1 and 3.2](https://www.whitehouse.gov/omb/information-resources/budget/historical-tables/) from the FY 2027 budget, using actual federal net outlays for FY 2022–25. Federal grants overlap with some state and local spending, so we never add those views together. Other includes the remaining functions and undistributed offsetting receipts.
- Dollar shares reflect all funding sources. They illustrate how spending is distributed and cannot track a particular tax payment. Shares below 1% join Other, which takes the smallest additional function if it would otherwise fall below 1%. Detailed views group smaller services within each parent using the same floor, then allocate the displayed parent cents by largest remainder. For example, the California FY 2024 education share separates K–12 schools, higher education, and other education and libraries. Trend charts use the selected year's category membership for all years, in nominal dollars.

### Development

Use Node 24. Run `npm ci`, then `npm run dev`. Run `npm test` to check totals, minimums, source controls and URL handling across every record. Use `npm run build` and `PORT=4371 npm start` to serve the production build locally.

Run `uv run scripts/data.py` to refresh the checked-in snapshot. Review source table definitions and the generated diff before committing revisions. Update the year choices in src/model.ts and the tests when adding new fiscal years. Values in budgets.json are in thousands of dollars. The site makes no runtime requests to data providers.

### Deployment

Railway builds the Dockerfile, runs tests and serves the compiled site with Node. The health endpoint is /health. No database, secrets, analytics or external font services are required.
