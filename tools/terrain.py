"""Build world height sheets, a settlement gazetteer and valley-following operational corridors.

Run from the project root after theater.py, with the same environment.
Mapzen elevation tiles are cached in .cache/map/dem. Europe, North Africa and
the Middle East use zoom 6 tiles and fine sheets of 500 map units. The rest of
the world uses zoom 5 tiles and coarse sheets of 1,000 map units.
"""
from concurrent.futures import ThreadPoolExecutor
from heapq import heappop, heappush
from pathlib import Path
from urllib.request import urlretrieve
import math, json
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
MERIDIAN, K = atlas['projection']['meridian'], atlas['projection']['k']
X0, Y0, WIDTH, HEIGHT = atlas['bounds']
FINE, COARSE = 500, 1000
# Fine sheets cover the original European theater and the Mediterranean.
FINE_BOX = (-14, 26, 62, 72)
ENCODE = 2.7  # sqrt(metres) * 2.7 fits Everest into one byte


def project(coords):
    lon, lat = np.asarray(coords, dtype=float).T
    lon = np.where(lon < MERIDIAN - 180, lon + 360, lon)
    return np.column_stack((K * np.radians(lon - MERIDIAN), -K * np.log(np.tan(np.pi / 4 + np.radians(lat) / 2))))


def geographic(x, y):
    lon = (MERIDIAN + np.degrees(np.asarray(x) / K) + 180) % 360 - 180
    lat = np.degrees(2 * np.arctan(np.exp(-np.asarray(y) / K)) - np.pi / 2)
    return lon, lat


def fine_area(x, y):
    lon, lat = geographic(x, y)
    a, b, c, d = FINE_BOX
    return (lon > a) & (lon < c) & (lat > b) & (lat < d)


def tile_xy(x, y, z):
    """Web Mercator tile coordinates. Both projections are Mercator, so this is linear."""
    n = 2 ** z
    lon, _ = geographic(x, y)
    return (lon + 180) / 360 * n, (1 + np.asarray(y) / (K * math.pi)) / 2 * n


cache = {}


def fetch(key):
    z, x, y = key
    file = elev / (f'{x}-{y}.tif' if z == 6 else f'z{z}-{x}-{y}.tif')
    for attempt in range(3):
        try:
            if not file.exists() or attempt:
                urlretrieve(f'https://s3.amazonaws.com/elevation-tiles-prod/geotiff/{z}/{x}/{y}.tif', file)
            with rasterio.open(file) as ds:
                return key, ds.read(1)
        except Exception:
            if attempt == 2:
                return key, np.zeros((512, 512), np.int16)


def prefetch(keys):
    keys = sorted(k for k in keys if k not in cache)
    if not keys:
        return
    print('Elevation tiles', len(keys), flush=True)
    with ThreadPoolExecutor(max_workers=8) as ex:
        for key, grid in ex.map(fetch, keys):
            cache[key] = grid


def height(x, y):
    x, y = np.broadcast_arrays(np.asarray(x, float), np.asarray(y, float))
    shape = x.shape
    x, y = x.ravel(), y.ravel()
    out = np.zeros(x.shape)
    fine = fine_area(x, y)
    for z, mask in ((6, fine), (5, ~fine)):
        if not mask.any():
            continue
        tx, ty = tile_xy(x[mask], y[mask], z)
        n = 2 ** z
        tx, ty = tx % n, np.clip(ty, 0, n - 1e-9)
        ix, iy = tx.astype(int), ty.astype(int)
        keys = set(zip(ix.tolist(), iy.tolist()))
        prefetch({(z, a, b) for a, b in keys})
        values = np.zeros(mask.sum())
        for a, b in keys:
            sel = (ix == a) & (iy == b)
            grid = cache[(z, a, b)]
            values[sel] = map_coordinates(grid, [(ty[sel] - b) * 512 - .5, (tx[sel] - a) * 512 - .5], order=1, mode='nearest')
        out[mask] = values
    return out.reshape(shape)


def geometry(path):
    shapes = []
    for part in path.split('M')[1:]:
        coords = np.fromstring(part.rstrip('Z').replace(',', ' '), sep=' ').reshape((-1, 2))
        if len(coords) > 3:
            shapes.append(sh.Polygon(coords).buffer(0))
    return sh.union_all(shapes)


land = sh.union_all([geometry(g) for g in atlas['borders'].values()])
sh.prepare(land)


