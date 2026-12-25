"""Compile Natural Earth GIS datasets into a world map, a sector adjacency graph and sea lanes.

The world uses a Mercator projection centred on 39°E. The map seam runs down
141°W, the Alaska–Yukon frontier, so the Atlantic, Europe, Asia and the whole
Pacific stay continuous. One map unit is 1/4505 of an earth radian, which is
about a kilometre at 45° latitude. Gameplay distances are geodesic.
"""
import base64
import json
import math
from heapq import heappop, heappush
from pathlib import Path

import numpy as np
import rasterio
import shapefile
import shapely as sh
from scipy.ndimage import label, map_coordinates
from shapely import STRtree
from shapely.affinity import translate
from shapely.geometry import shape, Polygon, box, MultiPoint, LineString, Point
from shapely.ops import unary_union

CACHE = Path('.cache/map')
DEST = Path('src/assets')
MERIDIAN, K = 39.0, 4505.0
SEAM = MERIDIAN - 180
NORTH, SOUTH = 80.0, -57.0
CLIP = box(-180, SOUTH, 180, NORTH)
WEST, EAST = box(-180, -90, SEAM, 90), box(SEAM, -90, 180, 90)


def mercator_y(lat):
    return -K * np.log(np.tan(np.pi / 4 + np.radians(lat) / 2))


X0, WIDTH = -K * math.pi, 2 * K * math.pi
Y0, Y1 = float(mercator_y(NORTH)), float(mercator_y(SOUTH))
AREA = box(X0, Y0, X0 + WIDTH, Y1)


def project(positions):
    lon, lat = np.asarray(positions, dtype=float).T
    return np.column_stack((K * np.radians(lon - MERIDIAN), mercator_y(lat)))


def wrap_lon(lon):
    return lon + 360 if lon < SEAM else lon


def wrap(geom):
    """Move everything west of the seam to the far eastern edge of the map.

    Border coordinates a hair west of the seam are survey noise, not land, so
    pieces that never reach 0.3 degrees past it are dropped.
    """
    if geom.is_empty:
        return geom
    west, east = geom.intersection(WEST), geom.intersection(EAST)
    pieces = [p for p in parts(west) if p.bounds[0] < SEAM - 0.3]
    if not pieces:
        return east
    return unary_union([east, translate(unary_union(pieces), 360)])


ORIGINS = {
    'DE': 'DEU AUT CZE LIE', 'PL': 'POL',
    'FR': 'FRA MCO DZA TUN MAR MRT MLI NER TCD SEN GIN CIV BFA BEN TGO CMR CAF COG GAB MDG COM DJI '
          'SYR LBN VNM LAO KHM NCL PYF WLF SPM MAF BLM CLP',
    'GB': 'GBR JEY GGY IMN GIB MLT CYP CYN CNM ESB WSB EGY SDN SDS ISR PSX JOR KWT BHR QAT ARE OMN SOL '
          'KEN UGA TZA ZMB ZWE MWI BWA NGA GHA SLE GMB IND PAK BGD NPL BTN LKA MDV MMR MYS SGP BRN HKG '
          'SLB FJI KIR TUV TON VUT PCN BLZ JAM BHS TTO BRB GUY FLK SGS BMU CYM TCA VGB AIA MSR ATG DMA '
          'GRD KNA LCA VCT SHN MUS SYC IOT KAS IOA SPI',
    'IT': 'ITA ALB VAT SMR LBY ERI ETH SOM',
    'SU': 'RUS UKR BLR ARM GEO AZE KAZ UZB TKM KGZ TJK KAB',
    'ES': 'ESP AND SAH GNQ', 'PT': 'PRT AGO MOZ GNB CPV STP TLS MAC',
    'IE': 'IRL', 'SE': 'SWE', 'NO': 'NOR', 'FI': 'FIN ALD', 'DK': 'DNK ISL FRO GRL',
    'NL': 'NLD IDN SUR ABW CUW SXM', 'BE': 'BEL COD RWA BDI', 'LU': 'LUX', 'CH': 'CHE', 'SK': 'SVK',
    'HU': 'HUN', 'RO': 'ROU MDA', 'BG': 'BGR', 'YU': 'SRB SVN HRV BIH MNE KOS MKD', 'GR': 'GRC',
    'TR': 'TUR', 'EE': 'EST', 'LV': 'LVA', 'LT': 'LTU',
    'US': 'USA PRI VIR GUM ASM UMI PHL PAN USG', 'CA': 'CAN', 'MX': 'MEX', 'CT': 'GTM HND SLV NIC CRI',
    'CU': 'CUB HTI DOM', 'VE': 'VEN', 'CO': 'COL ECU', 'PE': 'PER BOL', 'BR': 'BRA',
    'AR': 'ARG URY PRY', 'CL': 'CHL',
    'ZA': 'ZAF NAM LSO SWZ', 'LR': 'LBR', 'IQ': 'IRQ', 'IR': 'IRN', 'SA': 'SAU YEM', 'AF': 'AFG',
    'MN': 'MNG', 'CN': 'CHN', 'JP': 'JPN KOR PRK TWN MNP PLW FSM MHL', 'TH': 'THA',
    'AU': 'AUS PNG NRU NFK HMD CSI ATC', 'NZ': 'NZL WSM COK NIU',
}
# States created entirely by transferring territory in 1939.
CREATED = ['MC', 'TB']


