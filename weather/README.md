# Hurricane Hone regional wind and rain experiment

These four research simulations span 8 a.m. HST on August 24 through 8 p.m. HST on August 25, 2024. [NOAA’s final report](https://www.nhc.noaa.gov/data/tcr/CP012024_Hone.pdf) places Hone's closest approach to Hawaiʻi Island near 2 a.m. HST on August 25, about 45 nautical miles south of South Point. That time corresponds to the third six-hour step.

## What a member represents

Each member follows one physically related sequence of winds and rain through the model. Keep the member index fixed across locations and time. Compare layouts against the same sequence. Four runs give examples of sensitivity only. Counting runs cannot establish a probability.

The input is **WeatherNext 2 Mini**, a community conversion of Google DeepMind’s WeatherNext Cyclones Mini checkpoint trained through 2023. This lightweight research model runs on a 1° grid. Its four regional points cover 19° and 20° N at 155° and 156° W. Nearby farms can share a cell. Some centers lie offshore. At roughly 100 km, this grid cannot resolve Hawaiʻi Island’s topographic wind channels, farm gusts, soil moisture, or windbreak effects.

This is a retrospective experiment. We initialized it with ERA5 reanalysis at 12:00 and 18:00 UTC on August 24. The model's intended inputs are operational HRES analyses. ERA5 may incorporate information unavailable at the time. The substitution and farm response have no local skill assessment. Use measured farm conditions to check any plan and follow official alerts for actual storms.

## Data format

The JSON stores the UTC initialization in `init` and four entries in `points`. Each entry contains `lat`, `lon`, and four `members` ordered by random seed 7, 8, 9, 10. Each member has six rows, one per six-hour step. The table gives each column in order.

| Position | Meaning |
|---|---|
| 0 | End of interval, in hours after initialization (6 through 36) |
| 1 | 10 m wind component toward the east in m/s at the valid time |
| 2 | 10 m wind component toward the north in m/s at the valid time |
| 3 | Rain in mm over the six hours ending at the valid time |

For eastward component u and northward component v, speed is `hypot(u, v)`. The direction wind comes from is `(atan2(-u, -v) * 180 / π + 360) % 360`, clockwise from north. Calm flow has no direction. A maximum over six samples is a sampled peak, not a gust.

The 0.25° ERA5 cells are area-averaged over 1° footprints. The script selects 13 pressure levels, computes surface temperature over ocean pixels where appropriate, and processes the two frames using the checkpoint’s feature extractor. Model precipitation in metres is multiplied by 1,000 and floored at zero. Vector components and precipitation are rounded to four decimal places for export.

## Reproduction

Check a JSON file with standard-library Python. Pass its path if it is outside this directory.

```sh
python3 verify.py hone.json
```

The optional forecast generation requires Python 3.12, curl, several GB of temporary disk space and about 1.5 GB of network transfer. The scripts use public inputs and run locally without cloud credentials. The export script checks the five checkpoint files against SHA-256 hashes. CPU and library differences can affect results.

```sh
python3.12 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python era5.py --init 2024-08-24T18:00:00Z
.venv/bin/python mini.py --download --out replay.json
.venv/bin/python verify.py replay.json
```

## Sources and credit

The preparation pipeline adapts [Tideway's weather scripts](https://github.com/ka-moamoa/tideway/tree/main/weather) for Hawaiʻi Island, retaining the full 10 m vectors and six-hour accumulations. The run uses the [WeatherNext community Mini conversion](https://huggingface.co/weathernext-community/weathernext2-mini/tree/d6dc14db73874d36285b9cfd34c4e1fd8723605c) of Google DeepMind's WeatherNext Cyclones Mini weights under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [Alet et al. (2026)](https://doi.org/10.1038/s41586-026-10953-2) and the [model card and upstream acknowledgments](https://huggingface.co/weathernext-community/weathernext2-mini#acknowledgements).

Contains modified Copernicus Climate Change Service information 2024. Neither the European Commission nor ECMWF is responsible for any use that may be made of the Copernicus information or data it contains. ERA5 inputs accessed December 16, 2026 through [ARCO-ERA5, Carver and Merose (2023)](https://github.com/google-research/arco-era5#how-to-cite-this-work). Hersbach et al., ERA5 hourly data on [single levels](https://doi.org/10.24381/cds.adbb2d47) and [pressure levels](https://doi.org/10.24381/cds.bd0915c6), Copernicus Climate Change Service Climate Data Store, [CC BY 4.0](https://cds.climate.copernicus.eu/licences/creative-commons-attribution-4-0-international-public-licence). See also [Hersbach et al. (2020)](https://doi.org/10.1002/qj.3803).
