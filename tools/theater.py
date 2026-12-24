"""Compile Natural Earth GIS datasets into a conic map and a province adjacency graph."""
import json
from pathlib import Path

import numpy as np
import rasterio
import shapefile
import shapely as sh
from scipy.ndimage import map_coordinates
from shapely.geometry import shape, Polygon, box, MultiPoint, LineString
from shapely.ops import unary_union

CACHE = Path('.cache/map')
DEST = Path('src/assets')
AREA = box(-3100, -2530, 4050, 2470)
CLIP = box(-34, 22, 84, 75)
ORIGINS = {
    'DE': 'DEU AUT CZE LIE', 'PL': 'POL', 'FR': 'FRA MCO', 'GB': 'GBR JEY GGY IMN GIB MLT CYP CYN CNM ESB WSB',
    'IT': 'ITA ALB VAT SMR', 'SU': 'RUS UKR BLR ARM GEO AZE', 'ES': 'ESP AND', 'PT': 'PRT',
    'IE': 'IRL', 'SE': 'SWE', 'NO': 'NOR', 'FI': 'FIN ALD', 'DK': 'DNK ISL FRO',
    'NL': 'NLD', 'BE': 'BEL', 'LU': 'LUX', 'CH': 'CHE', 'SK': 'SVK', 'HU': 'HUN',
    'RO': 'ROU MDA', 'BG': 'BGR', 'YU': 'SRB SVN HRV BIH MNE KOS MKD', 'GR': 'GRC',
    'TR': 'TUR', 'EE': 'EST', 'LV': 'LVA', 'LT': 'LTU',
}


def project(positions):
    lon, lat = positions.T
    theta = np.radians(lon - 13) * .78
    radius = (97 - lat) * 111
    return np.column_stack((radius * np.sin(theta), radius * np.cos(theta) - 5106))


def read(layer):
    for record in shapefile.Reader(str(CACHE / f'ne_10m_{layer}.zip')).iterShapeRecords():
        if not CLIP.intersects(box(*record.shape.bbox)):
            continue
        geo = shape(record.shape.__geo_interface__).buffer(0) if layer != 'rivers_lake_centerlines' else shape(record.shape.__geo_interface__)
        yield record.record, geo.intersection(CLIP)


def parts(g):
    if g.is_empty:
        return
    if hasattr(g, 'geoms'):
        for piece in g.geoms:
            yield from parts(piece)
    else:
        yield g


def path(geom):
    result = []
    for part in parts(geom):
        if isinstance(part, Polygon):
            if part.area < 6:
                continue
            rings = [part.exterior, *part.interiors]
        elif isinstance(part, LineString):
            rings = [part]
        else:
            continue
        for ring in rings:
            points = np.round(np.asarray(ring.coords), 1)
            result.append('M' + ' '.join('%g,%g' % tuple(p) for p in points))
            if isinstance(part, Polygon):
                result.append('Z')
    return ''.join(result)


def transfer(old, new, points):
    area = states[old].intersection(Polygon(points))
    states[old] = states[old].difference(area)
    states[new] = states[new].union(area)


def to_map(geom):
    return sh.transform(geom, project).buffer(0).intersection(AREA).simplify(.84)


data = {r['ADM0_A3']: g for r, g in read('admin_0_countries') if not g.is_empty}
states = {k: unary_union([data.pop(code) for code in codes.split()]) for k, codes in ORIGINS.items()}
# Approximate the pre-invasion frontiers. Interior sectors are game regions.
transfer('PL','DE',[(13,50),(14,55),(17.85,55),(17.55,54.59),(17.79,54.23),(17.17,53.97),(17.1,53.62),(16.03,53.15),(15.8,52.64),(15.87,52.05),(16.45,51.69),(17.65,51.53),(17.93,51.14),(18.56,50.89),(18.87,50.37),(18.27,49.7),(16,49)])
transfer('PL','DE',[(18.85,55.5),(18.96,53.77),(19.9,53.23),(20.5,53.27),(21.95,53.42),(22.83,54.4),(23,55.5)])
transfer('SU','DE',[(18,53),(23,53),(22.9,55.5),(18,55.5)])
transfer('LT','DE',[(20,55),(22.8,55),(21.1,55.89),(20,55.89)])
transfer('SU','HU',[(21.1,47.7),(23.96,47.7),(24.7,48.06),(22.8,49.11),(21.6,49.06)])
transfer('SU','PL',[(19,48.5),(23.9,47.6),(25.2,47.8),(26.43,48.44),(26.1,49.5),(26.6,50.28),(27.12,50.62),(27.41,51.38),(27.2,52.25),(26.63,53.52),(27.95,54.8),(28.15,55.85),(22,55.7)])
transfer('LT','PL',[(24.42,53.5),(24.96,54.55),(25.1,55.02),(26.52,55.69),(27.1,54.05)])
transfer('SU','RO',[(24,47.96),(26.6,48.49),(28.11,48.2),(29.61,46.99),(30.33,46.48),(30.46,45.77),(28.9,45.09),(26.4,45)])

