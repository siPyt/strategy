import { Atlas, Game, Layer, Point, Province } from '../../models/game.types';

export const labels: Record<string, [number, number, number, number]> = {
  DE: [-103, 48, 0, 26],
  PL: [704, -39, -8, 24],
  GB: [-949, -354, 6, 19],
  FR: [-870, 376, -7, 25],
  SU: [1420, -295, -6, 29],
  IT: [-118, 886, 27, 22],
  ES: [-1470, 1095, -9, 26],
  PT: [-1845, 1110, -65, 14],
  NO: [-136, -1360, -42, 17],
  SE: [144, -860, -65, 21],
  FI: [599, -1345, 1, 18],
  IE: [-1360, -450, -16, 16],
  DK: [-187, -570, -15, 14],
  NL: [-510, -231, -22, 13],
  BE: [-574, 25, -6, 13],
  CH: [-351, 477, -8, 13],
  SK: [495, 191, -10, 13],
  HU: [526, 341, -8, 17],
  RO: [971, 450, -8, 21],
  YU: [415, 614, 15, 18],
  BG: [985, 753, -6, 16],
  TR: [1940, 1022, -9, 22],
  GR: [770, 1140, 38, 15],
  EE: [741, -920, -10, 13],
  LV: [750, -686, -8, 15],
  LT: [651, -555, -10, 14],
  US: [-2690, -515, 0, 17],
};
const seaLabels: [string, number, number, number][] = [
  ['North Sea', -584, -471, -16],
  ['Baltic Sea', 402, -589, -21],
  ['English Channel', -1055, 32, -15],
  ['Black Sea', 1525, 541, -8],
  ['Bay of Biscay', -1435, 485, 0],
  ['Mediterranean Sea', -422, 1529, 0],
  ['Adriatic Sea', 163, 822, 38],
  ['Atlantic Ocean', -2100, 66, -85],
];
const terrainColor = {
  mountain: '#aa9075',
  ridge: '#bead8e',
  forest: '#97af85',
  marsh: '#98b4a4',
  plains: '#d3d1aa',
  hills: '#c8bd97',
};
const pigment = { Axis: '#b3b5a4', Allies: '#a6bccc', Neutral: '#d6c69e' };

function paper() {
  const tile = document.createElement('canvas');
  tile.width = tile.height = 350;
  const ctx = tile.getContext('2d')!;
  const grid = ctx.createImageData(350, 350);
  for (let i = 0; i < grid.data.length; i += 4) {
    const shade = Math.random() < 0.5 ? 255 : 0;
    grid.data[i] = grid.data[i + 1] = grid.data[i + 2] = shade;
    grid.data[i + 3] = Math.floor(Math.random() * 17);
  }
  ctx.putImageData(grid, 0, 0);
  return tile;
}

// Convert the local geographic shade grid into transparent shadows and lit ridgelines once.
async function relief() {
  const image = new Image();
  image.src = 'assets/relief.png';
  await image.decode();
  const grid = document.createElement('canvas');
  grid.width = image.width;
  grid.height = image.height;
  const ctx = grid.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0);
  for (let y = 0; y < grid.height; y += 200) {
    const strip = ctx.getImageData(0, y, grid.width, 200),
      d = strip.data;
    for (let i = 0; i < d.length; i += 4) {
      const value = d[i] - 206;
      d[i] = value > 0 ? 255 : 52;
      d[i + 1] = value > 0 ? 251 : 47;
      d[i + 2] = value > 0 ? 220 : 34;
      d[i + 3] = Math.min(156, Math.abs(value) * (value > 0 ? 4.9 : 2.7));
    }
    ctx.putImageData(strip, 0, y);
  }
  return grid;
}

export class Cartography {
  paths: Record<string, Path2D> = {};
  borders: Record<string, Path2D> = {};
  outer: Path2D;
  lakes: Path2D;
  rivers: Path2D;
  relief?: HTMLCanvasElement;
  grain = paper();
  constructor(atlas: Atlas, redraw: () => void) {
    for (const [name, p] of Object.entries(atlas.provinces)) this.paths[name] = new Path2D(p.path);
    for (const [id, border] of Object.entries(atlas.borders)) this.borders[id] = new Path2D(border);
    this.outer = new Path2D(atlas.outer);
    this.lakes = new Path2D(atlas.lakes);
    this.rivers = new Path2D(atlas.rivers);
    relief().then((canvas) => {
      this.relief = canvas;
      redraw();
    });
  }

