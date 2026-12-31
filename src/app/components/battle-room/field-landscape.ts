import { Terrain, height } from '../../models/game.types';

// Scene space is 1000 x 500. A local seed keeps each town recognizable on
// replay without consuming a single draw from the campaign random stream.
export type Ink = CanvasRenderingContext2D;
export function randomSource(name: string) {
  let state = 7;
  for (const ch of name) state = Math.imul(state, 31) + ch.charCodeAt(0);
  return () => ((state = Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
}
function path(c: Ink, points: number[]) {
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
}
export function shape(c: Ink, color: string, ...points: number[]) {
  path(c, points);
  c.fillStyle = color;
  c.fill();
}
export function stroke(c: Ink, color: string, w: number, ...points: number[]) {
  path(c, points);
  c.strokeStyle = color;
  c.lineWidth = w;
  c.stroke();
}
export function oval(c: Ink, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  c.fill();
}
export function glow(c: Ink, x: number, y: number, r: number, core: string, edge: string) {
  const light = c.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, core);
  light.addColorStop(0.46, edge);
  light.addColorStop(1, 'transparent');
  c.fillStyle = light;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function tree(c: Ink, x: number, y: number, size: number, r: () => number) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  shape(c, '#262a2280', -4, 0, 2, -3, 20, 5, 14, 7);
  stroke(c, '#443526', 2, 0, 0, 0, -18);
  const pine = r() < 0.57;
  const base = r() < 0.45 ? '#344836' : '#4b5130';
  for (let i = 0; i < 3; i++) {
    const w = 9 - i * 1.8;
    const h = -5 - i * 6;
    if (pine) {
      shape(c, base, 0, h - 18, w, h - 1, 0, h + 2, -w, h);
      shape(c, '#212c29c7', 0, h - 16, w, h - 1, 1, h + 2);
      shape(c, '#a9ae70b0', 0, h - 18, -w, h, -w * 0.43, h - 3);
    } else {
      const dx = (r() - 0.5) * 9;
      oval(c, base, dx, h - 6, w * 1.2, 9);
      oval(c, '#78814a', dx - 4, h - 10, w * 0.83, 7);
      oval(c, '#a4a466', dx - 6, h - 13, 4, 3);
    }
  }
  c.restore();
}
function cottage(c: Ink, x: number, y: number, k: number, church: boolean) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  shape(c, '#30302380', -20, 0, 20, -5, 50, 7, 10, 11);
  shape(c, '#785b48', -24, -5, 6, 1, 6, -14, -24, -19);
  shape(c, '#e3ce9c', 6, 1, 24, -5, 24, -20, 14, -29, 6, -14);
  shape(c, '#743e2c', -30, -20, 5, -12, 15, -28, -16, -35);
  shape(c, '#aa5c3b', -30, -20, -15, -36, 15, -29, 11, -26, -15, -32);
  stroke(c, '#422d25', 2, 5, -12, 15, -29, 26, -18);
  for (let i = -20; i <= 0; i += 8)
    stroke(c, '#312a24', 3, i, -13 + (i + 20) * 0.19, i, -8 + (i + 20) * 0.19);
  stroke(c, '#4a3827', 4, 15, -2, 15, -12);
  if (church) {
    shape(c, '#cebf9b', -22, -17, -11, -16, -11, -53, -22, -56);
    shape(c, '#826f5b', -11, -16, -3, -20, -3, -57, -11, -53);
    shape(c, '#383838', -25, -55, -13, -89, 0, -56, -11, -51);
    shape(c, '#716051', -25, -55, -13, -89, -11, -51);
    oval(c, '#463927', -16, -46, 2.8, 3);
    stroke(c, '#38332c', 1.3, -13, -83, -13, -97);
    stroke(c, '#38332c', 1.3, -17, -92, -9, -92);
  }
  c.restore();
}

