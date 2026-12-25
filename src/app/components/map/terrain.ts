import { Geography, Game, Layer, Point } from '../../models/game.types';
import { Box, overlaps } from './cartography';
import { centerline } from '../../services/geography.service';

interface Sheet {
  canvas: HTMLCanvasElement;
  heights: Uint8Array;
  peaks: [number, number, number][];
  size: number;
}
// Elevation is stored as sqrt(metres) * 2.7, which fits Everest in one byte.
const meters = Array.from({ length: 256 }, (_, i) => Math.round((i / 2.7) ** 2));
// Fine sheets of 500 map units cover Europe and the Mediterranean. Coarse
// sheets of 1,000 units, prefixed with c, cover the rest of the world.
const FINE = 500,
  COARSE = 1000;
const span = (key: string) => (key.startsWith('c') ? COARSE : FINE);
const origin = (key: string) => key.replace('c', '').split('_').map(Number);

// Shade from the northwest. Hypsometric bands use finer intervals below the foothills.
async function decode(key: string): Promise<Sheet> {
  const img = new Image();
  img.src = 'assets/topography/' + key + '.png';
  await img.decode();
  const size = img.width,
    last = size - 2;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(img, 0, 0);
  const raster = ctx.getImageData(0, 0, size, size),
    d = raster.data,
    h = new Uint8Array(size * size);
  for (let i = 0; i < h.length; i++) h[i] = d[i * 4];
  const peaks: [number, number, number][] = [];
  const contours = meters.map((k) =>
    Math.floor(k <= 400 ? k / 50 : k <= 1200 ? 8 + (k - 400) / 100 : 16 + (k - 1200) / 250),
  );
  for (let y = 1; y <= last; y++)
    for (let x = 1; x <= last; x++) {
      const i = y * size + x,
        j = i * 4,
        v = h[i],
        alt = meters[v];
      if (v === 0) {
        d[j + 3] = 0;
        continue;
      }
      const slope = meters[h[i + 1]] + meters[h[i + size]] - meters[h[i - 1]] - meters[h[i - size]];
      const line = contours[v] !== contours[h[i - 1]] || contours[v] !== contours[h[i - size]];
      const light = Math.min(1, Math.max(-1, slope / (65 + alt * 0.13)));
      const high = Math.min(1, alt / 1450);
      const blue = alt > 1750;
      d[j] = light > 0 ? 247 : line ? 100 : blue ? 72 : 47 + high * 45;
      d[j + 1] = light > 0 ? 244 : line ? 77 : blue ? 79 : 88 - high * 21;
      d[j + 2] = light > 0 ? 213 : line ? 40 : blue ? 94 : 49;
      d[j + 3] = Math.min(183, 20 + Math.abs(light) * 109 + (line ? 36 : 0) + (blue ? 16 : 0));
    }
  const cell = Math.round(last / 16);
  for (let y = 1; y < last - 5; y += cell)
    for (let x = 1; x < last - 5; x += cell) {
      let at = y * size + x,
        min = h[at];
      for (let b = y; b < Math.min(last, y + cell); b++)
        for (let a = x; a < Math.min(last, x + cell); a++) {
          const i = b * size + a;
          if (h[i] > h[at]) at = i;
          if (h[i] < min) min = h[i];
        }
      if (meters[h[at]] > meters[min] + 45)
        peaks.push([at % size, Math.floor(at / size), meters[h[at]]]);
    }
  ctx.putImageData(raster, 0, 0);
  return { canvas, heights: h, peaks, size };
}

