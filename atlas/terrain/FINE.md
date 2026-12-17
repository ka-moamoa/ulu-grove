# Local relief on Hawaiʻi Island

The field view uses a finer companion to the island overview. Both come from the [USGS 3D Elevation Program](https://data.usgs.gov/datacatalog/data/USGS%3A3a81321b-c153-416f-98b7-cc8e5f0e17c3). The local layer has one elevation value every third of an arc-second, about 9.7 m east to west and 10.3 m north to south at this latitude. The overview uses one arc-second, about 30 m.

On a 40 × 30 m plot, the local layer spans roughly four grid intervals by three. Adjacent planting spots can share the same source samples. The app interpolates elevations between their centers. This helps distinguish a slope or a broad hollow. A small berm, ditch, loʻi inlet, building or windbreak may be absent from the terrain data. Check drainage, water access and wind exposure on the ground before laying out a field.

The [field model](../../src/siteEffects.js) checks its central sample area before selecting the finer grid. If local data are missing there, it uses the coarser overview for the whole calculation. Soil, rainfall and modeled winds keep their [own spatial scales](../README.md). The resulting wetness and exposure patterns describe a planning scenario. Elevation alone cannot establish where saturated soil or storm gusts occurred.

## What a pin loads

The web page requests one to four compressed files from the same site. Each covers 0.1° on a side, roughly 10 × 11 km. File names identify a broad area to the host. Requests omit the exact pin and referrer. The standalone build embeds the same files and reads them locally. There are 126 files totaling 47,252,464 bytes.

`await loadRelief({lat,lon})` resolves to a synchronous function of latitude and longitude. It returns elevation in metres or `null` when data are missing. A 36-cell buffer brings in adjacent chunks for queries at least 250 m from the pin in any direction. A failed request can be retried on the next pin. Up to eight recently used chunks stay cached.

## Source and processing

The [historical USGS GeoTIFFs](https://prd-tnm.s3.amazonaws.com/index.html?prefix=StagedProducts/Elevation/13/TIFF/historical/) are in NAD83 geographic coordinates. The dates identify product releases. Survey dates can vary within each tile.

| Release | Source tile IDs |
|---|---|
| 2023-05-22 | n19w156, n20w157, n21w156 |
| 2025-06-11 | n20w155, n20w156, n21w157 |

[fine.py](fine.py) checks the source SHA-256 digests, coordinate system and grid alignment. It removes the overlapping six-cell margins and reads 1,080 × 1,080 windows directly from the source grid. The tile origin is 20.30° N, 156.10° W. File coordinates increase eastward and southward.

The encoder masks missing values and exact sea-level zeros. This conservative choice can omit real ground at sea level. Bilinear interpolation requires all four cell centers to have data, avoiding artificial drops at the coast. The separate overview mask determines where users can place pins.

Elevation is rounded to 0.2 m increments. This adds up to about 0.1 m of rounding error, separate from the source DEM's uncertainty. Valid integer codes are `round(5 × metres) + 40`. Code zero means missing. The file stores signed differences from the median of the left, upper and upper-plus-left-minus-diagonal predictions. The first row uses the left neighbor, the first column uses the upper neighbor, and the first pixel uses zero. Byte 128 introduces an absolute unsigned 16-bit little-endian code. Each file is gzip compressed.

## Rebuild and test

Run from the repository root with Python 3.12, NumPy, rasterio and curl. Use a scratch directory outside the repository with 2 GB free for the original GeoTIFFs.

```sh
python3 atlas/terrain/fine.py ../fineterrain
node --test atlas/terrain/fine.test.mjs
```

The prepared release contains 105,462,140 non-missing samples. Its SHA-256 digest over all decoded unsigned 16-bit little-endian grids in script order is `ef98fab5d30feb0455cec3420c44cc3d5dfc296ca6a1ee29ac61631b3e1b1839`. If source coverage changes, compare the reported column ranges with those in [fine.js](fine.js) before packaging.