def read(layer):
    for record in shapefile.Reader(str(CACHE / f'ne_10m_{layer}.zip')).iterShapeRecords():
        if not CLIP.intersects(box(*record.shape.bbox)):
            continue
        raw = shape(record.shape.__geo_interface__)
        geo = raw if layer == 'rivers_lake_centerlines' else raw.buffer(0)
        yield record.record, geo.intersection(CLIP)


def parts(g):
    if g.is_empty:
        return
    if hasattr(g, 'geoms'):
        for piece in g.geoms:
            yield from parts(piece)
    else:
        yield g


def path(geom, minimum=6):
    result = []
    for part in parts(geom):
        if isinstance(part, Polygon):
            if part.area < minimum:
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
    states[new] = states[new].union(area) if new in states else area


def to_map(geom, tolerance=.84):
    return sh.transform(wrap(geom), project).buffer(0).intersection(AREA).simplify(tolerance)


data = {r['ADM0_A3']: g for r, g in read('admin_0_countries') if not g.is_empty}
print('Missing codes', [c for codes in ORIGINS.values() for c in codes.split() if c not in data])
states = {k: unary_union([data.pop(code) for code in codes.split() if code in data])
          for k, codes in ORIGINS.items()}
# Approximate the pre-invasion frontiers of September 1939. Interior sectors are game regions.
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
# Asia and Africa in 1939: Manchukuo, Tibet, Karafuto, the Kurils, Spanish
# Morocco, the Aden Protectorate and the Italian Dodecanese.
transfer('CN','MC',[(117.4,40.15),(119.8,39.9),(121,38.5),(125,39.5),(136.5,42.0),(136.5,54.5),(119.0,54.5),(115.5,50.5),(115.5,44.5),(116.4,42)])
transfer('CN','TB',[(78.0,33.5),(79.5,35.6),(86,36.1),(90,35.8),(94,35.6),(98.5,32.5),(99,29),(98.0,27.5),(92,26.5),(85,26.5),(78.0,30.0)])
transfer('SU','JP',[(141,45.8),(145,45.8),(145,50),(141,50)])
transfer('SU','JP',[(145,43),(150,43),(157.5,50.5),(156.8,51.5),(155.5,51)])
transfer('FR','ES',[(-6.4,35.95),(-6.0,34.95),(-4.5,34.9),(-2.0,35.0),(-1.9,35.4),(-5.3,36.1)])
# Natural Earth draws Western Sahara inside Morocco. In 1939 it was Spanish.
transfer('FR','ES',[(-17.2,20.7),(-13.0,20.8),(-13.0,23.0),(-12.0,23.45),(-12.0,26.0),(-8.67,26.0),(-8.67,27.67),(-13.2,27.67),(-14.5,27.0),(-16.5,24.5),(-17.2,21.5)])
transfer('SA','GB',[(43.3,12.4),(46,12.8),(52.3,15.6),(53.1,16.6),(52,19),(46,17.3),(44.5,13.6)])
transfer('GR','IT',[(26.4,37.55),(28.5,37.55),(28.5,35.8),(27.5,35.3),(26.95,35.3),(26.95,35.8),(26.4,36.3)])
for code in ['YU', 'NO']:
    states[code] = states[code].intersection(box(-12, 35.93, 40, 72))
