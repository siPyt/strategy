"""Split the campaign polygons into oriented runs facing each neighbor or open coast."""
import json
import re
from pathlib import Path

import numpy as np
import shapely as sh

assets = Path('src/assets')
sectors = json.loads((assets / 'theater.json').read_text(encoding='utf8'))['provinces']


def rings(path):
    for ring in re.findall(r'M([^Z]+)Z', path):
        coords = np.fromstring(ring.replace(',', ' '), sep=' ').reshape(-1, 2)
        yield sh.LineString(coords)


outlines = {k: list(rings(p['path'])) for k, p in sectors.items()}
lines = {k: sh.MultiLineString(v) for k, v in outlines.items()}


def runs(key, shape):
    # International outlines were simplified independently. Sample the long
    # Voronoi edges too, since several shorter borders can meet a single edge.
    xy = sh.get_coordinates(sh.segmentize(shape, 2))
    mid = sh.points((xy[1:] + xy[:-1]) / 2)
    links = sectors[key]['links']
    names = np.full(len(mid), '', dtype=object)
    best = np.full(len(mid), 1.35)
    for other in links:
        distances = sh.distance(mid, lines[other])
        closer = distances < best
        names[closer] = other
        best[closer] = distances[closer]
    cuts = np.flatnonzero(names != np.roll(names, 1))
    if len(cuts):
        start = cuts[0]
        xy = np.concatenate([xy[start:-1], xy[:start+1]])
        names = np.roll(names, -start)
        cuts -= start
    else:
        cuts = [0]
    for a, b in zip(cuts, [*cuts[1:], len(names)]):
        line = sh.LineString(xy[a:b+1])
        if line.length < .1:
            continue
        # A point contact or a strait crossing is not a deployable border.
        neighbor = names[a] if line.length >= 3 else ''
        detail = .14 if neighbor else .8
        points = sh.get_coordinates(sh.simplify(line, detail)).round(1)
        yield [neighbor, points.ravel().tolist()]


result = {k: [edge for shape in shapes for edge in runs(k, shape)]
          for k, shapes in outlines.items()}
(assets / 'frontiers.json').write_text(
    json.dumps(result, ensure_ascii=False, separators=(',', ':')), encoding='utf8')