transfer('SK','HU',[(17.3,47.2),(17.92,48.16),(19.27,48.23),(20,48.48),(21.36,48.8),(22.5,48.81),(22,47.1)])
transfer('BG','RO',[(27.34,44.7),(27.7,43.72),(28.6,43.32),(29.7,44.7)])
transfer('SU','FI',[(26,59.8),(30.11,60.15),(31.59,61.02),(32.87,62.1),(30.99,64.08),(30.04,65.38),(30.63,67.94),(32.01,70.02),(26,70)])
for code in ['YU','ES','NO']:
    states[code] = states[code].intersection(box(-12,35.93,40,72))
# Transatlantic staging inset
states = {k: to_map(g) for k,g in states.items()}
states['US'] = Polygon([(-2950,-650),(-2360,-650),(-2290,-410),(-2350,-230),(-2280,-215),(-2450,-70),(-2480,130),(-2590,260),(-2750,345),(-2950,345)])
anchors = {}
for row in Path('tools/provinces.txt').read_text(encoding='utf8').splitlines():
    if not row or row.startswith('#'):
        continue
    code, name, x, y, terrain, resource, *port = row.split()
    if code == 'US':
        x, y = {'Washington':(-2630,90),'New-York':(-2510,-130),'Boston':(-2410,-390)}[name]
    else:
        x, y = np.rint(project(np.array([[float(x),float(y)]]))[0]).astype(int).tolist()
    anchors[name] = dict(core=code,x=x,y=y,terrain=terrain,resource=resource,coast=bool(port),links=[])

zones = {}
for code, state in states.items():
    names = [n for n,p in anchors.items() if p['core'] == code]
    centers = MultiPoint([(anchors[n]['x'],anchors[n]['y']) for n in names])
    cells = sh.voronoi_polygons(centers, extend_to=AREA, ordered=True).geoms if len(names)>1 else [AREA]
    for name, cell in zip(names, cells):
        zones[name] = state.intersection(cell)
        if not zones[name].contains(sh.Point(anchors[name]['x'],anchors[name]['y'])):
            print('Off-center', name, round(zones[name].distance(sh.Point(anchors[name]['x'],anchors[name]['y']))))
        anchors[name]['path'] = path(zones[name])

for i,(a, g) in enumerate(zones.items()):
    for b,h in list(zones.items())[i+1:]:
        if a != b and g.distance(h) < 1.2 and g.intersection(h.buffer(1.25)).area > 6:
            anchors[a]['links'].append(b)
            anchors[b]['links'].append(a)

for a,b in [('Copenhagen','Aarhus'),('Istanbul','Bursa'),('Istanbul','Ankara'),('Tirana','Skopje'),('Gibraltar','Malaga'),('Gdynia','Königsberg'),('Trieste','Ljubljana')]:
    for u,v in [(a,b),(b,a)]:
        if v not in anchors[u]['links']:
            anchors[u]['links'].append(v)

for name,p in anchors.items():
    if not p['links'] and not p['coast']:
        print('Isolated', name)

# Intersect each movement corridor with the main rivers, retaining the largest crossing.
waterways = [(r['scalerank'], r['name_en'], sh.transform(g, project))
             for r, g in read('rivers_lake_centerlines')
             if r['name_en'] and r['scalerank'] <= 5]
for p in anchors.values():
    p['crossings'] = {}
    for key in p['links']:
        q = anchors[key]
        road = LineString([(p['x'],p['y']), (q['x'],q['y'])])
        rivers_on_road = [(rank, name) for rank, name, river in waterways
                          if river.intersects(road)]
        if rivers_on_road:
            p['crossings'][key] = min(rivers_on_road)[1]

lakes = [to_map(g) for r,g in read('lakes') if r['scalerank'] <= 7 and g.area > .006]
rivers = [sh.transform(g,project).intersection(AREA).simplify(.84) for r,g in read('rivers_lake_centerlines') if r['scalerank'] <= 7]
world = dict(provinces=anchors,borders={k:path(g) for k,g in states.items()},
             lakes=path(sh.GeometryCollection(lakes)), rivers=path(sh.GeometryCollection(rivers)),
             outer=path(to_map(unary_union(list(data.values())))))
(DEST/'theater.json').write_text(json.dumps(world,ensure_ascii=False,separators=(',',':')),encoding='utf8')

# Resample elevation shading to a fixed 1.25 km geographic grid.
with rasterio.open(CACHE/'SR_HR.tif') as ds:
    heights = ds.read(1)
    with rasterio.open(DEST/'relief.png','w',driver='PNG',width=5720,height=4000,count=1,dtype='uint8') as out:
        for row in range(0,4000,100):
            y,x = np.mgrid[row:row+100,0:5720] * 1.25
            x -= 3100
            y += 2576
            lat = 97 - np.hypot(x,y)/111
            lon = 13 + np.degrees(np.arctan2(x,y))/.78
            values = map_coordinates(heights,[(90-lat)*60,(lon+180)*60],order=1)
            out.write(values,1,window=rasterio.windows.Window(0,row,5720,100))

