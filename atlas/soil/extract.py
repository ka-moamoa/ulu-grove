"""Build an offline map-unit lookup from two USDA NRCS SSURGO snapshots."""
import argparse
import base64
import csv
import hashlib
import io
import json
from pathlib import Path
import subprocess
import zipfile

import numpy as np
import shapefile

OUT = Path(__file__).with_name('soil.json')
SOURCES = {
    'HI801': 'ae2e99426ff582228e309343cd730c01511ba9135c39511ae39132d68fde8e33',
    'HI701': 'a7d277e48daf3f09ec46217b84b6f2fa685184c5bfca33464051be3152cadd77',
}
W, H = 4800, 5100
WEST, NORTH, SCALE = -156.1, 20.3, 3600


def archive(survey, folder):
    filename = folder / (survey + '.zip')
    if not filename.exists():
        url = ('https://websoilsurvey.nrcs.usda.gov/DSD/Download/Cache/SSA/'
               f'wss_SSA_{survey}_[2026-09-11].zip')
        subprocess.run(['curl', '--globoff', '--fail', '--location', '--retry', '2',
                        url, '--output', str(filename)], check=True)
    if hashlib.sha256(filename.read_bytes()).hexdigest() != SOURCES[survey]:
        raise ValueError(f'{survey} does not match the archived release. Check the source.')
    return zipfile.ZipFile(filename)


def scan(shape, grid, unit):
    # Intersect each ring with lines through row centers. Even-odd fill
    # handles holes and multipart units independently of ring winding.
    points = np.asarray(shape.points, dtype=float)
    x = (points[:, 0] - WEST) * SCALE
    y = (NORTH - points[:, 1]) * SCALE
    start = np.asarray(shape.parts)
    np.testing.assert_array_equal(points[start], points[np.roll(start, -1)-1])
    row = np.ceil(y - 0.5).astype(int)
    lo, hi = np.minimum(row[:-1], row[1:]), np.maximum(row[:-1], row[1:])
    count = hi - lo
    count[start[1:] - 1] = 0  # never connect distinct rings
    edge = np.repeat(np.arange(len(count)), count)
    if not len(edge):
        return
    rows = lo[edge] + np.arange(len(edge)) - (count.cumsum() - count)[edge]
    fraction = (rows + 0.5 - y[edge]) / (y[edge+1] - y[edge])
    cols = np.ceil(x[edge] + fraction * (x[edge+1] - x[edge]) - 0.5).astype(int)
    index = np.lexsort((cols, rows))
    rows, cols = rows[index], cols[index]
    assert np.array_equal(rows[0::2], rows[1::2])
    assert rows.min() >= 0 and rows.max() < H and cols.min() >= 0 and cols.max() <= W
    for r, a, b in zip(rows[0::2], cols[0::2], cols[1::2]):
        grid[r, a:b] = unit


def extract(z, survey, grid, units):
    with z.open(survey + '/tabular/muaggatt.txt') as stream:
        attrs = csv.reader(io.TextIOWrapper(stream, encoding='cp1252'), delimiter='|')
        keys = {}
        for row in attrs:
            assert len(row) == 40
            keys[row[39]] = len(units)
            units.append(dict(name=row[1], code=row[0], survey=survey, mukey=row[39],
                              drainage=row[15] or None, hydrologicGroup=row[17] or None,
                              waterMm=round(float(row[13]) * 10, 1) if row[13] else None,
                              bedrockCm=int(row[5]) if row[5] else None))
    prefix = f'{survey}/spatial/soilmu_a_{survey.lower()}.'
    assert b'GCS_WGS_1984' in z.read(prefix + 'prj')
    reader = shapefile.Reader(**{ext: io.BytesIO(z.read(prefix+ext)) for ext in ['shp','shx','dbf']})
    for feature in reader.iterShapeRecords():
        unit = keys[feature.record.MUKEY]
        assert units[unit]['code'] == feature.record.MUSYM
        scan(feature.shape, grid, unit)
    print(survey, len(reader), 'polygons and', len(keys), 'map units')


def encode(row):
    # A run occupies three bytes. The low 10 bits select the map unit and
    # the upper bits give the first column outside the run.
    ends = np.r_[np.flatnonzero(row[1:] != row[:-1]) + 1, len(row)]
    words = (ends << 10) | row[ends - 1]
    data = words.astype('<u4').view('u1').reshape((-1,4))[:, :3].tobytes()
    return base64.b64encode(data).decode('ascii')


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('cache', type=Path, help='scratch directory for original ZIPs')
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    grid, units = np.zeros((H,W), dtype=np.uint16), [None]
    for survey in SOURCES:
        with archive(survey, args.cache) as z:
            extract(z, survey, grid, units)
    assert len(units) == 601 and grid.max() < 1024 and W < 16384
    print('Mapped centers', np.count_nonzero(grid), 'distinct non-null keys', len(np.unique(grid))-1)
    with OUT.open('w') as f:
        header = dict(west=WEST, north=NORTH, scale=SCALE, width=W)
        f.write(json.dumps(header)[:-1] + ',\n"units":[\n')
        f.write(',\n'.join(json.dumps(u, separators=(',', ':')) for u in units))
        f.write('],\n"rows":[\n')
        f.write(',\n'.join(json.dumps(encode(row)) for row in grid))
        f.write(']}\n')
    print(OUT.name, OUT.stat().st_size, 'bytes')


if __name__ == '__main__':
    main()