export class Terrain {
  private cache = new Map<string, Sheet>();
  private pending = new Set<string>();
  private streams: [string, number, number, Path2D][] = [];
  private roads = new Map<string, Path2D>();
  private woods = new Path2D('M-7 2l2-5 2 5z M-4 1l3-7 3 7z M2 3l2-5 2 5z');
  private reeds = new Path2D('M-8 1h5m1 0h8m-10 3h12M-1 1l-3-4m4 4v-6m1 6l3-4');
  private available: Set<string>;
  constructor(
    private data: Geography,
    private refresh: () => void,
  ) {
    this.streams = data.streams.map(([n, x, y, p]) => [n, x, y, new Path2D(p)]);
    this.available = new Set(data.sheets);
  }
  // Prefer the fine sheet. Elsewhere use the coarse world sheet.
  private keyAt(p: Point) {
    const fine = Math.floor(p.x / FINE) + '_' + Math.floor(p.y / FINE);
    if (this.available.has(fine)) return fine;
    return 'c' + Math.floor(p.x / COARSE) + '_' + Math.floor(p.y / COARSE);
  }
  altitude(p: Point) {
    const key = this.keyAt(p),
      sheet = this.cache.get(key);
    if (!sheet) return undefined;
    const [a, b] = origin(key),
      unit = span(key),
      scale = (sheet.size - 2) / unit;
    const x = Math.floor((p.x - unit * a) * scale),
      y = Math.floor((p.y - unit * b) * scale);
    return meters[sheet.heights[(y + 1) * sheet.size + x + 1]];
  }
  private sheet(key: string) {
    if (this.cache.has(key)) return this.cache.get(key);
    if (!this.pending.has(key) && this.available.has(key)) {
      this.pending.add(key);
      decode(key)
        .then((v) => {
          if (this.cache.size >= 16) this.cache.delete(this.cache.keys().next().value!);
          this.cache.set(key, v);
          this.pending.delete(key);
          this.refresh();
        })
        .catch(() => {
          /* retain coarse relief on a failed tile */
        });
    }
    return undefined;
  }
  draw(ctx: CanvasRenderingContext2D, g: Game, s: number, layer: Layer, zoom: number) {
    const tx = ctx.getTransform().inverse();
    const min = tx.transformPoint({ x: 0, y: 0 }),
      max = tx.transformPoint({ x: ctx.canvas.width, y: ctx.canvas.height });
    const within = (x: number, y: number, pad: number) =>
      x > min.x - pad && x < max.x + pad && y > min.y - pad && y < max.y + pad;
    ctx.save();
    ctx.globalAlpha = layer === 'Terrain' ? 0.98 : 0.8;
    for (let i = Math.floor(min.x / COARSE); i <= Math.floor(max.x / COARSE); i++)
      for (let j = Math.floor(min.y / COARSE); j <= Math.floor(max.y / COARSE); j++) {
        const sheet = this.sheet('c' + i + '_' + j);
        if (sheet)
          ctx.drawImage(
            sheet.canvas,
            1,
            1,
            sheet.size - 2,
            sheet.size - 2,
            i * COARSE,
            j * COARSE,
            COARSE,
            COARSE,
          );
      }
    for (let i = Math.floor(min.x / 500); i <= Math.floor(max.x / 500); i++)
      for (let j = Math.floor(min.y / 500); j <= Math.floor(max.y / 500); j++) {
        const key = i + '_' + j;
        const sheet = this.sheet(key);
        if (sheet)
          ctx.drawImage(
            sheet.canvas,
            1,
            1,
            sheet.size - 2,
            sheet.size - 2,
            i * 500,
            j * 500,
            500,
            500,
          );
        const marks = this.data.marks?.[key];
        if (!marks || zoom < 7) continue;
        ctx.save();
        const size = Math.min(1.2, s * 0.32) / s;
        ctx.globalAlpha = (layer === 'Terrain' ? 0.82 : 0.55) * Math.min(1, (zoom - 7) / 8);
        ctx.lineWidth = 1.2;
        ctx.strokeStyle = '#315b61';
        for (let k = 0; k < marks.length; k += 3) {
          const x = marks[k],
            y = marks[k + 1];
          if (!within(x, y, 6)) continue;
          ctx.save();
          ctx.translate(x, y);
          ctx.scale(size, size);
          if (marks[k + 2]) ctx.stroke(this.reeds);
          else {
            ctx.fillStyle = '#41623435';
            ctx.beginPath();
            ctx.ellipse(0, 0, 13, 9, (x + y) % 6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2c482d';
            ctx.fill(this.woods);
            ctx.fillRect(-1.65, 0, 1.3, 3);
          }
          ctx.restore();
        }
        ctx.restore();
      }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = '#427e99b8';
    ctx.lineWidth = Math.min(2, zoom * 0.12) / s;
    for (const [, x, y, path] of this.streams) if (within(x, y, 230)) ctx.stroke(path);
    for (const key of Object.keys(this.data.edges)) {
      const [n, m] = key.split('|'),
        p = g.land[n],
        q = g.land[m];
      if (!within((p.x + q.x) / 2, (p.y + q.y) / 2, this.data.edges[key][0] * 0.6)) continue;
      if (!this.roads.has(key)) {
        const points = centerline(p, q),
          path = new Path2D();
        path.moveTo(p.x, p.y);
        for (let k = 1; k < points.length - 1; k++) {
          const a = points[k],
            b = points[k + 1];
          path.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
        }
        path.lineTo(q.x, q.y);
        this.roads.set(key, path);
      }
      const road = this.roads.get(key)!;
      const rail =
        p.terrain !== 'marsh' && q.terrain !== 'marsh' && p.damage <= 20 && q.damage <= 20;
      ctx.strokeStyle = rail ? '#64533cc9' : '#846239a1';
      ctx.lineWidth = (zoom >= 8 ? 3 : 2) / s;
      ctx.stroke(road);
      ctx.strokeStyle = '#f7dfb6';
      ctx.lineWidth = (zoom >= 8 ? 1.7 : 1) / s;
      if (rail) ctx.setLineDash([6 / s, 4 / s]);
      ctx.stroke(road);
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
  names(ctx: CanvasRenderingContext2D, screen: (p: Point) => Point, zoom: number, taken: Box[]) {
    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.lineWidth = 2.6;
    const w = ctx.canvas.clientWidth,
      h = ctx.canvas.clientHeight;
    const free = (p: Point, width: number) => {
      if (p.x < 0 || p.y < 0 || p.x > w || p.y > h) return false;
      const b = { x: p.x + width / 2, y: p.y, w: width + 10, h: 18 };
      if (taken.some((t) => overlaps(t, b))) return false;
      taken.push(b);
      return true;
    };
    function text(str: string, p: Point, color: string) {
      ctx.strokeStyle = '#f0e5c8bb';
      ctx.strokeText(str, p.x + 8, p.y);
      ctx.fillStyle = color;
      ctx.fillText(str, p.x + 8, p.y);
    }
    ctx.font = '13px Georgia';
    for (const [name, x, y, rank] of this.data.towns) {
      if (zoom < 6 && rank > 7) continue;
      const p = screen({ x, y });
      if (!free(p, ctx.measureText(name).width + 10)) continue;
      text(name, p, '#382a21');
      ctx.fillRect(p.x - 2, p.y - 2, 5, 5);
      if (zoom >= 10) {
        ctx.fillRect(p.x + 3, p.y - 5, 3, 3);
        ctx.fillRect(p.x - 6, p.y + 2, 3, 3);
      }
    }
    if (zoom >= 7) {
      ctx.font = 'italic 13px Georgia';
      for (const [name, x, y] of this.streams) {
        const p = screen({ x, y });
        if (name && free(p, name.length * 7)) text(name, p, '#295875');
      }
      ctx.font = '11px "IBM Plex Sans"';
      for (const [key, sheet] of this.cache) {
        const [i, j] = origin(key),
          unit = span(key),
          step = unit / (sheet.size - 2);
        for (const [u, v, meters] of sheet.peaks) {
          if (zoom < 12 && meters < 650) continue;
          if (zoom < 20 && meters < 350 && (u + v) % 3) continue;
          const p = screen({ x: i * unit + u * step, y: j * unit + v * step });
          if (!free(p, 62)) continue;
          text(meters + ' m', p, '#513d30');
          ctx.beginPath();
          ctx.moveTo(p.x - 3, p.y + 3);
          ctx.lineTo(p.x, p.y - 3);
          ctx.lineTo(p.x + 3, p.y + 3);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }
}
