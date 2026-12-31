import { BattleLine, BattleSample, Terrain } from '../../models/game.types';
import { Ink, glow, oval, paintLandscape, shape, stroke } from './field-landscape';

function tank(c: Ink, paint: string, kick: number) {
  oval(c, '#191b19aa', -5, 2, 63, 10);
  shape(c, '#202422', -49, -19, 41, -19, 47, -12, 31, 1, -39, 1, -55, -10);
  stroke(c, '#a39671', 2, -54, -12, -41, 0, 31, 0, 47, -13);
  for (let i = 0; i < 7; i++) {
    const x = -38 + i * 11;
    oval(c, '#756d55', x, -8, 5, 6);
    oval(c, '#343830', x, -8, 3.5, 4);
    oval(c, '#ada182', x - 1, -9, 1, 1);
  }
  shape(c, paint, -58, -16, -48, -27, 29, -30, 52, -16, 41, -11, -45, -11);
  shape(c, '#1b2223', -47, -16, -38, -23, 29, -24, 43, -16);
  stroke(c, '#a79b75', 2, -52, -23, -43, -28, 29, -30, 47, -19);
  stroke(c, '#3c4034', 4, -37, -21, -33, -43);
  stroke(c, '#21201f', 1, -38, -24, -43, -68);
  for (let x = -32; x < 24; x += 16) stroke(c, '#62634c', 2, x, -20, x, -13);
  c.translate(-kick * 6, 0);
  shape(c, paint, -25, -29, -22, -41, -12, -46, 19, -44, 30, -32, 17, -26, -13, -25);
  shape(c, '#87876a', -22, -41, -11, -46, 19, -44, 16, -41);
  stroke(c, '#252e2c', 6, 14, -35, 71, -40);
  stroke(c, '#aaa17d', 1.6, 23, -39, 72, -43);
  stroke(c, '#1c2323', 8, 66, -40, 75, -41);
  stroke(c, '#33372d', 5, -10, -46, 5, -46);
  stroke(c, '#9e9e7b', 1.6, -11, -49, 5, -49);
  stroke(c, '#d4cfac', 2, 0, -38, 6, -35, 0, -32);
}
function gun(c: Ink, paint: string, kick: number) {
  oval(c, '#25211ba0', -10, 0, 54, 6);
  stroke(c, '#35372d', 6, -53, 1, 0, -14, 24, -1);
  stroke(c, '#161e1b', 8, -18, -11, 62 - kick * 8, -39);
  stroke(c, '#888364', 2, -16, -15, 61 - kick * 8, -43);
  shape(c, paint, 5, -6, -1, -35, 12, -38, 21, -12);
  stroke(c, '#bbb58a', 2, -1, -35, 12, -38, 21, -12);
  oval(c, '#282a24', -4, -14, 15, 16);
  oval(c, '#807959', -4, -14, 11, 12);
  for (let i = 0; i < 8; i++)
    stroke(c, '#2c312b', 2, -4, -14, -4 + 11 * Math.cos(i * 0.785), -14 + 11 * Math.sin(i * 0.785));
  oval(c, '#525642', -4, -14, 4, 4);
}
function infantry(c: Ink, x: number, y: number, size: number, shade: string, crouch: boolean) {
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  oval(c, '#201f1d91', -3, 1, 15, 3);
  const h = crouch ? 14 : 21;
  stroke(c, '#282b24', 5, -9, 0, -7, -6, -1, -h + 8, 5, -h + 9, 7, 0);
  c.translate(0, -h);
  shape(c, shade, -9, 9, -4, -6, 3, -7, 5, 7);
  stroke(c, '#a09168', 2, -6, -4, 3, 4);
  stroke(c, '#322821', 2, 2, 1, 23, -3);
  stroke(c, '#716e50', 4, -2, -3, 4, 3, 11, -1);
  oval(c, '#b99165', 3, -7, 4, 5);
  oval(c, '#282e24', 2, -11, 6, 4);
  stroke(c, '#9e9c73', 1, -3, -12, 1, -14, 5, -13);
  stroke(c, '#252821', 2, -4, -9, 10, -9);
  c.restore();
}
function battery(
  c: Ink,
  left: boolean,
  force: BattleLine | undefined,
  at: number,
  kick: number,
  fronts: number,
) {
  c.save();
  if (!left) {
    c.translate(1000, 0);
    c.scale(-1, 1);
  }
  const paint = left ? '#414e43' : '#625638';
  for (let i = 0; i < 3; i++) {
    const x = (i === 0 ? 199 : i === 1 ? 93 : 267) + (at * (i + 1)) / 4;
    const y = [253, 298, 364][i],
      scale = [0.56, 0.9, 1.26][i];
    if (i === 0 && fronts < 2 && (force?.committed ?? 0) < 80000) continue;
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    if (force?.armor) tank(c, paint, i === 2 ? kick : 0);
    else gun(c, paint, i === 2 ? kick : 0);
    c.restore();
    for (let j = 0; j < 4; j++) {
      infantry(
        c,
        x + (j * 21 - 103) * scale,
        y + 8 + (j % 2) * 14 * scale,
        scale * (1.03 + (j % 2) * 0.12),
        paint,
        j % 3 !== 1,
      );
    }
  }
  // Identification pennants and sandbags.
  stroke(c, '#332822', 2, 70, 362, 70, 293);
  shape(c, left ? '#477f76' : '#a74c3c', 69, 295, 42, 299, 69, 309);
  for (let i = 0; i < 22; i++) {
    const x = 49 + (i % 12) * 13 + (i >= 12 ? 6 : 0),
      y = 380 + Math.sin((i % 12) * 0.45) * 6 - (i >= 12 ? 7 : 0);
    oval(c, '#393123', x, y, 8, 5);
    oval(c, '#968356', x, y - 2, 7, 4);
  }
  for (let i = 0; i < 6; i++)
    infantry(c, 188 + i * 39, 392 + Math.sin(i + 1) * 9, 1.44, paint, i % 3 !== 1);
  c.restore();
}

