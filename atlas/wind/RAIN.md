# Rain before the strongest sampled wind

For the pinned Iselle and Hone replays, the planner estimates rainfall over the 24 hourly samples preceding the strongest wind on the selected UTC day. Both layouts use the same time window and regional rainfall. These archived model fields provide storm context. Field drainage, infiltration, water diversion and prior wetness still need local checks.

## Source

Chen, Y.-L., University of Hawaiʻi at Mānoa, 2010, updated 2017. [Weather Research and Forecasting Regional Atmospheric Model, Main Hawaiian Islands](https://www.pacioos.hawaii.edu/metadata/wrf_hi.html). Distributed by PacIOOS. The [ERDDAP dataset](https://pae-paha.pacioos.hawaii.edu/erddap/griddap/wrf_hi.html) identifies `rain` as a rainfall rate with standard name `precipitation_flux` in kg m⁻² s⁻¹. See the [wind reference](README.md) for attribution, reuse terms, grid geometry and forecast limitations.

Each [wind replay](wind.js) supplies 24 hourly vectors in UTC. The separate [rain lookup](stormRain.js) uses the same nearest WRF grid center, approximately 6 km spacing. Some coastal pins use a grid center offshore. All planting squares in one field receive the same incoming rain estimate. A forecast cell cannot measure how wet an individual tree's roots are.

| Storm | Two-day input, UTC | Estimated preceding 24 h at Laupāhoehoe | Full grid range across all lookups |
|---|---|---|---|
| Iselle | August 7–8, 2014 | 55.6 mm before August 8 at 12 UTC | 0–318.7 mm |
| Hone | August 24–25, 2024 | 90.7 mm before August 25 at 15 UTC | 0–394.1 mm |

## Computation and uncertainty

For event-hour index `h` between 0 and 23, use the 24 records from `h` on the previous UTC day through one hour before `h` on the replay day. A peak at 00 UTC uses all 24 hourly samples from the previous day. The selected wind hour and all later samples are excluded.

Treat each hourly rate sample as representative of one hour. Multiply by 3,600 seconds and sum, using 1 kg/m² of liquid water per millimetre of depth. Hourly sampling, model errors and the selected window all affect this estimate. It covers only part of a storm. The data do not establish a farm's soil moisture or a gauge-measured rain total.

- Both two-day extracts contain 48 consecutive UTC timestamps and 750 finite rate samples per hour. A missing time, fill value or non-finite rate makes any affected 24-hour total unavailable.
- Iselle rates ranged from 0 to 63.307 mm/h. Hone rates ranged from −0.114 to 41.836 mm/h. The extraction clamps 788 negative Hone rates to zero before summing. This changes individual 24-hour totals by at most 0.234 mm. The source does not explain these small negatives.
- The entire extracted grid reports zero at August 7, 2014 at 12 UTC, August 24, 2024 at 16 and 20 UTC, and August 25, 2024 at 06 UTC. The last zero falls between rainy hours. These values are retained as delivered. A model artifact or initialization gap could cause an underestimate.
- The peak comes from hourly wind samples within a single UTC day. The actual storm peak can differ in time and magnitude. Replaying the same source fields supports comparison across layouts, without establishing that the weather occurred at the pin.

## Interface and reproduction

`stormRain(lat,lon,event,hour)` returns estimated millimetres rounded to 0.1 mm or `null` for a missing window, an invalid event or hour, or a point outside the clipped grid. Use event 0 for Iselle and 1 for Hone. The hour is the UTC index from `windEvent`. A zero total remains distinct from missing data. The lookup runs locally and sends no coordinates to PacIOOS.

From this directory, use the same Python, curl, NumPy and SciPy setup as the wind script.

```sh
python3 stormRain.py --cache /path/to/wrf-cache
node --test stormRain.test.mjs
```

The script uses the dates, bounding box and ERDDAP endpoint in [prepare.py](prepare.py). It checks units, coordinates, hour alignment and the rate range for this release. Each base64 block contains little-endian unsigned 16-bit values in tenths of a millimetre. Order is south to north, then west to east, then UTC hour. Value 65,535 means missing. The prepared file has SHA-256 digest `4c024433584a29c720ee266ab914981d03b7f7e427873ea68a12748ce3464010`.
