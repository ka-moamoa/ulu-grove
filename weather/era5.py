"""Optional, slow preparation of two ERA5 states for the 1-degree Mini model.

Only the requested two frames are fetched. The ARCO ERA5 store chunks all
37 pressure levels together, so this is still about 1 GB of traffic.
"""
import argparse
import json
import subprocess
import tempfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
from numcodecs import get_codec
from scipy.sparse import csr_matrix

BASE = 'https://storage.googleapis.com/gcp-public-data-arco-era5/ar/full_37-1h-0p25deg-chunk-1.zarr-v3/'
UPPER = ['temperature', 'geopotential', 'u_component_of_wind',
         'v_component_of_wind', 'vertical_velocity', 'specific_humidity']
SURFACE = ['2m_temperature', 'mean_sea_level_pressure', '10m_v_component_of_wind',
           '10m_u_component_of_wind', 'sea_surface_temperature']
STATIC = ['geopotential_at_surface', 'land_sea_mask']
LEVELS = [50, 100, 150, 200, 250, 300, 400, 500, 600, 700, 850, 925, 1000]


def fetch(key):
    with tempfile.TemporaryFile() as target:
        subprocess.run(['curl', '--fail', '--silent', '--show-error', '--retry', '3',
                        '--max-time', '150', BASE + key], stdout=target, check=True)
        target.seek(0)
        return target.read()


def aggregate_weights(src, dst, *, latitude):
    # Intersection of the source and target cell footprints. Include wrapped
    # longitudes and clip the two polar rows to the physical globe.
    def overlap(x):
        low = np.maximum(x - .125, dst[:, None] - .5)
        high = np.minimum(x + .125, dst[:, None] + .5)
        if latitude:
            low = np.sin(np.radians(np.clip(low, -90, 90)))
            high = np.sin(np.radians(np.clip(high, -90, 90)))
        return np.maximum(0, high - low)
    weights = overlap(src)
    if not latitude:
        weights += overlap(src + 360) + overlap(src - 360)
    return csr_matrix(weights / weights.sum(axis=1, keepdims=True))


def load(init, cache):
    metadata = json.loads(fetch('.zmetadata'))['metadata']
    def chunk(key, index=0):
        info = metadata[key + '/.zarray']
        dims = info['chunks']
        if info['order'] != 'C' or info['filters']:
            raise ValueError(f'Unexpected Zarr format for {key}')
        path = f'{key}/{index}' + '.0' * (len(dims) - 1)
        raw = get_codec(info['compressor']).decode(fetch(path))
        return np.frombuffer(raw, dtype=info['dtype']).reshape(dims)

    if metadata['time/.zattrs']['units'] != 'hours since 1900-01-01 00:00:00':
        raise ValueError('Time encoding has changed')
    index = int((init - datetime(1900, 1, 1, tzinfo=timezone.utc)).total_seconds() / 3600)
    step = metadata['time/.zarray']['chunks'][0]
    for hour in [index-6, index]:
        if chunk('time', hour // step)[hour % step] != hour:
            raise ValueError('Time axis does not match expected hour')
    ilat = aggregate_weights(chunk('latitude'), np.arange(-90, 91), latitude=True)
    ilon = aggregate_weights(chunk('longitude'), np.arange(360), latitude=False)
    levels = chunk('level').tolist()
    subset = [levels.index(level) for level in LEVELS]

    def coarsen(x):
        return (ilon @ (ilat @ x).T).T

    def field(key, hour):
        name = cache / f'{key}-{hour}.npy'
        if name.exists():
            return np.load(name, allow_pickle=False)
        if metadata[key+'/.zarray']['chunks'][0] != 1:
            raise ValueError('ARCO data no longer in hourly chunks')
        print(f'Reading {key} for hour {hour}', flush=True)
        array = chunk(key, hour)[0]
        if key in UPPER:
            out = np.stack([coarsen(array[i]) for i in subset])
        elif key == 'sea_surface_temperature':
            # Take the area-weighted SST of just the ocean pixels. Missing
            # values over land are handled by the checkpoint processor.
            water = coarsen(np.isfinite(array).astype(float))
            out = np.divide(coarsen(np.nan_to_num(array)), water,
                            where=water > 0, out=np.full_like(water, np.nan))
        else:
            out = coarsen(array)
        if not np.isfinite(out).all() and key != 'sea_surface_temperature':
            raise ValueError(f'Missing {key} values, check date')
        out = out.astype('float32')
        np.save(name, out, allow_pickle=False)
        return out

    result = {key: field(key, index) for key in STATIC}
    for key in UPPER + SURFACE:
        result[key] = np.stack([field(key, index - 6), field(key, index)])[None]
    result['init'] = np.int64(init.timestamp())
    return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--init', default='2024-08-24T18:00:00Z',
                        help='Historical UTC init, e.g. 2024-08-24T18:00:00Z')
    parser.add_argument('--out', type=Path, default=Path('.data/initial.npz'))
    args = parser.parse_args()
    init = datetime.strptime(args.init, '%Y-%m-%dT%H:00:00Z').replace(tzinfo=timezone.utc)
    if init.hour % 6 or init < datetime(1940, 1, 2, tzinfo=timezone.utc) or init > datetime.now(timezone.utc) - timedelta(days=10):
        parser.error('Choose a historical 00, 06, 12 or 18 UTC run with both ERA5 frames available.')
    cache = args.out.parent / 'era5-cache'
    cache.mkdir(parents=True, exist_ok=True)
    np.savez(args.out, **load(init, cache))