export function paintLandscape(
  c: Ink,
  name: string,
  terrain: Terrain,
  river: boolean,
  attacking: boolean,
) {
  const r = randomSource(name);
  const ridge = height[terrain];
  c.save();
  if (!attacking) {
    c.translate(1000, 0);
    c.scale(-1, 1);
  }
  const sky = c.createLinearGradient(0, 0, 0, 176);
  sky.addColorStop(0, '#547387');
  sky.addColorStop(0.5, '#ddcdb3');
  sky.addColorStop(0.93, '#fddea1');
  c.fillStyle = sky;
  c.fillRect(0, 0, 1000, 190);
  for (let i = 0; i < 82; i++) {
    const x = r() * 1000,
      y = r() * 99;
    oval(c, '#ffe6c42c', x, y, 10 + r() * 84, 1 + r() * 8);
  }
  glow(c, 264, 67, 156, '#fff5b9', '#ffcf8275');
  oval(c, '#ffefc0', 264, 67, 22, 22);
  for (let layer = 0; layer < 4; layer++) {
    const contour = [-10, 210];
    const phase = r() * 8;
    let rough = 0;
    for (let x = -10; x <= 1010; x += 4) {
      rough = rough * 0.86 + (r() - 0.5) * 6;
      const wave =
        Math.sin(x / 67 + phase) * 0.44 + Math.cos(x / 107 + phase) * 0.4 + Math.sin(x / 28) * 0.11;
      const y =
        108 + layer * 15 + wave * (15 + ridge * (9 - layer)) - ridge * (4 - layer) * 3 + rough;
      contour.push(x, y);
    }
    shape(c, ['#ad9b84', '#8e8a74', '#797963', '#53604b'][layer], ...contour, 1010, 212);
  }
  const soil = c.createLinearGradient(0, 151, 0, 500);
  soil.addColorStop(0, '#aa9f63');
  soil.addColorStop(0.36, '#9d8a55');
  soil.addColorStop(1, '#635039');
  c.fillStyle = soil;
  c.fillRect(0, 157, 1000, 343);
  const colors = ['#a4a35a', '#7a824e', '#bd9956', '#8c744b', '#b8ab66', '#6c7845'];
  // Irregular field boundaries shrink toward the horizon.
  for (let row = 0; row < 6; row++) {
    const top = 156 + row * row * 10;
    for (let x = -130; x < 1060;) {
      const w = 48 + row * 19 + r() * 134;
      const y = top + Math.sin(x * 0.02 + row) * 6,
        h = 14 + 19 * row;
      const dx = (x - 500) * 0.12;
      shape(
        c,
        colors[Math.floor(r() * colors.length)],
        x,
        y,
        x + w,
        y - 5,
        x + w + dx,
        y + h,
        x + dx,
        y + h + 4,
      );
      for (let j = 0; j < w; j += 4 + row) stroke(c, '#f6d9912e', 1, x + j, y, x + dx + j, y + h);
      stroke(c, '#2e382854', 1 + row * 0.6, x, y, x + w, y - 5);
      x += w;
    }
  }
  for (let i = 0; i < 16000; i++) {
    const x = r() * 1000,
      y = 157 + r() * 343;
    c.fillStyle = i % 2 ? '#f4d48145' : '#302a2440';
    c.fillRect(x, y, 1 + (r() * (y - 130)) / 34, 0.4 + r() * 1.6);
  }
  const shore = (y: number) => 465 + Math.sin((y - 177) * 0.039) * 32 + (y - 177) * 0.34;
  if (river || terrain === 'marsh') {
    for (let y = 157; y < 500; y += 1) {
      const w = 8 + (y - 157) * 0.15,
        x = shore(y);
      c.fillStyle = '#58563a';
      c.fillRect(x - w - 6, y, w * 2 + 12, 3);
      c.fillStyle = '#628783';
      c.fillRect(x - w, y, w * 2, 3);
      c.fillStyle = '#f4dfaa88';
      c.fillRect(x - w + r() * w, y, r() * w, 1);
    }
  }
  for (let i = 0; i < 420; i++) tree(c, r() * 1000, 158 + r() * 12, 0.24 + r() * 0.42, r);
  const road = [
    -10, 393, 160, 345, 315, 288, 478, 272, 568, 253, 659, 217, 729, 197, 942, 176, 1010, 174,
  ];
  c.lineJoin = 'round';
  for (const [w, color] of [
    [23, '#645638'],
    [18, '#bd9e6d'],
    [11, '#cdb584'],
    [7, '#a38a5b'],
    [5, '#ddc18a'],
  ] as const)
    stroke(c, color, w, ...road);
  if (river || terrain === 'marsh') {
    const x = shore(272);
    for (const offset of [-8, 8])
      stroke(c, '#3c372a', 4, x - 52, 272 + offset, x + 47, 263 + offset);
    for (let i = 0; i < 23; i++)
      stroke(c, '#685638', 1.5, x - 52 + i * 4, 264 - i * 0.4, x - 50 + i * 4, 280 - i * 0.4);
  }
  for (let cluster = 0; cluster < 24; cluster++) {
    const x = r() * 1000,
      y = 171 + r() * 61;
    for (let j = 0; j < (terrain === 'forest' ? 27 : 10); j++)
      tree(c, x + r() * 68, y + r() * 9, 0.48 + r() * 0.75, r);
  }
  for (let i = 0; i < 22; i++)
    cottage(c, 594 + r() * 238, 177 + r() * 28, 0.48 + r() * 0.49, false);
  cottage(c, 720, 199, 1.05, true);
  for (let i = 0; i < 7; i++) cottage(c, 587 + r() * 238, 204 + r() * 20, 0.62 + r() * 0.54, false);
  for (let i = 0; i < 32; i++) tree(c, 550 + r() * 355, 219 + r() * 10, 0.45 + r() * 0.78, r);
  const mist = c.createLinearGradient(0, 60, 0, 294);
  mist.addColorStop(0, '#f3dba300');
  mist.addColorStop(0.44, '#f5d6a853');
  mist.addColorStop(1, '#dfc99700');
  c.fillStyle = mist;
  c.fillRect(0, 0, 1000, 300);
  for (let j = 0; j < 4; j++) {
    const x = [54, 332, 645, 895][j];
    for (let i = 0; i < 16; i++) tree(c, x + r() * 90, 236 + r() * 25, 0.54 + r() * 1.1, r);
  }
  for (let i = 0; i < 98; i++) {
    const x = r() * 1000,
      y = 245 + r() * 224;
    if (river && Math.abs(x - shore(y)) < 60) continue;
    const size = 3 + (r() * (y - 185)) / 12;
    oval(c, '#463b2d65', x, y + 2, size + 3, size * 0.33);
    oval(c, '#4b3c2d', x, y, size, size * 0.25);
    oval(c, '#b69b6c', x, y + size * 0.15, size * 0.75, size * 0.1);
  }
  for (let x = 0; x < 1000; x += 12) {
    const y = 429 + Math.cos(x * 0.023) * 20;
    for (let i = 0; i < 8; i++)
      stroke(c, i % 2 ? '#3c3f28' : '#837a42', 2, x + i, y, x + i + r() * 9, y - r() * 17);
  }
  for (const edge of [0, 990])
    for (let i = 0; i < 12; i++)
      tree(c, edge + r() * 100 - 50, 300 + r() * 132, 1.6 + r() * 2.5, r);
  // Paper grain is applied once, never on the animation path.
  const pixels = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const light = (r() - 0.5) * 24;
    for (let j = 0; j < 3; j++) pixels.data[i + j] += light;
  }
  c.putImageData(pixels, 0, 0);
  c.restore();
}
