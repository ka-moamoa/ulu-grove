"""Independently compare a fixed sample of grid cells against SSURGO polygons."""
import argparse
import base64
import io
import json
from pathlib import Path

import numpy as np
import shapefile
import shapely
from shapely.geometry import shape

from extract import OUT, SOURCES, archive


def verify(cache):
    grid = json.loads(OUT.read_text())
    rand = np.random.default_rng(204)
    rows = rand.integers(0, len(grid['rows']), size=200000)
    cols = rand.integers(0, grid['width'], size=len(rows))
    pts = shapely.points(grid['west'] + (cols + .5) / grid['scale'],
                         grid['north'] - (rows + .5) / grid['scale'])
    points = shapely.STRtree(pts)
    expected = np.zeros(len(pts), dtype=np.uint32)
    for survey in SOURCES:
        prefix = f'{survey}/spatial/soilmu_a_{survey.lower()}.'
        with archive(survey, cache) as z:
            reader = shapefile.Reader(**{ext: io.BytesIO(z.read(prefix + ext))
                                         for ext in ['shp', 'dbf', 'shx']})
        for feature in reader.iterShapeRecords():
            poly = shape(feature.shape.__geo_interface__)
            expected[points.query(poly, predicate='contains')] = int(feature.record.MUKEY)

    raster = np.zeros((len(grid['rows']), grid['width']), dtype=np.uint16)
    for y, row in enumerate(grid['rows']):
        data = np.frombuffer(base64.b64decode(row), dtype='u1').reshape((-1, 3)).astype(np.uint32)
        value = data[:, 0] + data[:, 1]*256 + data[:, 2]*65536
        lengths = np.diff(np.r_[0, value >> 10]).astype(int)
        raster[y] = np.repeat(value & 1023, lengths)
    keys = np.array([int(x['mukey']) if x else 0 for x in grid['units']])
    found = keys[raster[rows, cols]]
    np.testing.assert_array_equal(expected, found)
    print(len(expected), 'matched sample centers, including', np.count_nonzero(expected),
          'with a mapped survey unit')


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('cache', type=Path, help='scratch directory for original ZIPs')
    args = parser.parse_args()
    args.cache.mkdir(parents=True, exist_ok=True)
    verify(args.cache)
