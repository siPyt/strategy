"""Build a local height grid, settlement gazetteer and valley-following operational corridors.

Run from the project root with the same environment as theater.py.
Only Mapzen elevation rasters overlapping a province are downloaded.
"""
from concurrent.futures import ThreadPoolExecutor
from heapq import heappop, heappush
from pathlib import Path
from urllib.request import urlretrieve
import math, json, re
import numpy as np
from scipy.ndimage import map_coordinates, gaussian_filter
import rasterio, shapefile, shapely as sh

base = Path('.cache/map')
elev = base / 'dem'
tiles = Path('src/assets/topography')
elev.mkdir(exist_ok=True)
tiles.mkdir(exist_ok=True)
atlas = json.loads(Path('src/assets/theater.json').read_text(encoding='utf8'))
zones = atlas['provinces']


def project(coords):
    lon, lat = np.asarray(coords).T
    theta = np.radians(lon - 13) * .78
    radius = (97 - lat) * 111
    return np.column_stack((radius * np.sin(theta), radius * np.cos(theta) - 5106))


def mercator(x,y):
    lat = 97 - np.hypot(x,y+5106)/111
    lon = 13 + np.degrees(np.arctan2(x,y+5106))/.78
    return ((lon+180)/360*64, (1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)*32)


def fetch(key):
    x,y=key
    file=elev / f'{x}-{y}.tif'
    for attempt in range(3):
        try:
            if not file.exists() or attempt:
                urlretrieve(f'https://s3.amazonaws.com/elevation-tiles-prod/geotiff/6/{x}/{y}.tif', file)
            with rasterio.open(file) as ds:
                return key,ds.read(1)
        except Exception:
            if attempt==2:
                raise


def geometry(path):
    shapes=[]
    for part in path.split('M')[1:]:
        coords=np.fromstring(part.rstrip('Z').replace(',', ' '),sep=' ').reshape((-1,2))
        if len(coords)>3:
            shapes.append(sh.Polygon(coords).buffer(0))
    return sh.union_all(shapes)


land=sh.union_all([geometry(g) for n,g in atlas['borders'].items() if n!='US'])
sh.prepare(land)
squares=[]
needed=set()
for i in range(-5,9):
    for j in range(-5,5):
        if not land.intersects(sh.box(i*500,j*500,(i+1)*500,(j+1)*500)):
            continue
        squares.append((i,j))
        y,x=np.mgrid[0:501:25,0:501:25]
        a,b=mercator(x+i*500,y+j*500)
        needed.update((int(u),int(v)) for u,v in zip(a.ravel(),b.ravel()))
print('GIS sheets',len(squares),'source tiles',len(needed),flush=True)
xmin=min(x for x,y in needed)
ymin=min(y for x,y in needed)
data=np.zeros(((max(y for x,y in needed)-ymin+1)*512,(max(x for x,y in needed)-xmin+1)*512),np.int16)
with ThreadPoolExecutor(max_workers=5) as ex:
    for (x,y),grid in ex.map(fetch,sorted(needed)):
        i,j=(x-xmin)*512,(y-ymin)*512
        data[j:j+512,i:i+512]=grid


def height(x,y):
    a,b=mercator(x,y)
    return map_coordinates(data,[(b-ymin)*512-.5,(a-xmin)*512-.5],order=1).astype(float)


for i,j in squares:
    file=tiles / f'{i}_{j}.png'
    if file.exists():
        continue
    row,col=np.mgrid[-1:801,-1:801]
    h=height(i*500+col*.625,j*500+row*.625)
    # One pixel of overlap for centered slope differences at sheet boundaries.
    encoded=np.minimum(255,np.rint(np.sqrt(np.maximum(0,h))*3.5)).astype('uint8')
    with rasterio.open(file,'w',driver='PNG',width=802,height=802,count=1,dtype='uint8') as out:
        out.write(encoded,1)
print('Terrain complete',flush=True)


def town(r):
    return r['nameascii'] or r['name']


towns=[]
for r in shapefile.Reader(str(base/'ne_10m_populated_places_simple.zip')).iterRecords():
    x,y=project([[r['longitude'],r['latitude']]])[0]
    if sh.contains_xy(land,x,y) and min(math.hypot(x-p['x'],y-p['y']) for p in zones.values())>12:
        towns.append([town(r),round(x),round(y),int(r['scalerank'])])
streams=[]
for item in shapefile.Reader(str(base/'ne_10m_rivers_europe.zip')).iterShapeRecords():
    pts=project(item.shape.points)
    if not len(pts) or len(pts)<2:
        continue
    line=sh.LineString(pts).simplify(.45)
    mid=line.interpolate(.5,normalized=True)
    streams.append([item.record['name'] or '',round(mid.x),round(mid.y),
                   'M'+' '.join('%g,%g'%tuple(q) for q in np.round(line.coords,1))])

