import { Point, span } from '../../models/game.types';
import { miles } from '../../services/geography.service';
import { Box, overlaps } from './cartography';
import { Station, Theater, milestones, pointAt } from './theater';

type Project = (p: Point) => Point;
export interface Block extends Box {
  site: Station;
  origin: Point;
  cols: number;
  pitch: number;
}
const ink = '#132331',
  gold = '#f9d387',
  paper = '#fff6db';

function path(ctx: CanvasRenderingContext2D, points: Point[], color: string, width: number) {
  ctx.beginPath();
  for (const p of points) ctx.lineTo(p.x, p.y);
  ctx.lineJoin = 'round';
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}
function pin(ctx: CanvasRenderingContext2D, p: Point, r = 5) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fillStyle = gold;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = ink;
  ctx.stroke();
}
function tag(
  ctx: CanvasRenderingContext2D,
  p: Point,
  label: string,
  important: boolean,
  width: number,
) {
  ctx.font = important ? '600 14px "IBM Plex Sans"' : '600 12px "IBM Plex Sans"';
  const w = ctx.measureText(label).width + 16;
  const x = Math.min(width - w / 2 - 4, Math.max(w / 2 + 4, p.x));
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, p.y - 11, w, 22, 3);
  ctx.fill();
  ctx.fillStyle = important ? gold : paper;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, p.y);
}

// A leader line preserves the map position when neighboring blocks would overlap.
function layout(view: Theater, screen: Project, w: number, h: number) {
  const blocks: Block[] = [];
  const compact = w < 700 || h < 500,
    pitch = compact ? 2.5 : 4;
  const top = compact ? 69 : 80,
    bottom = h - (compact ? 154 : 122);
  for (const site of [...view.sites].sort((a, b) => b.troops - a.troops)) {
    const origin = screen(site);
    if (origin.x < 0 || origin.y < 0 || origin.x > w || origin.y > h) continue;
    const count = Math.ceil(site.troops / 1000);
    const cols = Math.min(30, Math.max(compact ? 21 : 22, Math.ceil(Math.sqrt(count * 1.6))));
    const bw = cols * pitch + 14,
      bh = Math.ceil(count / cols) * pitch + (compact ? 24 : 39);
    let best: Block | undefined,
      penalty = Infinity;
    for (let i = 0; i < 155; i++) {
      const d = (compact ? 35 : 58) + Math.floor(i / 14) * 9,
        angle = i * 2.4;
      const x = Math.max(6 + bw / 2, Math.min(w - bw / 2 - 8, origin.x + d * Math.cos(angle)));
      const y = Math.max(top + bh / 2, Math.min(bottom - bh / 2, origin.y + d * Math.sin(angle)));
      const box = { x, y, w: bw, h: bh, origin, site, cols, pitch };
      const conflicts = blocks.filter((b) => overlaps({ ...box, w: bw + 6, h: bh + 6 }, b)).length;
      const hidden = view.sites.filter((s) => overlaps(box, { ...screen(s), w: 12, h: 12 })).length;
      const cost =
        conflicts * 2000 +
        hidden * 300 +
        span(origin, box) +
        (x + bw / 2 > w - 65 && y - bh / 2 < 225 ? 600 : 0);
      if (cost < penalty) {
        best = box;
        penalty = cost;
      }
      if (cost < d + 2) break;
    }
    if (best) blocks.push(best);
  }
  return blocks;
}
function drawBlock(ctx: CanvasRenderingContext2D, block: Block) {
  const { site, cols, pitch, x, y, w, h } = block;
  const top = y - h / 2,
    compact = pitch < 3;
  ctx.fillStyle = ink;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, top, w, h, 4);
  ctx.fill();
  ctx.lineWidth = 1;
  ctx.strokeStyle = paper;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = paper;
  if (!compact) {
    ctx.font = '500 12px "Barlow Condensed"';
    ctx.fillText(site.units.length === 1 ? site.units[0].name : site.name, x, top + 10, w - 8);
  }
  ctx.font = compact ? '600 13px "Barlow Condensed"' : '600 16px "Barlow Condensed"';
  ctx.fillText(site.troops.toLocaleString('en-US'), x, top + (compact ? 10 : 24), w - 6);
  const offset = top + (compact ? 18 : 34);
  ctx.fillStyle = gold;
  for (let i = 0; i < site.troops / 1000; i++) {
    ctx.globalAlpha = Math.max(0.3, Math.min(1, site.troops / 1000 - i));
    ctx.fillRect(
      x - w / 2 + 7 + (i % cols) * pitch,
      offset + Math.floor(i / cols) * pitch,
      pitch - 1,
      pitch - 1,
    );
  }
  ctx.globalAlpha = 1;
}

export function drawTheater(
  ctx: CanvasRenderingContext2D,
  view: Theater,
  screen: Project,
  w: number,
  h: number,
) {
  ctx.save();
  const r = view.result,
    forces = view.mode === 'Army span';
  const blocks = forces ? layout(view, screen, w, h) : [];
  if (r && r.distance) {
    const line = r.line.map(screen);
    const a = line[0],
      b = line.at(-1)!;
    path(ctx, line, paper, 6);
    path(ctx, line, ink, 4);
    ctx.setLineDash([8, 5]);
    path(ctx, line, gold, 2);
    ctx.setLineDash([]);
    if (!forces) {
      const length = span(a, b);
      const step =
        [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2000, 5000].find(
          (v) => (v * length) / miles(r.distance) > 100,
        ) ?? 5000;
      for (const marker of milestones(r, step)) {
        const p = screen(marker);
        if (span(p, a) < 50 || span(p, b) < 50 || p.x < 0 || p.x > w) continue;
        pin(ctx, p, 4);
        tag(ctx, { x: p.x, y: p.y + 21 }, marker.miles.toLocaleString('en-US') + ' mi', false, w);
      }
      for (const [point, name] of [
        [a, r.from],
        [b, r.to],
      ] as const) {
        if (point.x < 0 || point.x > w) continue;
        pin(ctx, point, 7);
        tag(ctx, { x: point.x, y: point.y - 24 }, name, true, w);
      }
      if (r.sectors && view.day) {
        for (const [progress, label, y] of [
          [view.truck, 'Truck', -78],
          [view.foot, 'Foot', -50],
        ] as const) {
          const p = screen(pointAt(r, progress));
          if (p.x < 0 || p.x > w || progress >= r.distance) continue;
          const end = { x: p.x, y: p.y + y };
          path(ctx, [p, end], paper, 3);
          path(ctx, [p, end], ink, 1.5);
          pin(ctx, p, 5);
          tag(ctx, end, label, true, w);
        }
      }
    }
  } else if (view.start) pin(ctx, screen(view.start), 7);
  for (const b of blocks) {
    path(ctx, [b.origin, b], paper, 3);
    path(ctx, [b.origin, b], ink, 1.6);
    pin(ctx, b.origin);
  }
  for (const b of blocks) drawBlock(ctx, b);
  ctx.restore();
  return blocks;
}
