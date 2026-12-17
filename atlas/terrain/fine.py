"""Build offline 1/3 arc-second relief chunks. See FINE.md for sources and usage."""
import gzip
import hashlib
from pathlib import Path
import subprocess
import sys

import numpy as np
import rasterio
from rasterio.windows import Window

SOURCES = {
    "n19w156": ("20230522", "779a25ccf91efab6b5bae4378cc0def3a04d964260afe2e9bfd05b5ac4c899a9"),
    "n20w155": ("20250611", "d3df24cf359145daccd2ee6b05b4b496932510790c52515f3ea3573cb08c91bc"),
    "n20w156": ("20250611", "d31dc27492e6537613edee78a5355861e6732fe10ed368091bf4c2c822a2ccc8"),
    "n20w157": ("20230522", "5bd8e61df42fd2912268541de8c5b5df82f4080ea22f91dea937b38d72c3267f"),
    "n21w156": ("20230522", "7c23d947873491072db1dd6b23ccbde19b0e978491747ace4a29c0240bbd13e9"),
    "n21w157": ("20250611", "e9afb313ed0f64e44e1141764d4ae97cf053dbc5b9dfefca566cb0ddcd08c405"),
}
ROOT = "https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/13/TIFF/historical"
DEST = Path(__file__).resolve().parents[2] / "docs" / "relief"
SIZE = 1080  # 0.1 degree, exact subwindows of the 1 degree source tiles
STEPS = 5  # per metre


def encode(q):
    # Median edge predictor. Unlike island.gz, the top and left boundaries
    # use their previous neighbor so the frequent chunk edges stay compact.
    pred = np.zeros_like(q)
    pred[0, 1:] = q[0, :-1]
    pred[1:, 0] = q[:-1, 0]
    a, b, c = q[1:, :-1], q[:-1, 1:], q[:-1, :-1]
    pred[1:, 1:] = np.clip(a + b - c, np.minimum(a, b), np.maximum(a, b))
    r = (q - pred).ravel()
    big = np.flatnonzero(np.abs(r) > 127)
    pos = big + 2 * np.arange(len(big))
    out = np.empty(len(r) + 2 * len(big), np.uint8)
    one = np.ones(len(out), bool)
    one[pos + 1] = one[pos + 2] = False
    out[one] = r.astype(np.uint8)
    out[pos] = 128
    out[pos + 1] = q.ravel()[big] & 255
    out[pos + 2] = q.ravel()[big] >> 8
    return gzip.compress(out.tobytes(), compresslevel=7, mtime=0)


def prepare(cache):
    cache.mkdir(exist_ok=True, parents=True)
    DEST.mkdir(exist_ok=True, parents=True)
    chunks = {}
    samples = 0
    checksum = hashlib.sha256()
    for key, (date, digest) in SOURCES.items():
        path = cache / f"USGS_13_{key}_{date}.tif"
        if not path.exists():
            subprocess.run(["curl", "-fsSL", "--retry", "3", f"{ROOT}/{key}/{path.name}", "-o", str(path)], check=True)
        with path.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != digest:
                raise ValueError(f"Check cached source or re-download {path}")
        north, west = int(key[1:3]), -int(key[4:])
        x0, y0 = 1561 + west * 10, 203 - north * 10
        with rasterio.open(path) as dem:
            assert dem.crs.to_epsg() == 4269 and dem.shape == (10812, 10812)
            # Ignore the six-cell overlap around each degree, without resampling.
            for px in (6, 10806):
                x, y = dem.transform * (px, px)
                d = (px - 6) / 10800
                assert abs(x - west - d) < 1e-7 and abs(y - north + d) < 1e-7
            for j in range(10):
                for i in range(10):
                    x, y = x0 + i, y0 + j
                    if not (0 <= x < 14 and 0 <= y < 15):
                        continue
                    win = Window(6 + SIZE * i, 6 + SIZE * j, SIZE, SIZE)
                    z = dem.read(1, window=win, masked=True).filled(np.nan)
                    valid = np.isfinite(z) & (z != 0)
                    if not valid.any():
                        continue
                    assert z[valid].min() > -8 and z[valid].max() < 4300
                    samples += int(valid.sum())
                    q = np.where(valid, np.rint(z * STEPS) + 8 * STEPS, 0).astype(np.int32)
                    assert q[valid].min() > 0
                    blob = encode(q)
                    (DEST / f"{x}-{y}.gz").write_bytes(blob)
                    chunks[x, y] = len(blob)
                    checksum.update(q.astype("<u2").tobytes())
        print(key, len(chunks), "chunks so far", flush=True)
    assert 100_000_000 < samples < 110_000_000
    print(len(chunks), "chunks,", samples, "samples,", sum(chunks.values()), "bytes")
    print("Decoded SHA256 in source / row / column order", checksum.hexdigest())
    print("Columns per row", [[x for x in range(14) if (x, y) in chunks] for y in range(15)])


if __name__ == "__main__":
    prepare(Path(sys.argv[1]))