geographic = {k: wrap(g) for k, g in states.items()}
states = {k: to_map(g) for k, g in states.items()}

anchors = {}
for row in Path('tools/provinces.txt').read_text(encoding='utf8').splitlines():
    if not row or row.startswith('#'):
        continue
    code, name, lon, lat, terrain, resource, *flags = row.split()
    lon, lat = wrap_lon(float(lon)), float(lat)
    x, y = np.rint(project([[lon, lat]])[0]).astype(int).tolist()
    anchors[name] = dict(core=code, x=x, y=y, terrain=terrain, resource=resource,
                         coast='port' in flags, links=[], lon=round(lon, 2), lat=round(lat, 2))
    if 'isle' in flags:
        # Guarantee a selectable island about 15 km across without covering a neighbor.
        others = [g for k, g in states.items() if k != code and g.distance(Point(x, y)) < 40]
        disk = Point(x, y).buffer(14 * K / 6371 / math.cos(math.radians(lat)), 12)
        if others:
            disk = disk.difference(unary_union(others))
        states[code] = states[code].union(disk)

zones = {n: Polygon() for n in anchors}
for code, state in states.items():
    names = [n for n, p in anchors.items() if p['core'] == code]
    if not names:
        print('No sectors for', code)
        continue
    # Partition each landmass by the sector cities that actually lie on it so
    # distant colonies and peninsulas across water never steal slivers.
    for cluster in parts(state.buffer(3)):
        piece = state.intersection(cluster)
        if piece.is_empty:
            continue
        local = [n for n in names if piece.distance(Point(anchors[n]['x'], anchors[n]['y'])) < 15]
        if not local:
            local = [min(names, key=lambda n: piece.distance(Point(anchors[n]['x'], anchors[n]['y'])))]
        if len(local) == 1:
            zones[local[0]] = zones[local[0]].union(piece)
        else:
            centers = MultiPoint([(anchors[n]['x'], anchors[n]['y']) for n in local])
            for name, cell in zip(local, sh.voronoi_polygons(centers, extend_to=AREA, ordered=True).geoms):
                zones[name] = zones[name].union(piece.intersection(cell))
    for name in names:
        if not zones[name].contains(Point(anchors[name]['x'], anchors[name]['y'])):
            print('Off-center', name, round(zones[name].distance(Point(anchors[name]['x'], anchors[name]['y']))))
        anchors[name]['path'] = path(zones[name])
        if not anchors[name]['path']:
            print('Empty sector', name)

# Only a sector's anchor-connected landmass can carry overland corridors;
# unseeded islands and enclaves still paint politically without teleporting.
bodies = {}
for name, geom in zones.items():
    pt = Point(anchors[name]['x'], anchors[name]['y'])
    clusters = list(parts(geom.buffer(3)))
    bodies[name] = geom.intersection(min(clusters, key=lambda c: c.distance(pt))) if clusters else geom

names = list(zones)
tree = STRtree([bodies[n] for n in names])
for i, a in enumerate(names):
    g = bodies[a]
    for j in tree.query(g.buffer(1.25)):
        b = names[j]
        if j <= i or anchors[a]['core'] is None:
            continue
        h = bodies[b]
        if g.distance(h) < 1.2 and g.intersection(h.buffer(1.25)).area > 6:
            anchors[a]['links'].append(b)
            anchors[b]['links'].append(a)

# Ferries, causeways and bridges that the coastline detail does not join. The
# Alaska–Yukon road crosses the map seam.
for a, b in [('Copenhagen','Aarhus'),('Istanbul','Bursa'),('Istanbul','Ankara'),('Tirana','Skopje'),
             ('Gibraltar','Malaga'),('Gdynia','Königsberg'),('Trieste','Ljubljana'),
             ('Sendai','Sapporo'),('Hiroshima','Fukuoka'),('Hiroshima','Matsuyama'),('Osaka','Matsuyama'),
             ('Fairbanks','Yukon'),('Singapore','Kuala-Lumpur'),('Suez','Cairo')]:
    for u, v in [(a, b), (b, a)]:
        if v not in anchors[u]['links']:
            anchors[u]['links'].append(v)

