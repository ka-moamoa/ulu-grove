"""Build 24-hour pre-peak rainfall lookups for the PacIOOS WRF storm days."""
import argparse
import datetime as dt
import json
from pathlib import Path
import subprocess

import numpy as np
from scipy.io import netcdf_file

from prepare import BOX, EVENTS, SOURCE, b64, stamp

MISSING = 65535


def rates(cache, event):
    previous = (dt.date.fromisoformat(event) - dt.timedelta(days=1)).isoformat()
    query = f"rain%5B({previous}T00:00:00Z):1:({event}T23:00:00Z)%5D{BOX}"
    path = cache / f"rain{event}.nc"
    if not path.exists():
        cache.mkdir(exist_ok=True, parents=True)
        temp = path.with_suffix(".part")
        subprocess.run(["curl", "-fsSL", "--retry", "2", "--max-time", "180",
                        "--compressed", f"{SOURCE}?{query}", "-o", str(temp)], check=True)
        temp.replace(path)
    # Keep a slot for every expected hour. A gap invalidates each window
    # that spans it instead of shifting later values into earlier times.
    hourly = np.full((48, 30, 25), np.nan)
    with netcdf_file(path, mmap=False) as f:
        x = f.variables
        assert x["time"].units == b"seconds since 1970-01-01T00:00:00Z"
        offsets = (x["time"][:].astype("f8") - stamp(previous)) / 3600
        assert np.all((offsets >= 0) & (offsets < 48) & (offsets == np.floor(offsets)))
        assert np.all(np.diff(offsets) > 0)
        assert np.allclose(x["latitude"][:], 18.79 + np.arange(30)*.055, rtol=0, atol=.00001)
        assert np.allclose(x["longitude"][:], -156.13 + np.arange(25)*.06, rtol=0, atol=.00002)
        rain = x["rain"]
        assert rain.dimensions == ("time", "latitude", "longitude")
        assert rain.standard_name == b"precipitation_flux"
        assert rain.units == b"kilogram meter-2 second-1"
        raw = rain[:].astype("f8")
        assert raw.shape == (len(offsets), 30, 25)
        for key in ("_FillValue", "missing_value"):
            if hasattr(rain, key):
                raw[np.isin(raw, getattr(rain, key))] = np.nan
        hourly[offsets.astype(int)] = raw * 3600  # kg/m² is mm of water
    hourly[~np.isfinite(hourly)] = np.nan
    # Release checks on this extract, not universal physical limits.
    if np.nanmin(hourly) < -.12 or np.nanmax(hourly) > 65:
        raise ValueError("Unexpected WRF rate outside the inspected range. Review before repacking.")
    zeros = np.flatnonzero((hourly == 0).all(axis=(1, 2)))
    print(event, "hourly mm equivalent", np.nanmin(hourly), np.nanmax(hourly),
          "negative", (hourly < 0).sum(), "missing", np.isnan(hourly).sum())
    print("All-zero hours UTC", (stamp(previous) + zeros * 3600).astype("datetime64[s]"))
    return hourly


def preceding(hourly):
    # At event-hour h, use indices h…h+23. Index h+24 is the selected
    # wind sample itself. Even the 23 UTC lookup excludes that last hour.
    windows = np.lib.stride_tricks.sliding_window_view(hourly, 24, axis=0)[:24]
    sums = np.maximum(windows, 0).sum(axis=-1)
    rounded = np.rint(10 * sums)
    valid = np.isfinite(rounded)
    assert np.all(rounded[valid] < MISSING)
    print("24 h mm", np.nanmin(sums), np.nanmax(sums), "missing windows", (~valid).sum(),
          "max adjustment from clipping", np.nanmax(sums - windows.sum(axis=-1)))
    return np.where(valid, rounded, MISSING).transpose(1, 2, 0).astype("<u2")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, required=True)
    parser.add_argument("--output", type=Path, default=Path(__file__).with_suffix(".json"))
    args = parser.parse_args()
    data = {"days": EVENTS, "missing": MISSING,
            "tenths": [b64(preceding(rates(args.cache, day))) for day in EVENTS]}
    args.output.write_text(json.dumps(data, separators=(",", ":")) + "\n", encoding="utf8")
