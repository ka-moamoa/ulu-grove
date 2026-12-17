# Budget, nursery and co-op supply

## Try a comparison

1. In **Budget**, expand **Edit prices, yield, costs and labor**. Pick the calendar year for year 1. Both layouts use the same rates.
2. Set your saleable percentage, labor rate, annual fixed costs, pruning equipment rental per tree cut and windbreak spacing. Open a crop for price, yield, stock and labor settings. The planting and upkeep entries cover one whole cell, including all starts in a bed. Windbreak settings apply per seedling. **Apply to both** saves. **Load samples** only fills in the form until applied.
3. Use the ten-year comparison to see sales, operating costs, the first break-even year and losses in the applied storm. Select a year to review crop sales, input costs and monthly work. Annual, crop, labor and nursery CSVs include both layouts as alternatives.
4. **Nursery** lists stock by planting month. A replacement flag identifies additional stock after a storm. Allow lead time before that month for ordering, propagation and site preparation.
5. In **Co-op**, export one layout per farm. Combine files locally, inspect monthly saleable pounds and annual starts, or export a combined supply CSV.

## How the figures work

These are planning examples in nominal USD. Replace all sample rates with your own estimates. They are neither Co-op purchase offers nor financial advice. The [Co-op economic overview](https://ulu.coop/breadfruit-economic-returns-overview) explains the role of early co-crops in orchard cash flow. This model does not reproduce those return estimates.

| Quantity | Calculation |
| --- | --- |
| ʻUlu lb | Use the projected harvest after age, management, any pruning and the applied storm. Pruning already enters the orchard model, so the budget applies no second penalty. |
| Other crops | Scale the example lb per cell in equal steps from first bearing year to maturity. Multiply by the cell's light factor and pruning factor once each. Unproductive species earn no sales. |
| Revenue | Multiply harvested pounds by the shared saleable fraction and each crop's USD/lb. All saleable pounds are assumed sold. |
| Labor | Add planting, care, pruning and harvest hours at the shared hourly rate, including owner hours. Harvest minutes apply to all harvested pounds. |
| Costs | Add planting materials, annual upkeep, labor, rental and annual fixed costs. Rental defaults to zero and is charged once for each tree actually pruned, even if pruning labor is entered as zero. |
| Operating cash | Subtract all modeled costs from sales. The running balance sums this amount from year 1. Break-even is the first nonnegative year from the first year with costs or sales, even if a later loss brings the balance below zero. |
| Storm losses | Subtract actual storm-scenario sales or operating cash from the corresponding no-storm value. The benchmark reuses the same location, schedule and separate stress settings. Negative losses are gains. The lost-sales column is informational and never charged again. |
| Nursery | Count each new tree, bed or path segment at establishment, including successors. Kalo and ʻuala receive one set of starts annually while active. Other beds are established once. Adjusting starts changes quantities, independent of whole-bed costs and yield. |
| Windbreaks | Divide each selected edge length by spacing and round up separately. Buy that many seedlings in January of year 1, plus a full replacement the following January if a windbreak fails during the applied storm. This is an expense assumption only. |

Use the [Hawaiʻi ʻUlu Cooperative management calendar](https://ulu.coop/management-calendar) for seasonal context. Monthly fractions, labor hours, rates, stock counts and co-crop yields are illustrative. The model assigns 5%, 10%, 20%, 25%, 20%, 15% and 5% of annual ʻulu pounds to June through December. Pruning falls in February or at planting if later. Planting follows the cell's recorded month. Each active year carries full annual care and upkeep, with care spread across remaining months in the first year. Loʻi kalo and ʻuala have one harvest per year after an initial 10 or 5 months respectively. Other co-crops distribute pounds evenly across active months.

Storm damage directly changes ʻulu production, availability of stock and labor. Co-crop output can change indirectly with shading. The timing of the storm inside a year does not redistribute that year's remaining harvest. Water works, infrastructure beyond modeled cells and windbreaks, livestock, land, storm cleanup, tax, interest and inflation require separate estimates. A calendar year labels the simulation for combining farms. It does not forecast weather.

## Sharing without a full plan

The supply JSON contains a schema tag, 128-bit random tab code, calendar start year, monthly saleable pounds rounded to tenths per crop, and annual crop starts by kind. It excludes pins, map geometry, varieties, names, costs, prices, labor, paths and windbreaks. Obtain consent before sharing. Unusual quantities or cropping patterns may still identify a farm. Files are editable and carry no authentication.

The app reads selected files in the current tab. There is no automatic upload or persistent co-op registry. A and B share the same random code, preventing their accidental addition as separate farms. The code also blocks a second import of a farm until you remove its earlier file. Reloading clears imports and creates a new code. Check for repeat farms from different tabs and sessions. Uncheck **Include this layout** when aggregating other farms alone. The annual count includes farms with a plan covering that year even if they report no crop. The supply CSV uses one row per calendar year and crop, including the monthly totals and starts for those farms.

Run `node --test budget.test.mjs` for budget validation, reconciliation, pruning, succession, storm replacement, supply file and CSV checks.
