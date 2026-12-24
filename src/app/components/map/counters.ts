import { Army, Game, Point, Province, clamp, km, Layer, wolf } from '../../models/game.types';
import { visible } from '../../services/recon.service';
import { congestion } from '../../services/logistics.service';
import { Box, overlaps } from './cartography';
import { position, centerline } from '../../services/geography.service';
import { organization } from '../../services/formations.service';
import type { Marker } from './subcommands';

export interface Token extends Box {
  army: Army;
  selected: boolean;
}
export function counters(g: Game, screen: (p: Point) => Point, zoom: number, selected?: Army) {
  const list: Token[] = [];
  for (const a of g.armies
    .filter((a) => visible(g, a))
    .sort((a, b) => Number(b === selected) - Number(a === selected))) {
    const p = g.land[a.at];
    const pos = screen(a.nation === g.player && a.order && !a.fighting ? position(g, a) : p),
      important = a === selected;
    const small = zoom < 1.95;
    const w = small ? 38 : zoom >= 4 ? 77 : important ? 65 : 51,
      h = small ? 23 : zoom >= 4 ? 58 : important ? 36 : 29;
    const item: Token = { ...pos, w, h, army: a, selected: important };
    // Separate crowded counters without relocating their province.
    for (let i = 0; i < 90; i++) {
      if (
        !list.some(
          (t) =>
            overlaps({ ...item, w: w + 5, h: h + 5 }, t) ||
            (t.selected && overlaps(item, { x: t.x, y: t.y + t.h / 2 + 17, w: 130, h: 26 })),
        )
      )
        break;
      const d = 12 + Math.floor(i / 9) * 11;
      item.x = pos.x + Math.cos(i * 2.4) * d;
      item.y = pos.y + Math.sin(i * 2.4) * d;
    }
    list.push(item);
  }
  return list;
}

