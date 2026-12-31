import { Game, Point, Province, atWar, friendly } from '../../models/game.types';
import { nearX, unwrapLine } from '../../models/world';
import { centerline } from '../../services/geography.service';

// Draw the campaign's road geometry in a small, north-up view. Keep the
// labels in screen coordinates even when the route crosses the map seam.
export function reserveMap(g: Game, names: string[]) {
  const stops = names.map((name) => g.land[name]);
  const route = unwrapLine(stops.slice(1).flatMap((p, i) => centerline(stops[i], p)));
  const xs = route.map((p) => p.x),
    ys = route.map((p) => p.y);
  const left = Math.min(...xs),
    top = Math.min(...ys);
  const width = Math.max(...xs) - left,
    height = Math.max(...ys) - top;
  const scale = Math.min(424 / Math.max(1, width), 172 / Math.max(1, height));
  const x = left + width / 2,
    y = top + height / 2;
  const project = (p: Point) => ({
    x: 310 + (nearX(p.x, x) - x) * scale,
    y: 150 + (p.y - y) * scale,
  });
  const path = (points: Point[]) =>
    points
      .map((p, i) => {
        const { x, y } = project(p);
        return (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
      })
      .join(' ');
  const style = (p: Province) =>
    friendly(g, g.player, p.owner) ? 'friendly' : atWar(g, g.player, p.owner) ? 'enemy' : 'neutral';
  const sectors = [];
  const roads = [];
  for (const p of Object.values(g.land)) {
    const node = project(p);
    if (
      (Math.abs(node.x - 310) > 720 && !stops.includes(p)) ||
      (Math.abs(node.y - 150) > 540 && !stops.includes(p))
    )
      continue;
    sectors.push({ path: p.path, side: style(p), shift: nearX(p.x, x) - p.x });
    for (const key of p.links) if (key > p.name) roads.push(path(centerline(p, g.land[key])));
  }
  const pins = stops.map((p, i) => {
    const point = project(p);
    const label = i === 0 || i === stops.length - 1;
    const name = p.name.length > 19 ? p.name.slice(0, 18) + '…' : p.name;
    const w = Math.max(80, name.length * 10 + 22);
    const other = project(i === 0 ? stops.at(-1)! : stops[0]);
    return {
      ...point,
      label,
      name,
      w,
      tx: Math.max(w / 2 + 4, Math.min(616 - w / 2, point.x)),
      ty: point.y + (point.y > other.y || (point.y === other.y && i !== 0) ? 37 : -37),
    };
  });
  return {
    sectors,
    roads: roads.join(' '),
    pins,
    route: path(route),
    transform: 'translate(310 150) scale(' + scale + ') translate(' + -x + ' ' + -y + ')',
  };
}