function plume(c: Ink, x: number, y: number, size: number, t: number, offset: number) {
  for (let j = 0; j < 18; j++) {
    const p = (t * 0.14 + offset + j / 18) % 1;
    const k = size * (0.13 + p * 0.9);
    const dx = x + (Math.sin(p * 9 + j) * 0.21 + p * p * 1.65) * size;
    const dy = y - size * 3.5 * p;
    c.globalAlpha = (1 - p) * 0.39;
    oval(c, j % 2 ? '#393632' : '#4b443b', dx, dy, k, k * 0.9);
    oval(c, '#856f59', dx - k * 0.48, dy - k * 0.38, k * 0.6, k * 0.54);
  }
  c.globalAlpha = 1;
  const flicker = 1 + 0.14 * Math.cos(t * 12 + offset * 6);
  glow(c, x, y, 28 * flicker, '#ffc455e0', '#e05c1e60');
  for (let j = 0; j < 6; j++) {
    const p = (t * 1.4 + j * 0.16) % 1;
    oval(
      c,
      j % 2 ? '#f58933bb' : '#ffe988bb',
      x + Math.sin(t + j) * 6,
      y - p * 12,
      4 * (1 - p),
      9 * (1 - p),
    );
  }
}

// A shell follows a ballistic arc. The flash, impact, scattered earth and
// dissipating dust are all driven by the same local time.
function shell(c: Ink, x: number, y: number, tx: number, ty: number, arc: number, phase: number) {
  const flight = 0.47;
  const point = (u: number) => [x + (tx - x) * u, y + (ty - y) * u - arc * 4 * u * (1 - u)];
  if (phase < 0.15) glow(c, x, y, 57 * (1 - phase / 0.15), '#fffdda', '#ff8e24da');
  if (phase < flight) {
    const end = point(phase / flight),
      start = point(Math.max(0, (phase - 0.11) / flight));
    stroke(c, '#e9561b8a', 5, ...start, ...end);
    stroke(c, '#fff2a9', 1.8, ...start, ...end);
    glow(c, end[0], end[1], 9, '#fffddc', '#ffb32ce0');
    return;
  }
  const age = phase - flight;
  if (age > 1.95) return;
  if (age < 0.35) {
    const f = 1 - age / 0.35;
    glow(c, tx, ty, 103 * f, '#fff3bb', '#f17e1cb8');
    oval(c, '#fff0a8', tx, ty, 16 * f, 12 * f);
  }
  for (let j = 0; j < 15; j++) {
    const speed = 36 + ((j * 47) % 105);
    const px = tx + Math.sin(j * 4) * age * speed * 0.64;
    const py = ty - speed * age + 119 * age * age;
    if (py <= ty) stroke(c, j % 2 ? '#633d25' : '#ffd472', 2, px, py, px - 1, py + 3);
  }
  for (let i = 0; i < 7; i++) {
    c.globalAlpha = (1 - age / 1.95) * 0.56;
    const r = 4 + age * (12 + i);
    oval(
      c,
      i % 2 ? '#483d32' : '#9e8261',
      tx + Math.sin(i * 3.7) * r + age * 15,
      ty - age * (19 + i * 4),
      r,
      r * 1.14,
    );
  }
  c.globalAlpha = 1;
}