  base(ctx: CanvasRenderingContext2D, g: Game, scale: number, layer: Layer, mini = false) {
    const pen = (color: string, width: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width / scale;
    };
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.fillStyle = mini ? '#65818d' : '#8dabb4';
    ctx.fillRect(-10000, -10000, 20000, 20000);
    if (!mini) {
      for (const [width, shade] of [
        [28, '#bad1cb48'],
        [16, '#bed3cd73'],
        [7, '#dde4d398'],
      ] as const) {
        pen(shade, width);
        for (const path of Object.values(this.borders)) ctx.stroke(path);
      }
      ctx.fillStyle = '#bdb49e';
      ctx.fill(this.outer, 'evenodd');
    }
    for (const [id, path] of Object.entries(this.borders)) {
      const c = g.countries[id];
      ctx.fillStyle = mini ? pigment[c.side] : c.color;
      ctx.fill(path, 'evenodd');
    }
    for (const [key, p] of Object.entries(g.land)) {
      const path = this.paths[key];
      if (layer === 'Terrain' || p.owner !== p.core) {
        ctx.fillStyle = layer === 'Terrain' ? terrainColor[p.terrain] : g.countries[p.owner].color;
        ctx.fill(path, 'evenodd');
      }
      if (!mini && (scale >= 0.52 || layer === 'Terrain')) {
        pen('#5448323d', 0.75);
        ctx.stroke(path);
      }
    }
    if (!mini) {
      if (this.relief) {
        ctx.globalAlpha = layer === 'Terrain' ? 1 : 0.76;
        ctx.drawImage(this.relief, -3100, -2530, 7150, 5000);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#90aeb5';
      ctx.fill(this.lakes, 'evenodd');
      pen('#4e849d96', Math.min(4, Math.max(0.85, 1.5 * scale)));
      ctx.stroke(this.rivers);
      pen('#4f717977', 0.65);
      ctx.stroke(this.lakes);
      for (const path of Object.values(this.borders)) {
        ctx.save();
        ctx.clip(path, 'evenodd');
        for (const [w, color] of [
          [21, '#69471e12'],
          [11, '#67421e1a'],
          [5, '#67391624'],
        ] as const) {
          pen(color, w);
          ctx.stroke(path);
        }
        ctx.restore();
      }
      this.grid(ctx, scale);
    }
    pen(mini ? '#343e40a8' : '#4b4336', mini ? 0.65 : 1.36);
    for (const path of Object.values(this.borders)) ctx.stroke(path);
    if (!mini) {
      for (const p of Object.values(g.land))
        if (p.owner !== p.core) {
          pen('#743d2a55', 0.9);
          ctx.stroke(this.paths[p.name]);
        }
      ctx.save();
      ctx.resetTransform();
      ctx.fillStyle = ctx.createPattern(this.grain, 'repeat')!;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();
    }
  }

  grid(ctx: CanvasRenderingContext2D, s: number) {
    ctx.strokeStyle = '#3d47462b';
    ctx.lineWidth = 0.72 / s;
    ctx.beginPath();
    for (let lon = -55; lon < 80; lon += 5) {
      const t = (((lon - 13) * Math.PI) / 180) * 0.78;
      ctx.moveTo(0, -5106);
      ctx.lineTo(11000 * Math.sin(t), 11000 * Math.cos(t) - 5106);
    }
    for (let lat = 20; lat <= 85; lat += 5) {
      const radius = (97 - lat) * 111;
      ctx.moveTo(radius, -5106);
      ctx.arc(0, -5106, radius, 0, Math.PI);
    }
    ctx.stroke();
  }
}

export interface Box extends Point {
  w: number;
  h: number;
}
export const overlaps = (a: Box, b: Box) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.y - b.y) < (a.h + b.h) / 2;

