# Hawaiʻi Island wind replays

[The Iowa Environmental Mesonet (IEM)](https://mesonet.agron.iastate.edu/request/download.phtml) archives aviation observations. The two UTC windows below contain 327 directional wind reports from three stations. Each event samples one day. NOAA documents [Iselle’s landfall as a tropical storm](https://www.nhc.noaa.gov/data/tcr/EP092014_Iselle.pdf) and [Hone’s passage south of the island as a hurricane](https://www.nhc.noaa.gov/data/tcr/CP012024_Hone.pdf).

| Window in UTC | Hilo PHTO | Kona PHKO | Bradshaw PHSF |
|---|---:|---:|---:|
| [Iselle, 8 Aug 2014](https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?station=PHTO&station=PHKO&station=PHSF&station=PHMU&data=drct&data=sknt&data=gust&data=metar&sts=2014-08-08T00%3A00%3A00Z&ets=2014-08-09T00%3A00%3A00Z&tz=UTC&format=onlycomma&latlon=yes&elev=yes&missing=M&report_type=3&report_type=4) | 68 reports | 26 reports | 68 reports |
| [Hone, 25 Aug 2024](https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?station=PHTO&station=PHKO&station=PHSF&station=PHMU&data=drct&data=sknt&data=gust&data=metar&sts=2024-08-25T00%3A00%3A00Z&ets=2024-08-26T00%3A00%3A00Z&tz=UTC&format=onlycomma&latlon=yes&elev=yes&missing=M&report_type=3&report_type=4) | 73 reports | 34 reports | 58 reports |

The CSV links include the original METAR text. IEM lists Hilo at 19.7203° N, 155.0485° W, 11 m above sea level, Kona at 19.7388° N, 156.0456° W, 13 m, and Bradshaw at 19.7600° N, 155.5538° W, 1,887 m. [Kamuela PHMU](https://mesonet.agron.iastate.edu/sites/site.php?network=HI_ASOS&station=PHMU) returned no reports in either query. The replay keeps this gap instead of using another station as a substitute. Bradshaw illustrates an upland exposure. Station winds alone do not establish whether a site is suitable for breadfruit.

## Island map

`island.json` contains the Hawaiʻi Island outline from the [Natural Earth 1:10 million land polygons](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-land/) (`ne_10m_land`, public domain). The outline is simplified to 121 longitude–latitude pairs in degrees, rounded to four decimal places. The north-up map locates the stations and [regional WeatherNext 2 Mini points](../weather/README.md). It provides geographic context only. It contains no terrain model, local wind interpolation or farm boundaries.

## Reading the data

`wind.json` groups arrays first by event (`iselle`, `hone`), then by station. Each tuple is `[minute since 00:00 UTC, direction from true north in degrees, wind speed in knots, gust in knots or null]`. Direction describes where the reported wind **came from**. A value of 360 means north. The separate peak-wind remark may give a different direction or time for the highest gust. The tuple uses the report’s wind direction, without inferring an instantaneous gust direction. One knot is 1.15078 mph or about 0.51444 m/s.

Each window starts at 00:00 UTC and ends immediately before the following UTC midnight. In Hawaiʻi, each starts at 14:00 HST the previous day. Routine and special observations occur at irregular intervals. Retain their actual observation times, including gaps. During Hone the Bradshaw series jumps from 10:55 to 22:55 UTC. Across all stations 126 reports have no usable gust value. Null means unknown. A report with no gust value is still useful for wind direction and speed.

### Examples at the highest reported gust in each series

| Event | Airport | Report UTC | Wind from | Speed / gust (kt) |
|---|---|---|---:|---:|
| Iselle | Hilo | 09:00 | 080° | 28 / 47 |
| Iselle | Kona | 15:53 | 150° | 24 / 34 |
| Iselle | Bradshaw | 20:08 | 130° | 27 / 39 |
| Hone | Hilo | 12:44 | 090° | 17 / 32 |
| Hone | Kona | 02:53 | 250° | 17 / 24 |
| Hone | Bradshaw | 07:34 and 10:55 | 060° and 100° | 17 / 38 and 30 / 38 |

These are selected airport readings. NOAA event-wide maxima may differ because of station coverage, time windows, averaging periods and the distinction between a reported gust and a separate peak-wind remark. The samples do not measure winds on a particular farm, canopy damage, storm losses or barrier effectiveness.

## Reproduce

Run `python3 extract.py` from this directory with Python 3.9+ and an internet connection. The script uses only the standard library and the [IEM ASOS service](https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?help). It requests routine and special reports (types 3 and 4), omits calm or directionless observations and missing speeds, and verifies chronological order. It drops six observations for Iselle and ten for Hone. It does not interpolate or fill in missing gusts.

The following SHA-256 digests describe the downloads on 16 December 2026. Later archive corrections could change them.

| File | SHA-256 |
|---|---|
| Iselle CSV | `bf6714e7b5bde4471d13b3836e3afe16ab8065336b85f8e1c30be5a67c3e79cc` |
| Hone CSV | `bbcdaf87512e2275324e5f3cd9ad7e90255ebcc397d9424810d23d7d2c4dbe9a` |
| wind.json | `55c0013f0fb7e7a67c5776b6324f356168491c80a8b499ab4ed3d6bc99b6603b` |

## Interpreting a windbreak

[UH CTAHR’s guide for Hawaiʻi farmers, p. 48](https://www.ctahr.hawaii.edu/oc/freepubs/pdf/TSA_guide.pdf#page=54) offers roughly ten windbreak heights of ground-level reach on flat terrain with a continuous row perpendicular to the wind. [Wilkinson and Elevitch, pp. 6–9](https://training.oahurcd.org/wp-content/uploads/2024/02/Multi-Purpose_Windbreaks_for_Hawaii__Wilkinson_Elevitch.pdf#page=7) explain alignment, crop height, gaps and flow around the ends. A short barrier can affect forage while leaving tree crowns exposed. A mapped footprint only identifies where to investigate shelter. Actual local wind reduction and tree response need field measurements.
