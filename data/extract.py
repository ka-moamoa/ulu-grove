"""Recreate the two historical Hawaiʻi Island airport wind replays with Python 3.9+."""
import csv
from datetime import date, datetime, timedelta
from hashlib import sha256
import io
import json
from pathlib import Path
import time
from urllib.error import HTTPError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parent
EVENTS = {"iselle": date(2014, 8, 8), "hone": date(2024, 8, 25)}
STATIONS = ["PHTO", "PHKO", "PHSF", "PHMU"]
ENDPOINT = "https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py"


def source(day):
    return ENDPOINT + "?" + urlencode({
        "station": STATIONS, "data": ["drct", "sknt", "gust", "metar"],
        "sts": day.isoformat() + "T00:00:00Z",
        "ets": (day + timedelta(days=1)).isoformat() + "T00:00:00Z",
        "tz": "UTC", "format": "onlycomma", "latlon": "yes", "elev": "yes",
        "missing": "M", "report_type": [3, 4]
    }, doseq=True)


def download(url):
    req = Request(url, headers={"User-Agent": "UluGrove/1.0 historical-samples"})
    for attempt in range(3):
        try:
            with urlopen(req, timeout=45) as response:
                return response.read()
        except HTTPError as error:
            if error.code not in (429, 503) or attempt == 2:
                raise
            time.sleep(5 * (attempt + 1))


def number(text):
    if text in ("M", "", "null"):
        return None
    x = float(text)
    return int(x) if x.is_integer() else x


def samples(raw, day):
    records = csv.DictReader(io.StringIO(raw.decode("utf8")))
    series = {s: [] for s in STATIONS}
    metadata = {}
    dropped = {s: 0 for s in STATIONS}
    for row in records:
        station = row["station"]
        when = datetime.strptime(row["valid"], "%Y-%m-%d %H:%M")
        if when.date() != day or station not in STATIONS:
            raise ValueError("Unexpected station or timestamp")
        wind, speed, gust = (number(row[k]) for k in ("drct", "sknt", "gust"))
        if wind is None or speed is None or not 0 < wind <= 360 or speed <= 0:
            dropped[station] += 1
            continue
        if gust is not None and gust < speed:
            raise ValueError("Check anomalous gust in " + row["metar"])
        minute = 60 * when.hour + when.minute
        reports = series[station]
        if reports and minute <= reports[-1][0]:
            raise ValueError("Non-increasing timestamp for " + station)
        reports.append([minute, wind, speed, gust])
        metadata[station] = [number(row[k]) for k in ("lat", "lon", "elevation")]
    if any(not series[k] for k in STATIONS[:3]):
        raise ValueError("Missing data from a required station")
    for station, reports in series.items():
        if reports:
            peak = max(reports, key=lambda e: e[-1] or 0)
            print(station, metadata[station], "used", len(reports),
                  "dropped", dropped[station], "first", reports[0],
                  "last", reports[-1], "max reported gust", peak)
        else:
            print(station, "no available directional reports, dropped", dropped[station])
    return {s: v for s, v in series.items() if v}


def main():
    archive = {}
    for i, (name, day) in enumerate(EVENTS.items()):
        if i:
            time.sleep(2)  # IEM's rate limit is one request per second.
        url = source(day)
        print(name, url)
        raw = download(url)
        print("CSV SHA256", sha256(raw).hexdigest())
        archive[name] = samples(raw, day)
    path = ROOT / "wind.json"
    result = json.dumps(archive, separators=(",", ":"), allow_nan=False) + "\n"
    path.write_text(result, encoding="utf8")
    print("wind.json SHA256", sha256(result.encode()).hexdigest())


if __name__ == "__main__":
    main()