def sheet_list(size, keep):
    found = []
    for i in range(math.floor(X0 / size), math.ceil((X0 + WIDTH) / size)):
        for j in range(math.floor(Y0 / size), math.ceil((Y0 + HEIGHT) / size)):
            square = sh.box(i * size, j * size, (i + 1) * size, (j + 1) * size)
            if not land.intersects(square):
                continue
            cx, cy = (i + .5) * size, (j + .5) * size
            if keep(cx, cy):
                found.append((i, j))
    return found


fine_sheets = sheet_list(FINE, lambda x, y: bool(fine_area(x, y)))
coarse_sheets = sheet_list(COARSE, lambda x, y: not all(
    bool(fine_area(x + dx, y + dy)) for dx in (-450, 450) for dy in (-450, 450)))
print('Fine sheets', len(fine_sheets), 'coarse sheets', len(coarse_sheets), flush=True)


def write_sheet(file, x0, y0, size, pixels):
    if file.exists():
        return
    row, col = np.mgrid[-1:pixels + 1, -1:pixels + 1]
    unit = size / pixels
    h = height(x0 + col * unit, y0 + row * unit)
    # One pixel of overlap for centered slope differences at sheet boundaries.
    encoded = np.minimum(255, np.rint(np.sqrt(np.maximum(0, h)) * ENCODE)).astype('uint8')
    with rasterio.open(file, 'w', driver='PNG', width=pixels + 2, height=pixels + 2, count=1, dtype='uint8') as out:
        out.write(encoded, 1)


wanted = ({f'{i}_{j}.png' for i, j in fine_sheets} | {f'c{i}_{j}.png' for i, j in coarse_sheets})
for old in tiles.glob('*.png'):
    if old.name not in wanted:
        old.unlink()
for i, j in fine_sheets:
    write_sheet(tiles / f'{i}_{j}.png', i * FINE, j * FINE, FINE, 800)
for i, j in coarse_sheets:
    write_sheet(tiles / f'c{i}_{j}.png', i * COARSE, j * COARSE, COARSE, 500)
print('Terrain complete', flush=True)


def town(r):
    return r['nameascii'] or r['name']


towns = []
anchor_xy = np.array([(p['x'], p['y']) for p in zones.values()])
for r in shapefile.Reader(str(base / 'ne_10m_populated_places_simple.zip')).iterRecords():
    if r['latitude'] < -57 or r['latitude'] > 80:
        continue
    x, y = project([[r['longitude'], r['latitude']]])[0]
    rank = int(r['scalerank'])
    if not fine_area(x, y) and rank > 7:
        continue
    if sh.contains_xy(land, x, y) and np.min(np.hypot(anchor_xy[:, 0] - x, anchor_xy[:, 1] - y)) > 12:
        towns.append([town(r), round(x), round(y), rank])
streams = []
for item in shapefile.Reader(str(base / 'ne_10m_rivers_europe.zip')).iterShapeRecords():
    pts = project(item.shape.points)
    if len(pts) < 2:
        continue
    line = sh.LineString(pts).simplify(.45)
    mid = line.interpolate(.5, normalized=True)
    streams.append([item.record['name'] or '', round(mid.x), round(mid.y),
                    'M' + ' '.join('%g,%g' % tuple(q) for q in np.round(line.coords, 1))])


