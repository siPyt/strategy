import { Atlas, Game, Layer, Point, Province } from '../../models/game.types';
import { MERIDIAN, WORLD, latitudeLines, project } from '../../models/world';
import { closedStraits, straits } from '../../services/sea.service';

// Country names: longitude, latitude, rotation in degrees and type size.
const places: Record<string, [number, number, number, number]> = {
  DE: [11.5, 50.6, -1, 26],
  PL: [23.1, 50.9, 0, 24],
  GB: [-1.5, 53.3, -5, 19],
  FR: [1.4, 47.0, -16, 25],
  SU: [40, 55.5, 0, 29],
  IT: [11.6, 43.0, 26, 22],
  ES: [-4.1, 39.6, -22, 26],
  PT: [-8.2, 38.6, -82, 14],
  NO: [10.3, 63.2, -44, 17],
  SE: [15.5, 58.7, -63, 21],
  FI: [24.6, 62.7, 10, 18],
  IE: [-7.9, 53.3, -32, 16],
  DK: [10.0, 56.1, -17, 14],
  NL: [5.3, 52.8, -28, 13],
  BE: [4.8, 50.5, -12, 13],
  CH: [8.4, 46.6, -12, 13],
  SK: [19.8, 49.1, -5, 13],
  HU: [20.1, 47.7, -2, 17],
  RO: [25.7, 46.2, 2, 21],
  YU: [18.3, 45.3, 19, 18],
  BG: [25.2, 43.5, 4, 16],
  TR: [35.5, 39.1, 9, 22],
  GR: [22.0, 40.3, 45, 15],
  EE: [25.9, 58.7, 0, 13],
  LV: [25.3, 56.6, 2, 15],
  LT: [23.4, 55.6, -2, 14],
  US: [-98, 39.5, 0, 26],
  CA: [-103, 56, 0, 26],
  MX: [-102, 24.5, 28, 20],
  CT: [-87.5, 14.3, -20, 12],
  CU: [-78.5, 21.6, 14, 12],
  VE: [-66, 7.5, 0, 14],
  CO: [-74, 2.5, 0, 15],
  PE: [-74.5, -9.5, 0, 16],
  BR: [-52, -10, 0, 26],
  AR: [-65, -36, 0, 20],
  CL: [-71, -27, -85, 13],
  JP: [138.5, 36.6, -38, 18],
  MC: [126, 46.5, 0, 18],
  CN: [104, 31, 0, 28],
  MN: [103, 46.5, 0, 20],
  TB: [88, 32, 0, 14],
  TH: [101, 15.5, 0, 13],
  AU: [134, -26, 0, 26],
  NZ: [173.5, -41.5, -52, 12],
  ZA: [24, -30.5, 0, 16],
  IQ: [43.5, 33, 0, 13],
  IR: [54, 32.5, 0, 18],
  SA: [45, 23.5, 0, 18],
  AF: [66, 33.5, 0, 14],
  LR: [-9.4, 6.5, 0, 10],
};
export const labels: Record<string, [number, number, number, number]> = Object.fromEntries(
  Object.entries(places).map(([id, [lon, lat, angle, size]]) => {
    const p = project(lon, lat);
    return [id, [p.x, p.y, angle, size]];
  }),
);
// Colonies and dependencies: name, longitude, latitude, rotation, size and a
// reference sector. The name is shown while its home power holds that sector.
const regions: [string, number, number, number, number, string][] = [
  ['British India', 79, 22, 0, 22, 'Delhi'],
  ['Egypt', 29.5, 26.5, 0, 14, 'Cairo'],
  ['Anglo-Egyptian Sudan', 30, 14, 0, 12, 'Khartoum'],
  ['Libya', 18, 27, 0, 18, 'Tripoli'],
  ['Italian East Africa', 41, 8, 0, 13, 'Addis-Ababa'],
  ['Algeria', 2.5, 29, 0, 18, 'Algiers'],
  ['Morocco', -6.5, 31.8, 0, 12, 'Casablanca'],
  ['French West Africa', -4, 17, 0, 18, 'Dakar'],
  ['French Equatorial Africa', 18, 8, 0, 13, 'Fort-Lamy'],
  ['Belgian Congo', 23, -3, 0, 16, 'Stanleyville'],
  ['Angola', 17.5, -12.5, 0, 13, 'Luanda'],
  ['Mozambique', 37, -15, -55, 12, 'Beira'],
  ['Kenya', 38, 1, 0, 11, 'Nairobi'],
  ['Rhodesia', 28.5, -16, 0, 11, 'Salisbury'],
  ['Nigeria', 8, 9.5, 0, 12, 'Lagos'],
  ['Madagascar', 46.8, -20, -70, 11, 'Tananarive'],
  ['Syria', 38.5, 35, 0, 10, 'Damascus'],
  ['Palestine', 35.2, 31, 0, 9, 'Jerusalem'],
  ['Burma', 96, 21, 0, 12, 'Mandalay'],
  ['Malaya', 102, 4, -60, 10, 'Kuala-Lumpur'],
  ['French Indochina', 105.5, 16, -55, 12, 'Hanoi'],
  ['Dutch East Indies', 113, -3.5, 0, 16, 'Batavia'],
  ['Philippines', 122.5, 12.5, -70, 11, 'Manila'],
  ['Korea', 127.5, 38.5, -60, 11, 'Seoul'],
  ['Formosa', 121, 23.8, -70, 9, 'Taipei'],
  ['Alaska', -152, 64, 0, 16, 'Anchorage'],
  ['Hawaii', -156.5, 19.6, 0, 10, 'Pearl-Harbor'],
  ['New Guinea', 144, -6, 0, 12, 'Lae'],
  ['Greenland', -42, 73, 0, 16, 'Greenland'],
  ['Siberia', 105, 63, 0, 26, 'Yakutsk'],
  ['Kazakhstan', 67, 48, 0, 16, 'Karaganda'],
];
// Seas and oceans: name, longitude, latitude, rotation and whether the label belongs to an ocean.
const waters: [string, number, number, number, boolean][] = [
  ['North Sea', 3.8, 54.9, -23, false],
  ['Baltic Sea', 19.5, 56.1, -16, false],
  ['English Channel', -1.9, 49.7, -27, false],
  ['Black Sea', 32.4, 43.6, 0, false],
  ['Bay of Biscay', -5.5, 45.0, -14, false],
  ['Mediterranean Sea', 8.3, 37.1, 0, false],
  ['Adriatic Sea', 15.0, 43.6, 40, false],
  ['Norwegian Sea', 2, 68, 0, false],
  ['Barents Sea', 40, 73, 0, false],
  ['Caspian Sea', 50.5, 42, 65, false],
  ['Red Sea', 38, 20, 58, false],
  ['Persian Gulf', 51.5, 27, -30, false],
  ['Arabian Sea', 64, 15, 0, false],
  ['Bay of Bengal', 88, 15, 0, false],
  ['South China Sea', 114, 13, 0, false],
  ['East China Sea', 126, 29, 0, false],
  ['Yellow Sea', 123, 35.5, 0, false],
  ['Sea of Japan', 135, 40, -35, false],
  ['Philippine Sea', 133, 18, 0, false],
  ['Java Sea', 111, -5, 0, false],
  ['Coral Sea', 155, -15, 0, false],
  ['Tasman Sea', 160, -38, 0, false],
  ['Caribbean Sea', -75, 15, 0, false],
  ['Gulf of Mexico', -90, 25, 0, false],
  ['Hudson Bay', -85, 60, 0, false],
  ['Atlantic Ocean', -40, 33, 0, true],
  ['South Atlantic', -15, -25, 0, true],
  ['Indian Ocean', 75, -15, 0, true],
  ['Pacific Ocean', 170, 30, 0, true],
  ['South Pacific', -125, -15, 0, true],
  ['Arctic Ocean', 60, 78, 0, true],
];
const seaLabels = waters.map(([name, lon, lat, angle, ocean]) => {
  const p = project(lon, lat);
  return [name, p.x, p.y, angle, ocean] as const;
});
const regionLabels = regions.map(([name, lon, lat, angle, size, sector]) => {
  const p = project(lon, lat);
  return [name, p.x, p.y, angle, size, sector] as const;
});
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
let shading: Promise<HTMLCanvasElement> | undefined;
function relief() {
  return (shading ??= processRelief());
}
async function processRelief() {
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

  base(
    ctx: CanvasRenderingContext2D,
    g: Game,
    scale: number,
    layer: Layer,
    mini = false,
    copies: number[] = [0],
  ) {
    const pen = (color: string, width: number) => {
      ctx.strokeStyle = color;
      ctx.lineWidth = width / scale;
    };
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.save();
    ctx.resetTransform();
    ctx.fillStyle = mini ? '#65818d' : '#8dabb4';
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
    // Each copy repeats the world one map width east or west of the seam.
    for (const offset of copies) {
      ctx.save();
      ctx.translate(offset, 0);
      this.land(ctx, g, scale, layer, mini, pen);
      ctx.restore();
    }
    if (!mini) {
      ctx.save();
      ctx.resetTransform();
      ctx.fillStyle = ctx.createPattern(this.grain, 'repeat')!;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();
    }
  }

  private land(
    ctx: CanvasRenderingContext2D,
    g: Game,
    scale: number,
    layer: Layer,
    mini: boolean,
    pen: (color: string, width: number) => void,
  ) {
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
        ctx.drawImage(this.relief, WORLD.left, WORLD.top, WORLD.width, WORLD.height);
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
    }
  }

  grid(ctx: CanvasRenderingContext2D, s: number) {
    ctx.strokeStyle = '#3d47462b';
    ctx.lineWidth = 0.72 / s;
    ctx.beginPath();
    for (let lon = -140; lon < 220; lon += 10) {
      const x = (WORLD.width * (lon - MERIDIAN)) / 360;
      ctx.moveTo(x, WORLD.top);
      ctx.lineTo(x, WORLD.bottom);
    }
    for (const y of latitudeLines) {
      ctx.moveTo(WORLD.left, y);
      ctx.lineTo(WORLD.left + WORLD.width, y);
    }
    ctx.stroke();
    // The equator and the seam, the 141st meridian west.
    ctx.strokeStyle = '#3d47464a';
    ctx.lineWidth = 1.1 / s;
    ctx.beginPath();
    ctx.moveTo(WORLD.left, 0);
    ctx.lineTo(WORLD.left + WORLD.width, 0);
    ctx.stroke();
  }
}
export const seamLongitude = MERIDIAN - 180;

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
  ): boolean {
    ctx.save();
    ctx.font = font;
    ctx.letterSpacing = spacing + 'px';
    const height = parseFloat(font.match(/[0-9.]+px/)![0]);
    const w = ctx.measureText(text).width;
    const rad = Math.abs((angle * Math.PI) / 180);
    const box = {
      ...p,
      w: w * Math.cos(rad) + height * Math.sin(rad) + 10,
      h: w * Math.sin(rad) + height * Math.cos(rad) + 7,
    };
    const placed = !taken.some((b) => overlaps(b, box));
    if (placed) {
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
    return placed;
  }
  // Straits and canals, colored by the power that commands them. A red ring
  // marks a passage closed to your convoys.
  if (zoom >= 0.45) {
    const closed = new Set(closedStraits(g, g.player).map((s) => s.name));
    for (const s of straits()) {
      const owner = g.countries[g.land[s.sector]?.owner];
      if (!owner) continue;
      const p = screen(s);
      const shut = closed.has(s.name);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = owner.color;
      ctx.strokeStyle = shut ? '#a3271a' : '#203238';
      ctx.lineWidth = shut ? 2.6 : 1.6;
      ctx.fillRect(-5, -5, 10, 10);
      ctx.strokeRect(-5, -5, 10, 10);
      ctx.restore();
      if (shut) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
        ctx.strokeStyle = '#a3271acc';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      taken.push({ ...p, w: 18, h: 18 });
      if (zoom >= 1.1)
        label(
          { x: p.x, y: p.y + 17 },
          s.name + (shut ? ' · closed' : ''),
          'italic 600 12px Georgia',
          shut ? '#8a1f12' : '#24414c',
          0,
          0.5,
          true,
        );
    }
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
    // The wider war.
    'Stalingrad',
    'Sevastopol',
    'Murmansk',
    'Vladivostok',
    'Baku',
    'Gibraltar',
    'Malta',
    'Alexandria',
    'Suez',
    'Cairo',
    'Tobruk',
    'Casablanca',
    'Bombay',
    'Calcutta',
    'Rangoon',
    'Singapore',
    'Batavia',
    'Hong-Kong',
    'Shanghai',
    'Manila',
    'Seoul',
    'Mukden',
    'Pearl-Harbor',
    'Midway',
    'Guadalcanal',
    'Rabaul',
    'Truk',
    'Darwin',
    'Sydney',
    'San-Francisco',
    'Los-Angeles',
    'New-York',
    'Chicago',
    'Halifax',
    'Cape-Town',
    'Rio',
    'Buenos-Aires',
    'Panama',
  ];
  const city = (p: Province) => {
    const capital = capitals.has(p.name);
    const pos = screen(p);
    if (!capital && zoom < 4 && !major.includes(p.name)) return;
    if (zoom < 1.65 && !capital) return;
    const dotBox = { ...pos, w: capital ? 18 : 13, h: capital ? 18 : 13 };
    if (taken.some((b) => overlaps(b, dotBox))) return;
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
    taken.push(dotBox);
    if (zoom > 1.5) {
      const text =
        p.name.replace('-FR', '').replace(/-/g, ' ') +
        (zoom > 7 && p.elevation ? ' · ' + p.elevation + ' m' : '');
      const font = capital ? 'bold 15px Georgia' : '13px Georgia';
      const dy = capital ? 16 : 13;
      if (!label({ x: pos.x, y: pos.y + dy }, text, font, '#302c26')) {
        label({ x: pos.x, y: pos.y - dy }, text, font, '#302c26');
      }
    }
  };
  for (const name of capitals) city(g.land[name]);
  for (const name of major) city(g.land[name]);
  if (zoom >= 4)
    for (const p of Object.values(g.land))
      if (!capitals.has(p.name) && !major.includes(p.name)) city(p);

  for (const c of Object.values(g.countries)) {
    if (c.defeated || !labels[c.id] || zoom >= 6) continue;
    const [x, y, angle, size] = labels[c.id];
    if ((zoom < 1.45 && size < 18) || (zoom > 4.4 && size >= 20)) continue;
    const pos = screen({ x, y });
    const text = c.name.toUpperCase();
    const sz = Math.round(size * Math.min(1.22, Math.max(0.69, zoom / 2.85)));
    for (const dy of [0, -18, 18, -34, 34]) {
      if (
        label(
          { x: pos.x, y: pos.y + dy },
          text,
          'bold ' + sz + 'px Georgia',
          '#2e2c24df',
          angle,
          sz * 0.12,
        )
      )
        break;
    }
  }
  for (const [title, x, y, angle, ocean] of seaLabels) {
    if (ocean ? zoom < 3 : zoom > 0.9 && zoom < 8)
      label(
        screen({ x, y }),
        ocean ? title.toUpperCase() : title,
        'italic ' +
          (ocean ? 17 + Math.min(6, zoom * 3) : Math.min(22, 13 + zoom * 1.6)) +
          'px Georgia',
        '#344f5bcd',
        angle,
        ocean ? 5 : 2.4,
        true,
      );
  }
  for (const [title, x, y, angle, size, sector] of regionLabels) {
    const p = g.land[sector];
    if (!p || p.owner !== p.core || zoom < 0.55 || zoom > 4.4) continue;
    if (zoom < 1.2 && size < 14) continue;
    const sz = Math.round(size * Math.min(1.1, Math.max(0.72, zoom / 2.85)));
    label(
      screen({ x, y }),
      title.toUpperCase(),
      'bold ' + sz + 'px Georgia',
      '#4a4234b8',
      angle,
      sz * 0.1,
    );
  }
}