function arrow(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  progress: number,
  selected: boolean,
) {
  const d = km(from, to);
  if (d < 27) return;
  const color = selected ? '#9c3222' : '#842f27e8';
  ctx.save();
  ctx.translate(from.x, from.y);
  ctx.rotate(Math.atan2(to.y - from.y, to.x - from.x));
  const length = d - 6,
    bend = Math.min(d * 0.13, 32);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(length * 0.5, -bend, length - 10, 0);
  ctx.lineWidth = selected ? 6 : 5;
  ctx.strokeStyle = '#ffedd479';
  ctx.stroke();
  ctx.lineWidth = selected ? 4 : 3;
  ctx.strokeStyle = color;
  ctx.setLineDash([8, 5]);
  ctx.stroke();
  ctx.setLineDash([]);
  if (progress > 0) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(
      length * 0.5 * progress,
      -bend * progress,
      (length - 10) * progress,
      -bend * 2 * progress * (1 - progress),
    );
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(length + 1, 1);
  ctx.lineTo(length - 14, -9);
  ctx.lineTo(length - 13, 5);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

export function vectors(
  ctx: CanvasRenderingContext2D,
  g: Game,
  tokens: Token[],
  layer: Layer,
  screen: (p: Point) => Point,
) {
  for (const t of tokens) {
    const a = t.army;
    if (a.nation !== g.player) continue;
    if (layer === 'Supply') {
      ctx.save();
      ctx.strokeStyle = a.supply >= 80 ? '#267049' : a.supply >= 40 ? '#ad6917' : '#a42819';
      ctx.lineWidth = t.selected ? 5 : 3;
      ctx.setLineDash([10, 4]);
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      for (const k of a.chain) {
        const p = screen(g.land[k]);
        ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
      ctx.restore();
    } else if (a.order) {
      let prev: Point = t;
      for (const [i, k] of a.order.path.entries()) {
        const end = tokens.find((b) => b.army.at === k) ?? screen(g.land[k]);
        const length = km(prev, end);
        if (length > 0) {
          const space = 'army' in end ? (end as Token).w * 0.4 : 0;
          arrow(
            ctx,
            prev,
            {
              x: end.x + ((prev.x - end.x) * space) / length,
              y: end.y + ((prev.y - end.y) * space) / length,
            },
            i ? 0 : a.order.progress,
            t.selected,
          );
        }
        prev = end;
      }
    }
  }
}

export function drawCounter(
  ctx: CanvasRenderingContext2D,
  t: Token,
  g: Game,
  layer: Layer,
  markers: Marker[] = [],
) {
  const { x, y, w, h, army: a, selected } = t;
  const fills: Record<string, string> = {
    DE: '#34414a',
    PL: '#ae4940',
    FR: '#385e8c',
    GB: '#8c613d',
    SU: '#964337',
    IT: '#51623c',
  };
  const base = fills[a.nation] ?? (g.countries[a.nation].side === 'Allies' ? '#3d6784' : '#776342');
  const friendly = a.nation === g.player;
  const branch = selected ? markers[0]?.parent : undefined;
  const command = branch && branch !== a.formation ? branch : a.formation;
  const strength =
    command === a.formation ? a.troops : markers.reduce((sum, m) => sum + m.troops, 0);
  const mini = w < 45,
    big = w > 70;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'square';
  if (a.pocket > 0) {
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.8, h * 0.94, 0, 0, Math.PI * 2);
    ctx.strokeStyle = '#261a15';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.setLineDash([9, 5]);
    ctx.lineDashOffset = -performance.now() / 65;
    ctx.strokeStyle = '#fc453b';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (selected) {
    ctx.shadowColor = '#ffe581';
    ctx.shadowBlur = 12;
    ctx.strokeStyle = '#fbd779';
    ctx.lineWidth = 3;
    ctx.strokeRect(-w / 2 - 3, -h / 2 - 3, w + 6, h + 6);
    ctx.shadowBlur = 0;
  }
  ctx.shadowColor = '#291e16ad';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#1b2326';
  ctx.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2);
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.fillStyle = base;
  ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = selected ? '#ffd878' : '#f3ebd6';
  ctx.strokeRect(-w / 2 + 1.5, -h / 2 + 1.5, w - 3, h - 3);
  const iconWidth = w * 0.42,
    iconHeight = iconWidth * 0.6;
  const left = -w / 2 + 5,
    mid = big ? -12 : mini ? -1 : -2;
  ctx.lineWidth = mini ? 1 : 1.7;
  ctx.beginPath();
  ctx.rect(left, mid - iconHeight / 2, iconWidth, iconHeight);
  if (command.arm === 'Armor') {
    ctx.moveTo(left + iconWidth * 0.9, mid);
    ctx.ellipse(left + iconWidth / 2, mid, iconWidth * 0.4, iconHeight * 0.35, 0, 0, Math.PI * 2);
  } else {
    ctx.moveTo(left, mid - iconHeight / 2);
    ctx.lineTo(left + iconWidth, mid + iconHeight / 2);
    ctx.moveTo(left, mid + iconHeight / 2);
    ctx.lineTo(left + iconWidth, mid - iconHeight / 2);
  }
  ctx.stroke();
  ctx.fillStyle = '#fff8e7';
  ctx.font = '700 ' + (mini ? 13 : big ? 21 : 18) + 'px "Barlow Condensed"';
  ctx.fillText(
    branch ? 'HQ' : String(Math.max(1, Math.ceil(a.troops / 13500))),
    w * 0.255,
    mid + 1,
  );
  if (!mini) {
    const bars = big
      ? [a.morale, a.supply, 100 - a.fatigue, 100 - a.hunger, a.equipment]
      : [layer === 'Supply' ? a.supply : a.morale];
    for (let i = 0; i < bars.length; i++) {
      const v = bars[i];
      ctx.fillStyle = '#192623aa';
      ctx.fillRect(left, big ? 2 + i * 4 : h / 2 - 7, w - 10, 2.5);
      ctx.fillStyle =
        v < 40
          ? '#ff6b54'
          : v < 70
            ? '#f3bf66'
            : ['#92d491', '#93cdec', '#edb06c', '#efda93', '#cfcfca'][i];
      ctx.fillRect(left, big ? 2 + i * 4 : h / 2 - 7, ((w - 10) * v) / 100, 2.5);
    }
  }
  if (selected || a.fighting || (big && friendly)) {
    ctx.font = '600 13px "IBM Plex Sans"';
    const title = a.fighting
      ? 'In combat'
      : big
        ? (branch ? command.name + ' · ' : a.training ? 'Green · ' : 'Regular · ') +
          Math.round(strength / 1000) +
          'k'
        : a.name;
    const size = ctx.measureText(title).width + 16;
    ctx.fillStyle = a.fighting ? '#882a1b' : '#17212bed';
    ctx.fillRect(-size / 2, h / 2 + 6, size, 22);
    ctx.fillStyle = selected ? '#f4cf83' : '#fff5df';
    ctx.fillText(title, 0, h / 2 + 16);
  }
  if (friendly && (a.dug || a.pocket || congestion(g, a))) {
    ctx.font = 'bold 14px Georgia';
    ctx.fillStyle = '#3e231c';
    ctx.fillText(a.pocket ? '!' : a.dug ? '▼' : '≋', 0, -h / 2 - 10);
  }
  ctx.restore();
}

export function annotations(
  ctx: CanvasRenderingContext2D,
  g: Game,
  screen: (p: Point) => Point,
  layer: Layer,
  z: number,
) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 12px "IBM Plex Sans"';
  const resources = {
    grain: 'Grain',
    steel: 'Fe',
    coal: 'Coal',
    oil: 'Oil',
    rare: 'Rare',
    uranium: 'U',
  };
  for (const p of Object.values(g.land)) {
    const { x, y } = screen(p);
    const icons: string[] = [];
    if (layer === 'Resources') icons.push(resources[p.resource]);
    else if (layer === 'Weather' && p.weather !== 'Clear') icons.push(p.weather);
    else if (layer === 'Supply' || z >= 3.5) {
      if (p.sites.port) icons.push('⚓');
      if (p.sites.depot) icons.push('▣');
      if (p.sites.fort) icons.push('♜');
      if (p.sites.airbase) icons.push('✈');
      if (p.sites.rocket) icons.push('V');
    }
    if (p.works && p.owner === g.player) icons.push(p.works.remaining + 'd');
    if (p.name === 'Rastenburg' && wolf(g)) icons.push('Wolf’s Lair');
    if (!icons.length) continue;
    const text = icons.join(' '),
      width = ctx.measureText(text).width + 10;
    ctx.fillStyle = layer === 'Weather' ? '#3b5063e8' : '#423821cf';
    ctx.fillRect(x - width / 2, y - 37, width, 19);
    ctx.fillStyle = '#fff5d7';
    ctx.fillText(text, x, y - 28);
  }
}
