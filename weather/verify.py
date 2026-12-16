"""Check the bundled regional Hone sample without requiring the forecasting packages."""
import datetime
import json
import math
import pathlib
import sys


def summarize(path):
    d = json.loads(path.read_text())
    assert d["init"] == "2024-08-24T18:00:00Z"
    assert [(p["lat"], p["lon"]) for p in d["points"]] == [
        (20, -155), (20, -156), (19, -155), (19, -156)
    ]
    start = datetime.datetime.fromisoformat(d["init"].replace("Z", "+00:00"))
    hst = datetime.timezone(datetime.timedelta(hours=-10))
    print("HST", *(start.astimezone(hst).strftime("%m/%d %H:%M"),
                   (start + datetime.timedelta(hours=36)).astimezone(hst).strftime("%m/%d %H:%M")))
    for p in d["points"]:
        assert len(p["members"]) == 4
        assert len({str(traj) for traj in p["members"]}) == 4
        totals = []
        speeds = []
        for member in p["members"]:
            assert [step[0] for step in member] == [6, 12, 18, 24, 30, 36]
            for lead, u, v, rain in member:
                assert all(math.isfinite(x) for x in (u, v, rain))
                assert math.hypot(u, v) < 120 and 0 <= rain < 1500
            totals.append(sum(row[3] for row in member))
            speeds.append(max(math.hypot(*row[1:3]) for row in member))
        print(f"{p['lat']} N {abs(p['lon'])} W   36 h rain {min(totals):.1f}–{max(totals):.1f} mm, "
              f"member peak sampled 10 m winds {min(speeds):.1f}–{max(speeds):.1f} m/s")


if __name__ == "__main__":
    summarize(pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else pathlib.Path("hone.json"))