# Straits that the coastline simplification or a far-flung island joins by
# land. Crossing them needs a convoy.
for a, b in [('Pusan','Fukuoka'),('Sapporo','Karafuto'),('Sapporo','Kurils'),('Kurils','Kamchatka'),
             ('Kurils','Sakhalin'),('Ceylon','Madras'),('Port-Moresby','Townsville'),('Palembang','Batavia'),
             ('Palembang','Pontianak'),('Kupang','Celebes'),('Celebes','Balikpapan'),('Celebes','Ambon'),
             ('Kupang','Ambon'),('Ambon','Hollandia'),('Lae','Rabaul'),('Guadalcanal','Fiji'),
             ('Havana','Santo-Domingo'),('Miami','Santo-Domingo'),('Miami','Havana'),('Trinidad','Caracas'),
             ('Trinidad','Georgetown'),('Crete','Rhodes'),('Crete','Athens'),('Belfast','Edinburgh'),
             ('Belfast','Inverness'),('Reykjavík','Greenland'),('Port-Blair','Rangoon'),('Port-Blair','Kota-Bharu'),
             ('Canaries','Marrakesh'),('Canaries','Rio-de-Oro'),('Azores','Faro'),('Dutch-Harbor','Attu'),
             ('Hainan','Guangzhou'),('Hainan','Nanning'),('Wellington','Christchurch'),('Gibraltar','Tetouan'),
             ('Tetouan','Seville'),('Tetouan','Malaga')]:
    for u, v in [(a, b), (b, a)]:
        if u in anchors and v in anchors[u]['links']:
            anchors[u]['links'].remove(v)

for name, p in anchors.items():
    if not p['links'] and not p['coast']:
        print('Isolated', name)


def unwrap(p, q):
    """Return q's x shifted by a world width when the short way crosses the seam."""
    dx = q['x'] - p['x']
    return q['x'] - WIDTH * round(dx / WIDTH)


# Intersect each movement corridor with the main rivers, retaining the largest crossing.
waterways = [(r['scalerank'], r['name_en'], sh.transform(wrap(g), project))
             for r, g in read('rivers_lake_centerlines')
             if r['name_en'] and r['scalerank'] <= 5]
river_tree = STRtree([w[2] for w in waterways])
for p in anchors.values():
    p['crossings'] = {}
    for key in p['links']:
        q = anchors[key]
        if abs(q['x'] - p['x']) > WIDTH / 2:
            continue
        road = LineString([(p['x'], p['y']), (q['x'], q['y'])])
        hits = [waterways[i][:2] for i in river_tree.query(road) if waterways[i][2].intersects(road)]
        if hits:
            p['crossings'][key] = min(hits)[1]