# A* costs reflect distance, grade and exposure. These are model corridors, not historical survey data.
def corridor(p,q):
    x,y=p['x'],p['y']
    dx,dy=q['x']-x,q['y']-y
    dist=math.hypot(dx,dy)
    step=max(2.5,dist/90)
    u,v=round(dx/step),round(dy/step)
    top,left=min(0,v)-12,min(0,u)-12
    rows,cols=np.mgrid[top:max(0,v)+13,left:max(0,u)+13]
    h=height(x+cols*step,y+rows*step)
    mask=sh.contains_xy(land,x+cols*step,y+rows*step)
    field=gaussian_filter(h,1.25)
    penalty=np.where(mask,1+np.maximum(h,0)/4200,15)
    start=(-top,-left)
    end=(v-top,u-left)
    if p['core']=='US':
        return [round(dist),0,0,0,[],[]]
    costs={start:0}
    prev={}
    queue=[(0,0,start)]
    while queue:
        _,cost,at=heappop(queue)
        if at==end:
            break
        if cost>costs[at]: continue
        for i,j in ((0,1),(1,0),(-1,0),(0,-1),(-1,1),(1,-1),(1,1),(-1,-1)):
            a,b=at[0]+i,at[1]+j
            if a<0 or b<0 or a>=rows.shape[0] or b>=rows.shape[1]:continue
            price=cost+math.hypot(i,j)*penalty[a,b]+abs(field[at]-field[a,b])/(65*step)
            if costs.get((a,b),1e12)<=price:continue
            costs[(a,b)]=price
            prev[(a,b)]=at
            heappush(queue,(price+math.hypot(end[0]-a,end[1]-b),price,(a,b)))
    path=[end]
    while path[-1]!=start:path.append(prev[path[-1]])
    path.reverse()
    coords=np.array([(x+(b+left)*step,y+(a+top)*step) for a,b in path])
    coords[-1]=q['x'],q['y']
    route=sh.LineString(coords).simplify(step*.62)
    readings=np.array([max(0,field[k]) for k in path])
    # Sample equal distances along the actual polyline. Keep a compact elevation
    # profile for the staff map, independently of which raster sheets are loaded.
    samples=[route.interpolate(d, normalized=True) for d in np.linspace(0,1,49)]
    elevation=height(np.array([p.x for p in samples]),np.array([p.y for p in samples]))
    return [round(route.length),round(np.max(readings)),round(np.sum(np.maximum(0,np.diff(readings)))),
            round(-np.sum(np.minimum(0,np.diff(readings)))),np.rint(np.array(route.coords)[1:-1]).astype(int).ravel().tolist(),
            np.maximum(0,np.rint(elevation)).astype(int).tolist()]


edges={}
for name,p in zones.items():
    for key in p['links']:
        if name<key:
            edges[name+'|'+key]=corridor(p,zones[key])
heights={k:0 if p['core']=='US' else max(0,round(height(np.array([p['x']]),np.array([p['y']]))[0])) for k,p in zones.items()}
# Place conventional woodland and reed symbols within each sector. These are
# cartographic illustrations of its terrain class, not a historical tree survey.
def land_marks():
    rng=np.random.default_rng(19390901)
    sheets={}
    for p in zones.values():
        if p['core']=='US':continue
        region=geometry(p['path'])
        if region.is_empty:continue
        x0,y0,x1,y1=region.bounds
        y,x=np.mgrid[y0:y1:7.,x0:x1:7.]
        x+=rng.uniform(-3,3,x.shape)
        y+=rng.uniform(-3,3,y.shape)
        noise=gaussian_filter(rng.normal(size=x.shape),2.2)*6
        terrain=p['terrain']
        threshold={'forest':-.45,'marsh':-.15,'plains':1.25}.get(terrain,.66)
        selected=(noise+rng.normal(0,.4,x.shape)>threshold)&(np.hypot(x-p['x'],y-p['y'])>7)
        selected &= sh.contains_xy(region,x,y)
        x,y=x[selected],y[selected]
        alt=height(x,y)
        for a,b,h in zip(x,y,alt):
            if h<=0 or h>1750:continue
            key=f'{math.floor(a/500)}_{math.floor(b/500)}'
            sheets.setdefault(key,[]).extend([round(a),round(b),int(terrain=='marsh')])
    return sheets

models=dict(edges=edges,heights=heights,streams=streams,towns=towns,marks=land_marks(),sheets=[f'{i}_{j}' for i,j in squares])
Path('src/assets/atlas-detail.json').write_text(json.dumps(models,separators=(',',':'),ensure_ascii=False),encoding='utf8')
print('Operational links',len(edges),'streams',len(streams),'towns',len(towns))
