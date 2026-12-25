import { Army, Boundary, Game, Point, atWar, friendly, span } from '../../models/game.types';
import { frontage } from '../../services/battle.service';
import { supplyRisks } from '../../services/encirclement.service';
import { trailHours } from '../../services/front.service';
import { centerline } from '../../services/geography.service';
import { observation, visible } from '../../services/recon.service';

export interface Face {
  neighbor: string;
  points: number[];
  length: number;
  contact: boolean;
  thin: boolean;
}
export interface FrontMap {
  faces: Map<string, Face[]>;
  pockets: Set<string>[];
  risks: string[];
}

function length(points: number[]) {
  let d = 0;
  for (let i = 2; i < points.length; i += 2)
    d += Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]);
  return d;
}

// A supply failure is determined by the campaign's convoy-aware trace. Follow
// accessible land only to find the outline, never to decide isolation.
export function isolatedAreas(g: Game, units: Army[]) {
  const areas: Set<string>[] = [];
  for (const a of units) {
    if (a.supply || areas.some((area) => area.has(a.at))) continue;
    const area = new Set([a.at]);
    for (const k of area)
      for (const next of g.land[k].links) {
        if (friendly(g, a.nation, g.land[next].owner)) area.add(next);
      }
    areas.push(area);
  }
  return areas;
}

export function perimeter(g: Game, area: Set<string>) {
  return [...area].flatMap((k) => (g.land[k].boundaries ?? []).filter(([n]) => !area.has(n)));
}

export function readFront(g: Game, selected?: Army): FrontMap {
  const units = g.armies.filter((a) => visible(g, a));
  const pockets = isolatedAreas(g, units);
  const isolated = new Set(pockets.flatMap((area) => [...area]));
  const faces = new Map<string, Face[]>();
  const contacts = new Set<string>();
  for (const battle of g.ops.battles)
    if (battle.result === 'Engaged') {
      for (const f of battle.forces)
        if (f.present && f.attacking) {
          contacts.add(f.approach + '|' + battle.place);
          contacts.add(battle.place + '|' + f.approach);
        }
    }
  for (const p of Object.values(g.land)) {
    const edges = p.boundaries?.filter(([n]) => n && atWar(g, p.owner, g.land[n].owner));
    if (!edges?.length) continue;
    const defending = units.filter(
      (a) =>
        a.at === p.name &&
        friendly(g, p.owner, a.nation) &&
        (a.nation !== g.player || !a.order || a.fighting || a.order.schedule?.waiting),
    );
    const strength = defending.reduce((sum, a) => sum + a.troops, 0);
    const known = p.owner === g.player || !!observation(g, p);
    const approaches = new Set(edges.map(([n]) => n)).size;
    const thin = known && strength < frontage(p, approaches) * 0.65;
    faces.set(
      p.name,
      edges
        .map(([neighbor, points]) => ({
          neighbor,
          points,
          length: length(points),
          thin,
          contact: contacts.has(p.name + '|' + neighbor),
        }))
        .sort(
          (l, r) =>
            Number(r.contact) - Number(l.contact) ||
            Number(isolated.has(r.neighbor)) - Number(isolated.has(l.neighbor)) ||
            r.length - l.length,
        ),
    );
  }
  const risks =
    selected?.supply && selected.nation === g.player
      ? supplyRisks(g, [selected])
          .filter((r) => r.frontier)
          .map((r) => r.key)
      : [];
  return { faces, pockets, risks };
}

// Sample a short stretch instead of following every bend in a jagged boundary.
export function along(face: Face, fraction: number): Point {
  let left = face.length * Math.max(0, Math.min(1, fraction));
  const p = face.points;
  for (let i = 2; i < p.length; i += 2) {
    const dx = p[i] - p[i - 2],
      dy = p[i + 1] - p[i - 1],
      d = Math.hypot(dx, dy);
    if (d && left <= d) return { x: p[i - 2] + (dx * left) / d, y: p[i - 1] + (dy * left) / d };
    left -= d;
  }
  return { x: p[p.length - 2], y: p[p.length - 1] };
}

export function alignment(face: Face, screen: (p: Point) => Point, fraction = 0.5) {
  const at = screen(along(face, fraction));
  const step = Math.min(0.19, 14 / face.length);
  const a = screen(along(face, fraction - step)),
    b = screen(along(face, fraction + step));
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  // Exterior rings run clockwise in the geographic source (downward screen y).
  const normal = { x: Math.sin(angle), y: -Math.cos(angle) };
  const tilt = angle - Math.round(angle / (Math.PI / 2)) * (Math.PI / 2);
  return {
    at,
    normal,
    tilt: Math.max(-0.54, Math.min(0.54, tilt)),
    width: span(a, b) / (2 * step),
  };
}