def geodesic(coords):
    lon, lat = geographic(coords[:, 0], coords[:, 1])
    p1, p2 = np.radians(lat[:-1]), np.radians(lat[1:])
    dl = np.radians(lon[1:] - lon[:-1])
    h = np.sin((p2 - p1) / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(dl / 2) ** 2
    return float(np.sum(12742 * np.arcsin(np.sqrt(np.minimum(1, h)))))


# A* costs reflect distance, grade and exposure. These are model corridors, not historical survey data.
def corridor(p, q):
    x, y = p['x'], p['y']
    qx = q['x'] - WIDTH * round((q['x'] - x) / WIDTH)
    dx, dy = qx - x, q['y'] - y
    dist = math.hypot(dx, dy)
    step = max(2.5, dist / 90)
    u, v = round(dx / step), round(dy / step)
    top, left = min(0, v) - 12, min(0, u) - 12
    rows, cols = np.mgrid[top:max(0, v) + 13, left:max(0, u) + 13]
    gx, gy = x + cols * step, y + rows * step
    h = height(gx, gy)
    wrapped = (gx - X0) % WIDTH + X0
    mask = sh.contains_xy(land, wrapped, gy)
    field = gaussian_filter(h, 1.25)
    penalty = np.where(mask, 1 + np.maximum(h, 0) / 4200, 15)
    start = (-top, -left)
    end = (v - top, u - left)
    costs = {start: 0}
    prev = {}
    queue = [(0, 0, start)]
    while queue:
        _, cost, at = heappop(queue)
        if at == end:
            break
        if cost > costs[at]:
            continue
        for i, j in ((0, 1), (1, 0), (-1, 0), (0, -1), (-1, 1), (1, -1), (1, 1), (-1, -1)):
            a, b = at[0] + i, at[1] + j
            if a < 0 or b < 0 or a >= rows.shape[0] or b >= rows.shape[1]:
                continue
            price = cost + math.hypot(i, j) * penalty[a, b] + abs(field[at] - field[a, b]) / (65 * step)
            if costs.get((a, b), 1e12) <= price:
                continue
            costs[(a, b)] = price
            prev[(a, b)] = at
            heappush(queue, (price + math.hypot(end[0] - a, end[1] - b), price, (a, b)))
    path = [end]
    while path[-1] != start:
        path.append(prev[path[-1]])
    path.reverse()
    coords = np.array([(x + (b + left) * step, y + (a + top) * step) for a, b in path])
    coords[-1] = qx, q['y']
    route = sh.LineString(coords).simplify(step * .62)
    readings = np.array([max(0, field[k]) for k in path])
    # Sample equal distances along the actual polyline. Keep a compact elevation
    # profile for the staff map, independently of which raster sheets are loaded.
    samples = [route.interpolate(d, normalized=True) for d in np.linspace(0, 1, 49)]
    elevation = height(np.array([s.x for s in samples]), np.array([s.y for s in samples]))
    return [round(geodesic(np.asarray(route.coords))), round(np.max(readings)),
            round(np.sum(np.maximum(0, np.diff(readings)))),
            round(-np.sum(np.minimum(0, np.diff(readings)))),
            np.rint(np.array(route.coords)[1:-1]).astype(int).ravel().tolist(),
            np.maximum(0, np.rint(elevation)).astype(int).tolist()]


edges = {}
for name, p in zones.items():
    for key in p['links']:
        if name < key:
            edges[name + '|' + key] = corridor(p, zones[key])
heights = {k: max(0, round(float(height(np.array([p['x']]), np.array([p['y']]))[0]))) for k, p in zones.items()}


# Place conventional woodland and reed symbols within each sector. These are
# cartographic illustrations of its terrain class, not a historical tree survey.
def land_marks():
    rng = np.random.default_rng(19390901)
    sheets = {}
    for p in zones.values():
        region = geometry(p['path'])
        if region.is_empty:
            continue
        spacing = 7. if fine_area(p['x'], p['y']) else 13.
        x0, y0, x1, y1 = region.bounds
        y, x = np.mgrid[y0:y1:spacing, x0:x1:spacing]
        x += rng.uniform(-3, 3, x.shape)
        y += rng.uniform(-3, 3, y.shape)
        noise = gaussian_filter(rng.normal(size=x.shape), 2.2) * 6
        terrain = p['terrain']
        threshold = {'forest': -.45, 'marsh': -.15, 'plains': 1.25}.get(terrain, .66)
        selected = (noise + rng.normal(0, .4, x.shape) > threshold) & (np.hypot(x - p['x'], y - p['y']) > 7)
        selected &= sh.contains_xy(region, x, y)
        x, y = x[selected], y[selected]
        if not len(x):
            continue
        alt = height(x, y)
        for a, b, h in zip(x, y, alt):
            if h <= 0 or h > 1750:
                continue
            key = f'{math.floor(a / 500)}_{math.floor(b / 500)}'
            sheets.setdefault(key, []).extend([round(a), round(b), int(terrain == 'marsh')])
    return sheets


models = dict(edges=edges, heights=heights, streams=streams, towns=towns, marks=land_marks(),
              sheets=[f'{i}_{j}' for i, j in fine_sheets] + [f'c{i}_{j}' for i, j in coarse_sheets])
Path('src/assets/atlas-detail.json').write_text(json.dumps(models, separators=(',', ':'), ensure_ascii=False), encoding='utf8')
print('Operational links', len(edges), 'streams', len(streams), 'towns', len(towns))
