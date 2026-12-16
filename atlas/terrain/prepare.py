"""Rebuild a half-meter quantized 1" 3DEP mosaic for Hawaiʻi Island.
Python 3.12, numpy 2.5.5, scipy 1.18.1, rasterio 1.5.2. Run from this folder
with a scratch directory as the argument. Data are downloaded only if missing.
"""
import sys, subprocess, gzip, hashlib
from pathlib import Path
import numpy as np
from scipy import ndimage
import rasterio

dest=Path(__file__).resolve().parent
cache=Path(sys.argv[1])
cache.mkdir(parents=True,exist_ok=True)
tiles={'n19w156':'20230522','n20w155':'20250611','n20w156':'20250611',
       'n20w157':'20230522','n21w156':'20230522','n21w157':'20250611'}
width,height=4752,5148
west,north=-156.10,20.30
dem=np.full((height,width),np.nan,dtype=np.float32)
for key,stamp in tiles.items():
    name=f'USGS_1_{key}_{stamp}.tif'
    path=cache/name
    if not path.exists():
        url=f'https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1/TIFF/historical/{key}/{name}'
        subprocess.run(['curl','-fsSL','--retry','3',url,'-o',str(path)],check=True)
    with rasterio.open(path) as im:
        assert im.shape==(3612,3612) and im.crs.to_epsg()==4269
        src=im.read(1,masked=True)[6:-6,6:-6].filled(np.nan)
        x=round((-int(key[4:])-west)*3600)
        y=round((north-int(key[1:3]))*3600)
        assert abs(im.bounds.left+6/3600-west-x/3600)<1e-7
        assert abs(im.bounds.top-6/3600-north+y/3600)<1e-7
        a,b,c,d=max(0,x),min(width,x+3600),max(0,y),min(height,y+3600)
        dem[c:d,a:b]=src[c-y:d-y,a-x:b-x]

# Offshore water is 0 or no data. Keep only the main connected landmass.
labels,n=ndimage.label(np.isfinite(dem)&(dem!=0))
land=ndimage.binary_fill_holes(labels==labels[2500,2300])&np.isfinite(dem)
print('land cells',land.sum(),'range',dem[land].min(),dem[land].max())
assert 11_000_000<land.sum()<12_500_000
assert not (land[0].any() or land[-1].any() or land[:,0].any() or land[:,-1].any())
q=np.rint(np.where(land,dem*2+16,0)).astype(np.int16)
assert np.all(q[land]>0)
# Predict from left, up and upper left. Encode signed residuals, with a
# two-byte absolute value following 0x80 for large jumps at cliffs and coasts.
a=q[1:,:-1]
b=q[:-1,1:]
c=q[:-1,:-1]
pred=np.zeros_like(q)
pred[1:,1:]=np.clip(a+b-c,np.minimum(a,b),np.maximum(a,b))
r=(q-pred).ravel()
large=np.where((r>127)|(r< -127))[0]
pos=large+np.arange(len(large))*2
out=np.zeros(len(r)+len(large)*2,dtype=np.uint8)
small=np.ones(len(out),dtype=bool)
small[pos+1]=small[pos+2]=False
out[small]=r.astype(np.uint8)
out[pos]=128
out[pos+1]=(q.ravel()[large]&255).astype(np.uint8)
out[pos+2]=(q.ravel()[large]>>8).astype(np.uint8)
blob=gzip.compress(out.tobytes(),compresslevel=7,mtime=0)
(dest/'island.gz').write_bytes(blob)
print('encoded bytes',len(blob),'decoded SHA256',hashlib.sha256(q.astype('<i2').tobytes()).hexdigest())
for lat,lon in [(19.69,-155.13),(19.61,-155.96),(20.02,-155.67),(19.8207,-155.4681),(19.544,-155.577),(19.33,-155.02),(20.23,-155.80),(19.71,-155.10)]:
    j,i=int((north-lat)*3600),int((lon-west)*3600)
    print(lat,lon,dem[j,i],q[j,i]/2-8)