export function lettering(
  ctx: CanvasRenderingContext2D,
  g: Game,
  screen: (p: Point) => Point,
  zoom: number,
  taken: Box[],
) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  function label(
    p: Point,
    text: string,
    font: string,
    color: string,
    angle = 0,
    spacing = 0,
    sea = false,
  ) {
    ctx.save();
    ctx.font = font;
    ctx.letterSpacing = spacing + 'px';
    const height = parseFloat(font.match(/[0-9.]+px/)![0]);
    const w = ctx.measureText(text).width;
    const box = { ...p, w: w + 8, h: height + 5 };
    if (!taken.some((b) => overlaps(b, box))) {
      ctx.translate(p.x, p.y);
      ctx.rotate((angle * Math.PI) / 180);
      ctx.strokeStyle = sea ? '#d0e0db66' : '#f6edcf97';
      ctx.lineWidth = sea ? 1.5 : 2.6;
      ctx.strokeText(text, 0, 0);
      ctx.fillStyle = color;
      ctx.fillText(text, 0, 0);
      taken.push(box);
    }
    ctx.restore();
  }
  for (const c of Object.values(g.countries)) {
    if (c.defeated || !labels[c.id] || zoom >= 6) continue;
    const [x, y, angle, size] = labels[c.id];
    if ((zoom < 1.45 && size < 18) || (zoom > 4.4 && size >= 20)) continue;
    const pos = screen({ x, y });
    const text = c.name.toUpperCase();
    const sz = Math.round(size * Math.min(1.22, Math.max(0.69, zoom / 2.85)));
    label(pos, text, 'bold ' + sz + 'px Georgia', '#2e2c24df', angle, sz * 0.12);
  }
  for (const [title, x, y, angle] of seaLabels) {
    if (zoom > 1.25 && zoom < 8)
      label(
        screen({ x, y }),
        title,
        'italic ' + Math.min(22, 14 + zoom * 1.6) + 'px Georgia',
        '#344f5bcd',
        angle,
        2.4,
        true,
      );
  }
  const capitals = new Set(Object.values(g.countries).map((c) => c.capital));
  const major = [
    'Hamburg',
    'Munich',
    'Cologne',
    'Prague',
    'Vienna',
    'Milan',
    'Königsberg',
    'Kraków',
    'Dunkirk',
    'Lyon',
    'Leningrad',
    'Kiev',
    'Odessa',
    'Venice',
    'Istanbul',
    'Edinburgh',
    'Birmingham',
  ];
  const city = (p: Province) => {
    const capital = capitals.has(p.name);
    const pos = screen(p);
    if (!capital && zoom < 4 && !major.includes(p.name)) return;
    if (zoom < 1.65 && !capital) return;
    if (taken.some((b) => overlaps(b, { ...pos, w: 12, h: 12 }))) return;
    ctx.beginPath();
    if (capital) {
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 3.1 : 7;
        ctx.lineTo(
          pos.x + Math.sin((i * Math.PI) / 5) * r,
          pos.y - Math.cos((i * Math.PI) / 5) * r,
        );
      }
      ctx.closePath();
    } else ctx.arc(pos.x, pos.y, 2.8, 0, Math.PI * 2);
    ctx.strokeStyle = '#fff0cc';
    ctx.lineWidth = 2.1;
    ctx.stroke();
    ctx.fillStyle = '#372f24';
    ctx.fill();
    if (zoom > 1.5)
      label(
        { x: pos.x, y: pos.y + (capital ? 16 : 12) },
        p.name.replace('-FR', '').replace('-', ' ') +
          (zoom > 7 && p.elevation ? ' · ' + p.elevation + ' m' : ''),
        capital ? 'bold 15px Georgia' : '13px Georgia',
        '#302c26',
      );
  };
  for (const name of capitals) city(g.land[name]);
  for (const name of major) city(g.land[name]);
  if (zoom >= 4)
    for (const p of Object.values(g.land))
      if (!capitals.has(p.name) && !major.includes(p.name)) city(p);
}