# ---------------------------------------------------------------- Sea lanes
# A one-degree ocean grid from the seam eastward. Narrow straits are opened by
# hand and tagged with the sector that commands them. An enemy who holds that
# sector closes the strait to your convoys.
STEP = 1.0
COLS, ROWS = int(360 / STEP), int((NORTH - SOUTH) / STEP)
land = unary_union(list(geographic.values()) + [wrap(g) for g in data.values()])
sh.prepare(land)
jj, ii = np.mgrid[0:ROWS, 0:COLS]
lons, lats = SEAM + (ii + .5) * STEP, SOUTH + (jj + .5) * STEP
water = ~sh.contains_xy(land, lons, lats)
STRAITS = [
    # name, commanding sector, opened cells (lon, lat), tag box (lon0, lat0, lon1, lat1)
    ('Strait of Gibraltar', 'Gibraltar', [(-5.5, 35.5), (-5.5, 36.5)], (-6, 35, -5, 37)),
    ('Suez Canal', 'Suez', [(32.5, 31.5), (32.5, 30.5), (32.5, 29.5), (32.5, 28.5), (33.5, 28.5), (33.5, 27.5), (34.5, 27.5)], (32, 27, 35, 32)),
    ('Panama Canal', 'Panama', [(-79.5, 8.5), (-79.5, 9.5)], (-80, 8, -79, 10)),
    ('Turkish Straits', 'Istanbul', [(26.5, 40.5), (27.5, 40.5), (28.5, 40.5), (29.5, 41.5), (28.5, 41.5)], (26, 40, 30, 42)),
    ('Danish Straits', 'Copenhagen', [(11.5, 56.5), (12.5, 56.5), (12.5, 55.5), (12.5, 54.5)], (9, 54, 13, 57)),
    ('Singapore Strait', 'Singapore', [(101.5, 2.5), (101.5, 1.5), (102.5, 1.5), (103.5, 1.5), (104.5, 1.5)], (101, 0.6, 105, 3)),
    ('Bab-el-Mandeb', 'Aden', [(43.5, 13.5)], (42, 12, 44, 14.5)),
]
# Isthmuses narrower than a grid cell. Ships cannot cross these except
# through an opened strait.
BARRIERS = [
    [(-87.5, 13.2), (-85.7, 11.2), (-84, 10), (-82.6, 8.9), (-81, 8.3), (-79.9, 8.9), (-79.0, 9.0), (-77.8, 8.6), (-77.2, 7.9)],
    [(98.4, 15.0), (98.9, 12.0), (99.2, 10.3), (99.6, 8.6), (100.3, 6.8), (101.0, 5.0), (102.0, 3.2), (103.3, 1.9)],
    # Pack ice closed the Northwest Passage to wartime shipping.
    [(-95.5, 69.0), (-95.5, 79.9)],
]
cell = lambda lon, lat: int((lat - SOUTH) // STEP) * COLS + int((wrap_lon(lon) - SEAM) // STEP)
for line in BARRIERS:
    for (a, b), (c, d) in zip(line, line[1:]):
        for t in np.linspace(0, 1, 60):
            water.flat[cell(a + (c - a) * t, b + (d - b) * t)] = False
for _, _, opened, _ in STRAITS:
    for lon, lat in opened:
        water.flat[cell(lon, lat)] = True
components, _ = label(water)
main = np.bincount(components.ravel())[1:].argmax() + 1
water &= components == main
straits = []
for name, sector, opened, (a, b, c, d) in STRAITS:
    tagged = [int(k) for k in np.flatnonzero(water & (lons > a) & (lons < c) & (lats > b) & (lats < d))]
    lon, lat = np.mean([o[0] for o in opened]), np.mean([o[1] for o in opened])
    x, y = project([[wrap_lon(lon), lat]])[0]
    straits.append(dict(name=name, sector=sector, cells=tagged, x=round(float(x)), y=round(float(y))))

def haversine(lon1, lat1, lon2, lat2):
    p1, p2 = np.radians(lat1), np.radians(lat2)
    h = np.sin((p2 - p1) / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(np.radians(lon2 - lon1) / 2) ** 2
    return 12742 * np.arcsin(np.sqrt(np.minimum(1, h)))

harbors = {}
flat_water = np.flatnonzero(water)
for name, p in anchors.items():
    if not p['coast']:
        continue
    d = haversine(p['lon'], p['lat'], lons.flat[flat_water], lats.flat[flat_water])
    best = int(np.argmin(d))
    if d[best] > 420:
        print('Harbor without sea access', name, round(float(d[best])))
        continue
    harbors[name] = int(flat_water[best])


def sail(start, closed=()):
    shut = {k for s in straits if s['name'] in closed for k in s['cells']}
    dist = {start: 0.0}
    queue = [(0.0, start)]
    while queue:
        d, k = heappop(queue)
        if d > dist[k]:
            continue
        j, i = divmod(k, COLS)
        for dj in (-1, 0, 1):
            for di in (-1, 0, 1):
                n_j, n_i = j + dj, (i + di) % COLS
                if (not dj and not di) or not 0 <= n_j < ROWS:
                    continue
                n = n_j * COLS + n_i
                if not water.flat[n] or n in shut:
                    continue
                # A diagonal step may not cut the corner of a land cell.
                if dj and di and not (water.flat[j * COLS + n_i] and water.flat[n_j * COLS + i]):
                    continue
                nd = d + float(haversine(lons.flat[k], lats.flat[k], lons.flat[n], lats.flat[n]))
                if nd < dist.get(n, 1e18):
                    dist[n] = nd
                    heappush(queue, (nd, n))
    return dist


for a, b, closed in [('London', 'New-York', ''), ('Marseille', 'Alexandria', ''),
                     ('London', 'Alexandria', ''), ('London', 'Alexandria', 'Strait of Gibraltar'),
                     ('Bombay', 'London', ''), ('Bombay', 'London', 'Suez Canal'), ('Bombay', 'Alexandria', 'Bab-el-Mandeb'),
                     ('New-York', 'San-Francisco', ''), ('New-York', 'San-Francisco', 'Panama Canal'),
                     ('Odessa', 'Athens', ''), ('Odessa', 'Athens', 'Turkish Straits'),
                     ('Leningrad', 'Hamburg', ''), ('Leningrad', 'Hamburg', 'Danish Straits'),
                     ('Rangoon', 'Hong-Kong', ''), ('Rangoon', 'Hong-Kong', 'Singapore Strait'),
                     ('Tokyo', 'Pearl-Harbor', ''), ('San-Francisco', 'Pearl-Harbor', ''),
                     ('Sydney', 'San-Francisco', ''), ('Hiroshima', 'Pusan', '')]:
    reach = sail(harbors[a], (closed,))
    km = reach.get(harbors[b])
    print('Sea', a, '->', b, 'closed:' + (closed or '-'), round(km) if km else 'no route')

bits = np.packbits(water.ravel().astype(np.uint8))
sea = dict(lon0=SEAM, lat0=SOUTH, step=STEP, cols=COLS, rows=ROWS,
           water=base64.b64encode(bits.tobytes()).decode('ascii'), harbors=harbors, straits=straits)

lakes = [to_map(g) for r, g in read('lakes') if r['scalerank'] <= 6 and g.area > .006]
rivers = [sh.transform(wrap(g), project).intersection(AREA).simplify(.84)
          for r, g in read('rivers_lake_centerlines') if r['scalerank'] <= 6]
world = dict(bounds=[round(X0, 1), round(Y0, 1), round(WIDTH, 1), round(Y1 - Y0, 1)],
             projection=dict(meridian=MERIDIAN, k=K), provinces=anchors,
             borders={k: path(g) for k, g in states.items()}, sea=sea,
             lakes=path(sh.GeometryCollection(lakes)), rivers=path(sh.GeometryCollection(rivers)),
             outer=path(to_map(unary_union(list(data.values()))) if data else sh.GeometryCollection()))
(DEST / 'theater.json').write_text(json.dumps(world, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
print('Sectors', len(anchors), 'links', sum(len(p['links']) for p in anchors.values()) // 2,
      'harbors', len(harbors), 'leftover', sorted(data))

# Resample global shaded relief to the map at four units per pixel.
SCALE = 4
w, h = int(math.ceil(WIDTH / SCALE)), int(math.ceil((Y1 - Y0) / SCALE))
with rasterio.open(CACHE / 'SR_HR.tif') as ds:
    heights = ds.read(1)
    with rasterio.open(DEST / 'relief.png', 'w', driver='PNG', width=w, height=h, count=1, dtype='uint8') as out:
        for row in range(0, h, 100):
            rows = min(100, h - row)
            y, x = np.mgrid[row:row + rows, 0:w].astype(float)
            x = X0 + (x + .5) * SCALE
            y = Y0 + (y + .5) * SCALE
            lon = (MERIDIAN + np.degrees(x / K) + 180) % 360 - 180
            lat = np.degrees(2 * np.arctan(np.exp(-y / K)) - np.pi / 2)
            values = map_coordinates(heights, [(90 - lat) * 60, (lon + 180) * 60], order=1, mode='nearest')
            out.write(values.astype('uint8'), 1, window=rasterio.windows.Window(0, row, w, rows))
print('Relief', w, h)
