"""Extract road lines from 2025 U.S. Census TIGER/Line. pyshp 3.2, shapely 2.2."""
from pathlib import Path
import subprocess,sys,shapefile,shapely,json,gzip
p=Path(sys.argv[1])/'roads.zip'
if not p.exists():
    subprocess.run(['curl','-fsSL','https://www2.census.gov/geo/tiger/TIGER2025/ROADS/tl_2025_15001_roads.zip','-o',str(p)],check=True)
r=shapefile.Reader(str(p))
roads=[]
for s in r.iterShapeRecords():
    if s.record['MTFCC'] not in ('S1200','S1400','S1500','S1630'): continue
    main=s.record['MTFCC']=='S1200'
    g=shapely.geometry.shape(s.shape.__geo_interface__)
    for line in shapely.get_parts(g):
        if not main and line.length<.00022: continue
        pts=list(line.simplify(.000025,preserve_topology=False).coords)
        xy=[(round((a+156.1)*50000),round((20.3-b)*50000)) for a,b in pts]
        # Store road name for zoomed detail and delta-code each point.
        last=(0,0)
        arr=[]
        for pt in xy:
            arr.extend((pt[0]-last[0],pt[1]-last[1]));last=pt
        roads.append([int(main),s.record['FULLNAME'] or '',*arr])
raw=json.dumps(roads,ensure_ascii=False,separators=(',',':')).encode()
out=Path(__file__).resolve().parent/'roads.gz'
out.write_bytes(gzip.compress(raw,compresslevel=8,mtime=0))
print(len(roads),out.stat().st_size)