export class FieldIllustration {
  private readonly ground = document.createElement('canvas');
  private readonly ctx: Ink;
  private readonly vignette: CanvasGradient;
  constructor(
    canvas: HTMLCanvasElement,
    place: string,
    terrain: Terrain,
    river: boolean,
    private attacking: boolean,
  ) {
    this.ground.width = canvas.width;
    this.ground.height = canvas.height;
    const background = this.ground.getContext('2d')!;
    this.ctx = canvas.getContext('2d')!;
    for (const ctx of [background, this.ctx]) {
      ctx.scale(canvas.width / 1000, canvas.height / 500);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
    }
    paintLandscape(background, place, terrain, river, attacking);
    this.vignette = this.ctx.createRadialGradient(500, 250, 190, 500, 250, 585);
    this.vignette.addColorStop(0, 'transparent');
    this.vignette.addColorStop(1, '#121c27a6');
  }
  paint(frame: BattleSample, ended: boolean, t: number) {
    const c = this.ctx;
    c.drawImage(this.ground, 0, 0, 1000, 500);
    const left = this.attacking ? frame.attack : frame.defense,
      right = this.attacking ? frame.defense : frame.attack;
    const l = t % 3.1,
      r = (t + 1.42) % 3.3;
    const sign = this.attacking ? 1 : -1;
    const pressure = sign * (frame.share - 50) * 0.88;
    battery(
      c,
      true,
      left,
      pressure,
      ended ? 0 : Math.max(0, 1 - l * 3),
      this.attacking ? frame.fronts : 1,
    );
    battery(
      c,
      false,
      right,
      -pressure,
      ended ? 0 : Math.max(0, 1 - r * 3),
      this.attacking ? 1 : frame.fronts,
    );
    const clock = (frame.hour + 6) % 24;
    const night = Math.max(0, Math.min(1, (Math.abs(clock - 12) - 4) / 3));
    if (night) {
      c.fillStyle = 'rgba(14,32,58,' + night * 0.7 + ')';
      c.fillRect(0, 0, 1000, 500);
      glow(c, this.attacking ? 260 : 740, 100, 330, '#f96c2166', '#e5824118');
    }
    if (frame.weather === 'Fog' || frame.weather === 'Blizzard' || frame.weather === 'Storm') {
      c.fillStyle = frame.weather === 'Storm' ? '#2834456e' : '#e7ece464';
      c.fillRect(0, 0, 1000, 500);
    }
    plume(c, this.attacking ? 645 : 355, 205, 43, t, 0.5);
    plume(c, this.attacking ? 371 : 629, 272, 27, t, 0.1);
    if (!ended) {
      shell(c, 353 + pressure * 0.75, 315, 685, 316, 26, l);
      shell(c, 647 + pressure * 0.75, 315, 195, 332, 33, r);
      if (left?.barrage) shell(c, 0, 167, 766, 273, 115, (t + 0.21) % 2.32);
      if (right?.barrage) shell(c, 1000, 167, 290, 279, 107, (t + 0.81) % 2.48);
      for (let i = 0; i < 7; i++) {
        const u = (t * 1.14 + i * 0.347) % 1;
        if (u > 0.18) continue;
        const x = 367 + u * 1410;
        const y = 378 - 12 * Math.sin(i * 2 + u);
        stroke(c, '#ffd983', 1.8, i % 2 ? x : 1000 - x, y, i % 2 ? x + 18 : 982 - x, y - 1);
      }
    }
    if (frame.weather === 'Storm' || frame.weather === 'Blizzard') {
      const snow = frame.weather === 'Blizzard';
      for (let i = 0; i < 270; i++) {
        const x = (((i * 97 - t * 99) % 1000) + 1000) % 1000,
          y = (i * 241 + t * (snow ? 85 : 342)) % 500;
        stroke(c, '#f1f5ff75', snow ? 2 : 1, x, y, x - 3, y + (snow ? 2 : 13));
      }
    }
    c.fillStyle = this.vignette;
    c.fillRect(0, 0, 1000, 500);
  }
}
