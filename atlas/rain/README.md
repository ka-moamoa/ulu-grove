# Rainfall Atlas of Hawaiʻi · 1978–2007 climate normals

**For noncommercial use with prominent attribution.** The University of Hawaiʻi [Conditions of Use and citation instructions](https://rainfall.geography.hawaii.edu/how-to-cite) govern redistribution of the gridded data and derived products. Keep the source visible with rainfall results. Contact the Atlas team before commercial redistribution. The investigators provide the estimates without warranty.

Giambelluca, T.W., Q. Chen, A.G. Frazier, J.P. Price, Y.-L. Chen, P.-S. Chu, J.K. Eischeid, and D.M. Delparte, 2013: [Online Rainfall Atlas of Hawai‘i](https://doi.org/10.1175/BAMS-D-11-00228.1). Bull. Amer. Meteor. Soc. 94, 313–316, doi: 10.1175/BAMS-D-11-00228.1.

## What a pin means

The [Atlas](https://rainfall.geography.hawaii.edu/) estimates the long-term mean rainfall across Hawaiʻi. The location query reads the containing cell on the original 0.00225° WGS84 grid, roughly 250 m. Multiple planting blocks can share one estimate. Local slope, neighboring trees, irrigation and storms can all affect actual water availability within the cell.

The source [GIS downloads](https://rainfall.geography.hawaii.edu/downloads) used here are the Hawaiʻi Island annual and 12 monthly means and the statewide annual uncertainty grid, all in millimeters. The Atlas reports uncertainty as combined standard error of the mapped mean. Year-to-year swings and the chance of drought require different data. A dry-month mean helps growers ask when to check water availability. It cannot establish irrigation needs by itself.

`rain(lat, lon)` returns `annual`, `error`, `monthly` from January to December, and the driest and wettest normal months as `dryMonth`, `driest`, `wetMonth` and `wettest`. Month numbers start at 1. The export determines the two extrema before rounding the source values to whole millimeters. Ties at the original precision use the first month. The sum of individually rounded monthly normals can differ slightly from the mapped annual normal. `annualRain(lat, lon)` provides the annual value alone for map rendering. Both functions return `null` outside mapped coverage, including unmapped coastal cells.

## Assembly and checks

Run these commands from this directory with Python 3.9+, NumPy and Node 22+. The browser uses only `rain.js` and `grid.js`. The lookup works offline without sending coordinates to a server.

```sh
folder=$(mktemp -d)
curl -fsSL https://atlas.uhtapis.org/rainfall/assets/files/GISLayers/HawaiiASCIIGrids_mm.zip -o "$folder/rain.zip"
curl -fsSL https://atlas.uhtapis.org/rainfall/assets/files/GISLayers/UncertaintyASCIIGrids_mm.zip -o "$folder/unc.zip"
python3 extract.py "$folder/rain.zip" "$folder/unc.zip"
node --test rain.test.mjs
```

The extractor checks both SHA-256 hashes, registration, dimensions, land masks and agreement between annual and summed monthly maps. Hawaiʻi Island occupies the southeastern 700 columns by 660 rows of the statewide uncertainty grid. The island grid starts at the southwest corner of longitude −156.243°, latitude 18.849°. Source rows run north to south. This extraction uses no interpolation, coast snapping or resampling.

The mask includes 179,685 mapped cells. The binary stream encodes runs of month identifiers and integer deviations from adjacent cells. The test visits all 462,000 cell centers and compares a digest against the source maps. That reference serializes each source cell in row order as 16 little-endian unsigned 16-bit integers. They represent rounded annual rainfall, rounded standard error, original driest and wettest month numbers and the 12 rounded monthly means. Missing cells use 16 zeros.
