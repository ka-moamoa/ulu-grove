# Hawaiʻi Island soil survey

The offline layer derives from the [U.S. Department of Agriculture, Natural Resources Conservation Service (USDA NRCS), Soil Survey Geographic Database (SSURGO)](https://www.nrcs.usda.gov/resources/data-and-reports/soil-survey-geographic-database-ssurgo). Both [Web Soil Survey](https://websoilsurvey.nrcs.usda.gov/) packages were retrieved December 16, 2026. The release date is September 11, 2026. The enclosed map metadata give September 9, 2025 as the publication date.

| Survey and source ZIP | Polygon records | Map units |
|---|---:|---:|
| [HI801, Island of Hawaii Area](https://websoilsurvey.nrcs.usda.gov/DSD/Download/Cache/SSA/wss_SSA_HI801_%5B2026-09-11%5D.zip) | 6,444 | 490 |
| [HI701, Hawaii Volcanoes National Park](https://websoilsurvey.nrcs.usda.gov/DSD/Download/Cache/SSA/wss_SSA_HI701_%5B2026-09-11%5D.zip) | 1,102 | 110 |

## Meaning of the pin

The pin selects a mapped area. A survey unit can include several contrasting soils or areas of lava, rock or water. Confirm the actual soil, rooting depth, drainage and water access in the field before planting. This layer is for preliminary planning only. Survey coverage does not imply access or permission to farm.

The extractor joins each WGS84 soilmu_a polygon to its muaggatt record using MUKEY. Values come from the map-unit aggregates documented in each archive's tabular/mstabcol.txt.

| Returned property | Source | Meaning |
|---|---|---|
| survey, code, mukey | AREASYMBOL, musym, mukey | Survey, local symbol and national map-unit identifier |
| name | muname | Published map-unit name, including slope ranges when available |
| drainage | drclassdcd | Dominant natural drainage condition by component composition |
| hydrologicGroup | hydgrpdcd | Dominant hydrologic soil group, distinct from natural drainage |
| waterMm | aws0100wta | Weighted average available water storage to a depth of 100 cm, converted from cm to mm of water. Current soil moisture requires separate measurement. |
| bedrockCm | brockdepmin | Shallowest bedrock depth among components making up at least 15% of the unit |

A missing field is null. A measured or reported zero stays zero. The function soil(latitude, longitude) returns null for invalid coordinates or a cell with no survey unit. All lookups run locally.

## Resolution and verification

Each one-arcsecond cell is about 29 m east to west by 31 m north to south. Its center determines the unit. Sampling distance and the positional accuracy of soil boundaries are different. Narrow features, mixed soils and recent land changes may be missed, particularly near boundaries and the coastline. Lines and special point features are outside this layer. Of 600 reported unit records, 599 intersect a cell center. One small park polygon, MUKEY 2372152, misses all centers.

The 4,800 × 5,100 grid starts at longitude −156.1°, latitude 20.3° at its northwest corner. Rows run south, columns east. Each base64 row contains three-byte little-endian records, with the exclusive end column in the high 14 bits and unit index in the low 10 bits. Index zero is outside mapped coverage. 11,643,905 centers have mapped units. A fixed random sample of 200,000 centers, including 95,733 mapped points, matched independent point-in-polygon tests.

## Reproduce

Use a scratch environment with Python, NumPy 2.0.2 and pyshp 3.1.6. The optional independent polygon check also uses Shapely 2.0.7. The script verifies archive SHA-256 hashes before extraction. If USDA retires these URLs, supply matching HI801.zip and HI701.zip in the cache directory. Run from this folder.

```sh
python3 extract.py /tmp/ulu-soil-cache
python3 verify.py /tmp/ulu-soil-cache
node --test soil.test.mjs
```

The bundled soil.json SHA-256 is e6c1a5280faf9d569a258ae1598d4d90334c3aeef73ce34e475820cc38a6ad93.