function stroke(ctx: CanvasRenderingContext2D, color: string, width: number, dash: number[] = []) {
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.setLineDash(dash);
  ctx.stroke();
}

function outline(ctx: CanvasRenderingContext2D, edges: Boundary[]) {
  ctx.beginPath();
  for (const [, p] of edges) {
    ctx.moveTo(p[0], p[1]);
    for (let i = 2; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1]);
  }
}

export function drawFront(
  ctx: CanvasRenderingContext2D,
  g: Game,
  front: FrontMap,
  s: number,
  animate: boolean,
  recon = false,
) {
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  const u = 1 / s;
  for (const [key, faces] of front.faces) {
    for (const f of faces) {
      // Draw the player's edge once. An unobserved opponent cannot signal a weak point.
      const own = g.land[key].owner === g.player,
        other = g.land[f.neighbor].owner === g.player;
      if (own || other ? own === recon : key > f.neighbor) continue;
      outline(ctx, [[f.neighbor, f.points]]);
      stroke(ctx, '#fff0cbeb', 5 * u);
      stroke(
        ctx,
        recon && other && f.thin ? '#aa351d' : '#333a3c',
        2.8 * u,
        f.thin ? [6 * u, 5 * u] : [],
      );
      if (f.contact) {
        ctx.lineCap = 'butt';
        ctx.lineDashOffset = animate ? (-performance.now() / 90) * u : 0;
        stroke(ctx, '#ac3321', 7 * u, [3 * u, 6 * u]);
        ctx.lineCap = 'round';
        ctx.lineDashOffset = 0;
      }
    }
  }
  for (const area of front.pockets) {
    outline(ctx, perimeter(g, area));
    stroke(ctx, '#55201a', 7 * u);
    stroke(ctx, '#ffdf9c', 4.5 * u);
    ctx.lineDashOffset = animate ? (-performance.now() / 80) * u : 0;
    stroke(ctx, '#c32f1a', 4.5 * u, [10 * u, 5 * u]);
    ctx.lineDashOffset = 0;
  }
  ctx.restore();
}

export function drawHistory(ctx: CanvasRenderingContext2D, g: Game, screen: (p: Point) => Point) {
  for (const leg of g.ops.advances ?? []) {
    const start = screen(g.land[leg.from]),
      end = screen(g.land[leg.to]);
    const d = span(start, end);
    if (d < 28) continue;
    ctx.save();
    ctx.globalAlpha = 0.76 * Math.max(0, 1 - (g.hour - leg.hour) / trailHours);
    ctx.translate(start.x, start.y);
    ctx.rotate(Math.atan2(end.y - start.y, end.x - start.x));
    const w = Math.min(11, d * 0.092),
      bend = Math.min(45, d * 0.19);
    const angle = Math.atan2(-bend, d / 2);
    const x = d - 1.8 * w * Math.cos(angle),
      y = -1.8 * w * Math.sin(angle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(
      d / 2,
      bend - w * 0.75,
      x + w * 0.6 * Math.sin(angle),
      y - w * 0.6 * Math.cos(angle),
    );
    ctx.lineTo(x + w * 1.35 * Math.sin(angle), y - w * 1.35 * Math.cos(angle));
    ctx.lineTo(d, 0);
    ctx.lineTo(x - w * 1.35 * Math.sin(angle), y + w * 1.35 * Math.cos(angle));
    ctx.lineTo(x - w * 0.6 * Math.sin(angle), y + w * 0.6 * Math.cos(angle));
    ctx.quadraticCurveTo(d / 2, bend + w * 0.75, 0, 0);
    ctx.closePath();
    ctx.lineJoin = 'round';
    stroke(ctx, '#ffefce', 3);
    ctx.fillStyle = '#843a2e';
    ctx.fill();
    ctx.restore();
  }
}

export function drawLastRoad(
  ctx: CanvasRenderingContext2D,
  g: Game,
  a: Army,
  front: FrontMap,
  screen: (p: Point) => Point,
) {
  const last = a.chain.findIndex((key) => front.risks.includes(key));
  if (last < 1) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 1; i <= last; i++) {
    const from = g.land[a.chain[i - 1]],
      to = g.land[a.chain[i]];
    if (!from.links.includes(to.name)) continue;
    const [start, ...points] = centerline(from, to).map(screen);
    ctx.moveTo(start.x, start.y);
    for (const p of points) ctx.lineTo(p.x, p.y);
  }
  stroke(ctx, '#52311a', 7);
  stroke(ctx, '#ffcd64', 4);
  stroke(ctx, '#884314', 1.5, [6, 5]);
  ctx.restore();
}
