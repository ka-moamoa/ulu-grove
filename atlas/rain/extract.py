"""Convert the UH Rainfall Atlas ASCII grids to compact local point data.

Input files stay outside the web build. See README.md for source and reuse terms.
"""
import argparse
import base64
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile

import numpy as np

FINGERPRINTS = {
    "rain": "49ff8967a2b7fdc4ed997e0d1233db4e9d4e8709a255dc31ba52312c4cbe9197",
    "error": "93ac337330189876eed8ebf7d9b958d63bbd62497f1ddfd1202bf8a8dfb0cda9",
}
ROWS, COLS = 660, 700


def checked(path, key):
    if sha256(path.read_bytes()).hexdigest() != FINGERPRINTS[key]:
        raise ValueError(f"Unexpected {key} archive. Verify source and registration.")
    return ZipFile(path)


def read(archive, name, statewide=False):
    with archive.open(name) as src:
        meta = {k.lower(): float(v) for k, v in
                [src.readline().decode().split() for _ in range(6)]}
        assert meta["cellsize"] == 0.00225 and meta["nodata_value"] == -9999
        assert meta["yllcorner"] == 18.849
        assert meta["xllcorner"] == (-159.816 if statewide else -156.243)
        assert (meta["nrows"], meta["ncols"]) == ((1520, 2288) if statewide else (ROWS, COLS))
        assert abs(meta["xllcorner"] + (meta["ncols"] - COLS) * meta["cellsize"] + 156.243) < 1e-8
        values = np.loadtxt(src)
        assert values.shape == (meta["nrows"], meta["ncols"])
        # Hawaiʻi occupies the SE corner of the identically registered statewide grid.
        return values[-ROWS:, -COLS:].copy()


def runs(tags):
    """Each run is a 16-bit little-endian count and a pair of month indices, zero for ocean."""
    values = tags.ravel()
    starts = np.r_[0, np.flatnonzero(np.diff(values)) + 1, len(values)]
    buf = bytearray()
    for first, last in zip(starts, starts[1:]):
        buf.extend(int(last - first).to_bytes(2, "little"))
        buf.append(values[first])
    return buf


def residuals(layer, valid):
    """Predict an integer pixel from already decoded neighbors to keep residuals small."""
    data = np.where(valid, np.rint(layer), 0).astype(np.int32)
    assert np.all((data[valid] > 0) & (data[valid] < 65536))
    padded = np.pad(data, ((1, 0), (1, 0)))
    left = padded[1:, :-1]
    up = padded[:-1, 1:]
    diagonal = padded[:-1, :-1]
    estimate = np.where((left > 0) & (up > 0) & (diagonal > 0),
                        left + up - diagonal, np.maximum(left, up))
    return (data - estimate)[valid]


def encode(annual, error, monthly):
    valid = annual != -9999
    assert np.array_equal(valid, error != -9999)
    assert np.all((monthly != -9999) == valid)
    assert np.max(np.abs(annual[valid] - monthly[:, valid].sum(axis=0))) < 0.002
    assert valid.sum() == 179685
    # Select the month BEFORE rounding. Ties favor the first calendar month.
    tags = ((1 + monthly.argmin(axis=0)) << 4) + (1 + monthly.argmax(axis=0))
    data = runs(np.where(valid, tags, 0).astype(np.uint8))
    # Signed zigzag. 0, -1, +1 use the short codes 0, 10, 110. Otherwise
    # emit 111 and gamma-code the remaining magnitude, with bits MSB first.
    for layer in [annual, error, *monthly]:
        delta = residuals(layer, valid)
        codes = np.where(delta >= 0, 2 * delta, -2 * delta - 1).tolist()
        bits = []
        for n in codes:
            if n < 3:
                bits.append(("0", "10", "110")[n])
            else:
                raw = bin(n - 2)[2:]
                bits.append("111" + "0" * (len(raw) - 1) + raw)
        data.extend(np.packbits(np.frombuffer("".join(bits).encode("ascii"), dtype=np.uint8) & 1))
    return bytes(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("rain", type=Path)
    parser.add_argument("error", type=Path)
    parser.add_argument("--out", type=Path, default=Path(__file__).with_name("grid.js"))
    args = parser.parse_args()
    with checked(args.rain, "rain") as atlas, checked(args.error, "error") as uncertainty:
        annual = read(atlas, "rfgrid_mm_hawaii_ann.txt")
        monthly = np.stack([read(atlas, f"rfgrid_mm_hawaii_{i:02d}.txt") for i in range(1, 13)])
        error = read(uncertainty, "uncertaintygrid_mm_state_ann.txt", statewide=True)
    encoded = base64.b64encode(encode(annual, error, monthly)).decode("ascii")
    args.out.write_text("// UH Rainfall Atlas of Hawaiʻi · Giambelluca et al. (2013) · noncommercial use with attribution. See README.md.\n"
                        + "export default '" + encoded + "'\n", encoding="utf8")
    print(f"{args.out}: {args.out.stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
