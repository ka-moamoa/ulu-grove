# Hawaiʻi Island wind reference

[Chen, Y.-L., University of Hawaiʻi at Mānoa, 2010, updated 2017. Weather Research and Forecasting (WRF) Regional Atmospheric Model, Main Hawaiian Islands](https://www.pacioos.hawaii.edu/metadata/wrf_hi.html). Distributed by the Pacific Islands Ocean Observing System (PacIOOS), accessed December 16, 2026. Data from [PacIOOS ERDDAP](https://pae-paha.pacioos.hawaii.edu/erddap/griddap/wrf_hi.html). PacIOOS participates in the U.S. Integrated Ocean Observing System, with support from NOAA. The metadata permits free reuse and redistribution and disclaims accuracy and fitness for legal use.

These are archived forecast model fields at **10 m above ground**. The 30 × 25 extract uses the publisher’s regular geographic grid. Centers cover 18.790° to 20.385° N at 0.055° intervals and 156.130° to 154.690° W at 0.060° intervals, about 6 km in each direction. Each pin uses the nearest grid indices. The coast mask belongs to the island map, so a shoreline pin can use a center over water. Locations within a cell share the same values. Wind can vary within a cell because of slope, terrain channels, obstacles and local circulations. Compare the model with local wind records and field observations before siting a row.

## What the planner reads

- **Reference period.** For 2023, 2024 and 2025 UTC, take every third available forecast time separately within each calendar year. This gives 2,911, 2,775 and 2,885 times respectively, totaling 8,571 per cell. Every retained time carries equal weight. There are gaps including a 16-day interruption in January–February 2024. The script skips missing dates. The sample is a three-year model reference, too short for a climate normal or extreme-wind return period.
- **Speed.** The dataset labels U and V as eastward and northward winds in metres per second. Compute speed with `hypot(U,V)` at each time. The mean and 90th percentile include calm samples. Direction of origin is `atan2(−U,−V)` in degrees clockwise from true north, normalized to [0°,360°). This uses the published geographic component definitions.
- **Wind rose.** Eight 45° sectors run clockwise from north. Each sector includes its counterclockwise boundary, so the north sector covers 337.5° up to but excluding 22.5° through zero. Directions exclude speeds below 0.5 m/s to avoid assigning a direction to near-calm samples. The stronger-wind rose includes speeds at or above both this threshold and the cell’s unrounded 90th percentile. The cutoffs and sectors are analysis choices. Percentages use each rose’s own denominator and round to 0.1 percentage point. A tie in raw counts yields a null modal bearing. The modal sector can represent a minority of winds.
- **Storm days.** For August 8, 2014 (Iselle) and August 25, 2024 (Hone) UTC, keep all 24 hourly vectors, 14:00 through 13:00 local time starting the previous day. These windows coincide with the airport replay dates. Hourly model fields and irregular airport reports have different sampling and exposure. The files contain no gust measurements or rain. Avoid substituting the sampled peak for a gust or an event-wide maximum.

## Interface

`wind(lat, lon)` takes decimal degrees, north positive and west negative. It returns the cell center, total count, mean speed and p90 in m/s, plus the modal sector center in degrees (`from`), modal percentage (`share`), and sector percentages (`rose`). The corresponding upper-decile fields are `strongFrom`, `strongShare` and `strongRose`. For a representative wind from the chosen sector, `sectorSpeed` and `strongSpeed` give the mean m/s within the modal sector of each rose. `calmCount` counts times below 0.5 m/s. `strongCount` gives the upper-decile rose denominator.

`windEvent(lat, lon, event)` takes 0 for Iselle or 1 for Hone and returns 24 hourly frames with Unix milliseconds, speed in knots, bearing of origin in degrees and null gust and rain. Both lookups return null outside the clipped grid. Queries stay in the browser.

The [storm rainfall lookup](RAIN.md) supplies a separate estimate of rainfall before peak wind. It leaves the original hourly wind records intact. The screen uses this amount only with the two pinned WRF events.

## Reproduce

In this directory use Python 3.12, curl, NumPy 2.5.5 and SciPy 1.18.1. Downloading the five NetCDF subsets requires about 50 MB of storage. Choose a cache outside the checkout.

```sh
python3 prepare.py --cache /path/to/wrf-cache
node --test wind.test.mjs
```

The script checks grid coordinates, units, time coverage and finite values. In `wind.json`, records follow latitude south to north, longitude west to east within each latitude. Each summary has 34 unsigned little-endian 16-bit integers. The first two are mean and p90 speed in hundredths of m/s, followed by eight counts and eight conditional mean speeds in the same units per rose. Storm vectors are signed little-endian 16-bit U,V pairs in hundredths of m/s in hourly order within each cell. The file uses base64 for portable loading with the rest of the offline planner.
