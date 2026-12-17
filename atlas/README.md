# Hawaiʻi Island atlas

[Open the map](https://ka-moamoa.github.io/ulu-grove/#map). Each pin reads the public layers below at their own spatial scales. Zooming enlarges the display without adding measurements. Town names are shortcuts to example points. The terrain mask limits pins to the main island. Some coastal points lack rainfall or soil coverage, and a nearby wind cell can be offshore.

## Sources and scale

| Layer | Source and coverage | How to interpret the pin |
|---|---|---|
| Terrain | [USGS 3D Elevation Program](https://data.usgs.gov/datacatalog/data/USGS%3A35f9c4d4-b113-4c8d-8691-47c428c29a5b), six 1 arc-second elevation tiles dated 2023 or 2025, about 30 m cells | Elevation rounded to 0.5 m. Grade and downhill direction use a weighted 3 × 3 neighborhood. |
| Local relief | [USGS 3DEP, 1/3 arc-second](terrain/FINE.md), about 10 m cells | Elevations rounded to 0.2 m and interpolated for local drainage and exposure. The overview supplies the display slope and fallback terrain. |
| Soil | [USDA NRCS SSURGO](https://www.nrcs.usda.gov/resources/data-and-reports/soil-survey-geographic-database-ssurgo), HI801 and HI701 surveys, sampled at 1 arc-second cell centers | A [survey unit](soil/README.md) can contain several soils. Dominant drainage and available water storage through 1 m describe the mapped unit. Check actual soil moisture and rooting depth locally. |
| Rainfall | [UH Rainfall Atlas of Hawaiʻi](https://rainfall.geography.hawaii.edu/), 1978–2007 monthly and annual normals, about 250 m cells | [Long-term means and uncertainty](rain/README.md) help identify dry months. The standard error describes the annual mean. Individual years can vary considerably. |
| Wind | [Y.-L. Chen, UH Mānoa, distributed by PacIOOS](https://www.pacioos.hawaii.edu/metadata/wrf_hi.html), archived WRF forecasts at 10 m above ground, about 6 km grid spacing | The [wind summary](wind/README.md) uses 8,571 samples in 2023–25. Each storm replay uses 24 hourly vectors for the same UTC day as the [airport reports](../data/README.md). Local gusts and farm barriers are unresolved. |
| Roads | [U.S. Census Bureau 2025 TIGER/Line](https://www.census.gov/geographies/mapping-files/time-series/geo/tiger-line-file.html), [Hawaiʻi County roads](https://www2.census.gov/geo/tiger/TIGER2025/ROADS/tl_2025_15001_roads.zip) | Simplified lines and names help locate a pin. They cannot establish access, ownership or boundaries. |

**Rainfall credit and reuse.** Giambelluca, T.W., Q. Chen, A.G. Frazier, J.P. Price, Y.-L. Chen, P.-S. Chu, J.K. Eischeid, and D.M. Delparte (2013). [Online Rainfall Atlas of Hawaiʻi](https://doi.org/10.1175/BAMS-D-11-00228.1). *Bulletin of the American Meteorological Society*, 94, 313–316. Keep the source prominent with rainfall results and follow the [noncommercial use and citation conditions](https://rainfall.geography.hawaii.edu/how-to-cite) when sharing maps, data or derived products. PacIOOS permits free redistribution of its wind data and disclaims legal use. Consult the linked sources before reusing a layer.

## How a pin changes the field

[Storm screening](../STORM-EVIDENCE.md#how-does-a-pin-change-the-storm) uses local relief, drainage, rainfall and winds to prepare two continuous exposure patterns. The storm and run number choose how strongly each square is affected. Both layouts receive these same inputs. The mapped pattern can change storm losses, recovery and total harvest. No site penalty is applied to the healthy-tree reference table.

The model tilts the 40 × 30 m block as a single plane. Dashed contours represent one vertical meter on that plane. The view caps grade at 22% while the readout keeps the estimated grade. If the neighborhood crosses the elevation mask, slope is unavailable. Below 1% grade, the planner leaves downhill direction unspecified. On nearly level ground, choose row orientation for access and light.

The row trial picks the closest of four axes perpendicular to the downhill direction. Adjacent rows on the 5 m editing grid are 10 m apart on north–south or east–west axes and about 10.6 m apart on the diagonals. The distance between trees along a diagonal row is about 14.1 m. Check contours on the ground before staking a line.

The [Co-op’s site guidance](https://ulu.coop/site-selection) favors elevations below 1,500 ft and annual precipitation of 60–157 inches. Read warnings outside these ranges as prompts to check temperature, drainage or establishment water. A soil boundary warning means a neighboring cell maps to another unit or lacks data. These warnings are separate from the storm calculation.

Wind arrows point downwind for the most common sector among winds of at least 0.5 m/s. The wind rose shows where the fastest tenth came **from**. The most frequent sector in that subset suggests one or two upwind edges to test. A tie yields no suggested edge. A leading sector can still be a small share of the total. Compare the full distribution and both storms before choosing a row.

## Rebuilding the atlas

The browser uses the prepared layers. Python is only needed to regenerate data. Follow the [soil](soil/README.md), [rain](rain/README.md) and [wind](wind/README.md) extraction instructions. For terrain and roads, use Python 3.12, curl, NumPy, SciPy, rasterio, pyshp and Shapely. Run from this directory with a cache outside the checkout.

```sh
python3 terrain/prepare.py /tmp/ulu-terrain-cache
python3 terrain/roads.py /tmp/ulu-terrain-cache
python3 terrain/fine.py /tmp/ulu-terrain-cache
```

[Terrain preparation](terrain/prepare.py) trims overlapping borders, mosaics the source tiles and masks water surrounding the main island. [Road preparation](terrain/roads.py) simplifies and encodes selected line classes. Follow the [build instructions](../README.md#build-and-check) to bundle the updated files.
