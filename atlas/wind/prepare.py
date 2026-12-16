"""Build the Hawaiʻi Island wind lookup from PacIOOS WRF ERDDAP subsets."""
import argparse
import base64
import datetime as dt
import json
from pathlib import Path
import subprocess

import numpy as np
from scipy.io import netcdf_file

SOURCE = 'https://pae-paha.pacioos.hawaii.edu/erddap/griddap/wrf_hi.nc'
EVENTS = ['2014-08-08', '2024-08-25']
YEARS = [2023, 2024, 2025]
BOX = '%5B(18.8):1:(20.36)%5D%5B(-156.16):1:(-154.7)%5D'


def stamp(date):
    return int(dt.datetime.fromisoformat(date).replace(tzinfo=dt.timezone.utc).timestamp())


def get(cache, label):
    year = isinstance(label, int)
    a = f'{label}-01-01' if year else label
    b = f'{label}-12-31' if year else label
    time = f'%5B({a}T00:00:00Z):{3 if year else 1}:({b}T23:00:00Z)%5D'
    query = ','.join(key + time + BOX for key in ['Uwind', 'Vwind'])
    path = cache / f'wrf{label}.nc'
    if not path.exists():
        cache.mkdir(parents=True, exist_ok=True)
        tmp = path.with_suffix('.part')
        subprocess.run(['curl', '--fail', '--silent', '--show-error', '--location',
                        '--retry', '2', '--max-time', '360', '--compressed',
                        f'{SOURCE}?{query}', '-o', str(tmp)], check=True)
        tmp.replace(path)
    with netcdf_file(path, mmap=False) as f:
        x = f.variables
        assert x['time'].units == b'seconds since 1970-01-01T00:00:00Z'
        t = x['time'][:].astype('i8')
        assert t[0] == stamp(a) and stamp(b)+21*3600 <= t[-1] < stamp(b)+86400
        assert (np.diff(t) >= (3 if year else 1)*3600).all()
        assert not year or len(t) >= 2650
        assert year or len(t) == 24
        assert np.allclose(x['latitude'][:], 18.79 + np.arange(30)*.055, rtol=0, atol=.00001)
        assert np.allclose(x['longitude'][:], -156.13 + np.arange(25)*.060, rtol=0, atol=.00002)
        assert x['Uwind'].standard_name == b'eastward_wind'
        assert x['Vwind'].standard_name == b'northward_wind'
        assert x['Uwind'].units == x['Vwind'].units == b'meter second-1'
        values = np.stack([x[k][:] for k in ['Uwind','Vwind']], axis=-1).astype('f8')
    assert values.shape == (len(t), 30, 25, 2)
    assert np.isfinite(values).all() and np.abs(values).max() < 100
    print(label, len(t), 'times, first and last UTC', *t[[0,-1]].astype('datetime64[s]'))
    return values.reshape(len(t), 750, 2)


def b64(a):
    return base64.b64encode(a.tobytes()).decode('ascii')


def main(cache, output):
    frames = [get(cache, year) for year in YEARS]
    counts = {year: len(x) for year, x in zip(YEARS, frames)}
    # Climate records: mean, p90, counts by sector (non-calm and upper decile),
    # and conditional mean wind speed by sector (non-calm and upper decile).
    records = []
    winds = np.concatenate(frames, axis=0)
    for idx in range(winds.shape[1]):
        u, v = winds[:, idx].T
        speed = np.hypot(u, v)
        heading = np.rad2deg(np.arctan2(-u, -v)) % 360
        sector = np.floor((heading+22.5)/45).astype('i4') % 8
        p90 = np.quantile(speed, .9)
        record = [round(speed.mean()*100), round(p90*100)]
        for low in [.5, max(.5, p90)]:
            mask = speed >= low
            count = np.bincount(sector[mask], minlength=8)
            value = np.bincount(sector[mask], weights=speed[mask], minlength=8)
            mean = np.rint(100*value/np.maximum(count,1)).astype('i4')
            record.extend(count)
            record.extend(mean)
        assert len(record) == 34 and max(record) < 65536
        records.append(record)
    storms = []
    for day in EVENTS:
        uv = get(cache, day).transpose(1,0,2)
        storms.append(b64(np.rint(100*uv).astype('<i2')))
    data = dict(samples=counts, summaries=b64(np.array(records,dtype='<u2')),
                days=EVENTS, storms=storms)
    output.write_text(json.dumps(data, separators=(',', ':'))+'\n', encoding='utf8')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--cache', type=Path, default=Path('.wind-cache'))
    parser.add_argument('--output', type=Path, default=Path(__file__).with_name('wind.json'))
    args = parser.parse_args()
    main(args.cache, args.output)
