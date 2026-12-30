import {
  Army,
  Battle,
  Fleet,
  Game,
  Point,
  allied,
  atWar,
  span,
  Layer,
  wolf,
} from '../../models/game.types';
import { attackShare } from '../../services/battle.service';
import { visible } from '../../services/recon.service';
import { shipSpecs, visibleFleet } from '../../services/navy.service';
import { seaLine } from '../../services/sea.service';
import { congestion, rationTime, recoveryHours } from '../../services/logistics.service';
import { Box, overlaps } from './cartography';
import {
  position,
  centerline,
  legLine,
  remainingLeg,
  remainingLine,
} from '../../services/geography.service';
import type { Marker } from './subcommands';
import { alignment, FrontMap } from './front-lines';
import type { ObjectiveSector } from '../../services/operations.service';
import type { DrillTarget } from '../../services/drill.service';

export interface Token extends Box {
  army: Army;
  selected: boolean;
  angle: number;
  anchor?: ReturnType<typeof alignment>;
  members?: Army[];
  risk?: string;
}

// Consolidate only consecutive, stationary positions under the same commander.
// Separate battles and isolated formations must remain individually selectable.
export function commands(g: Game, selected?: Army, strategic = false) {
  const left = new Set(
    g.armies
      .filter((a) => visible(g, a))
      .sort((a, b) => Number(b === selected) - Number(a === selected)),
  );
  const groups: Army[][] = [];
  for (const a of left) {
    const group = [a];
    left.delete(a);
    if (strategic && a.nation === g.player && a.supply && !a.fighting && !a.order && !a.rout) {
      for (const unit of group)
        for (const b of left) {
          if (
            !b.supply ||
            b.rout ||
            b.fighting ||
            b.order ||
            (a.attachment?.parent ?? a.id) !== (b.attachment?.parent ?? b.id)
          )
            continue;
          if (b.at !== unit.at && !g.land[unit.at].links.includes(b.at)) continue;
          group.push(b);
          left.delete(b);
        }
    }
    groups.push(group);
  }
  return groups;
}

export function hit(t: Token, p: Point) {
  const dx = p.x - t.x,
    dy = p.y - t.y,
    c = Math.cos(t.angle),
    s = Math.sin(t.angle);
  return Math.abs(dx * c + dy * s) <= t.w / 2 + 4 && Math.abs(dy * c - dx * s) <= t.h / 2 + 4;
}

export function counters(
  g: Game,
  screen: (p: Point) => Point,
  zoom: number,
  selected?: Army,
  front?: FrontMap,
  planning = false,
) {
  const list: Token[] = [];
  const groups = commands(g, selected, zoom < 1.95 && !planning);
  const placed = new Map<string, number>();
  for (const group of groups) {
    const a = group[0];
    const p = g.land[a.at];
    const pos = screen(a.nation === g.player && a.order ? position(g, a) : p),
      important = a === selected;
    const small = zoom < 1.95;
    const compact = zoom >= 4 && !important && (!!a.post || !!a.attachment);
    const w =
        group.length > 1 ? 64 : small ? 38 : compact ? 54 : zoom >= 4 ? 77 : important ? 65 : 51,
      h = small ? 23 : compact ? 32 : zoom >= 4 ? 58 : important ? 36 : 29;
    const item: Token = {
      ...pos,
      w,
      h,
      army: a,
      selected: important,
      angle: 0,
      risk: important && !planning ? front?.risks[0] : undefined,
    };
    if (group.length > 1) {
      item.members = group;
      item.x = group.reduce((n, b) => n + screen(g.land[b.at]).x, 0) / group.length;
      item.y = group.reduce((n, b) => n + screen(g.land[b.at]).y, 0) / group.length;
    }
    const faces = front?.faces.get(a.at);
    if (
      !small &&
      !a.rout &&
      faces?.length &&
      (a.fighting || a.nation !== g.player || !a.order) &&
      !planning
    ) {
      const index = placed.get(a.at) ?? 0;
      placed.set(a.at, index + 1);
      const face = faces[0].contact ? faces[0] : faces[index % faces.length];
      const anchor = alignment(face, screen);
      const { normal, at, tilt } = anchor;
      const offset = (Math.abs(normal.x) * w) / 2 + (Math.abs(normal.y) * h) / 2 + 7;
      const x = at.x + normal.x * offset,
        y = at.y + normal.y * offset;
      const edge = span({ x, y }, pos);
      // At very high zoom, keep the detailed command tree near its geographic focus.
      if (edge < 155 || (!important && zoom < 8)) {
        item.anchor = anchor;
        item.angle = tilt;
        item.x = x;
        item.y = y;
      }
    }
    const origin = { x: item.x, y: item.y };
    // Separate crowded counters without relocating their province.
    for (let i = 0; i < 90; i++) {
      if (
        !list.some(
          (t) =>
            overlaps({ ...item, w: w + 8, h: h + (item.angle || t.angle ? 24 : 7) }, t) ||
            (t.selected && overlaps(item, { x: t.x, y: t.y + t.h / 2 + 18, w: 142, h: 31 })),
        )
      )
        break;
      if (item.anchor) {
        const { normal: n } = item.anchor;
        const rank = (i + 1) % 7;
        const lateral = [0, 1, -1, 2, -2, 3, -3][rank] * Math.min(40, Math.max(25, w * 0.51));
        const depth = Math.floor((i + 1) / 7) * (h + 12);
        if (Math.abs(lateral) > item.anchor.width / 2 + 55) continue;
        item.x = origin.x + n.x * depth + n.y * lateral;
        item.y = origin.y + n.y * depth - n.x * lateral;
      } else {
        const d = 14 + Math.floor(i / 8) * 16;
        item.x = origin.x + Math.cos(i * 2.4) * d;
        item.y = origin.y + Math.sin(i * 2.4) * d;
      }
    }
    list.push(item);
  }
  return list;
}

export function drawLeg(
  ctx: CanvasRenderingContext2D,
  line: Point[],
  color: string,
  width: number,
  heading: boolean,
) {
  if (line.length < 2) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(line[0].x, line[0].y);
  for (const p of line.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.lineWidth = width + 3;
  ctx.strokeStyle = '#fff3dada';
  ctx.stroke();
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.setLineDash([10, 4]);
  ctx.stroke();
  if (heading) {
    const distances = line.slice(1).map((p, i) => span(line[i], p));
    let left = distances.reduce((s, d) => s + d, 0) * 0.52;
    for (const [i, d] of distances.entries()) {
      if (d > 0 && left <= d) {
        const a = line[i],
          b = line[i + 1];
        ctx.translate(a.x + ((b.x - a.x) * left) / d, a.y + ((b.y - a.y) * left) / d);
        ctx.rotate(Math.atan2(b.y - a.y, b.x - a.x));
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(-8, 9);
        ctx.lineTo(-5, 0);
        ctx.lineTo(-8, -9);
        ctx.closePath();
        ctx.setLineDash([]);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = '#fff4d6';
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.fill();
        break;
      }
      left -= d;
    }
  }
  ctx.restore();
}

// Replay the withdrawal on the map without issuing orders or moving the
// simulation clock. Keep the actual landing point if counters are stacked.
export function drawRetreat(
  ctx: CanvasRenderingContext2D,
  g: Game,
  token: Token,
  screen: (p: Point) => Point,
  progress: number,
) {
  const path = token.army.rout!.path;
  const line: Point[] = [];
  for (let i = 1; i < path.length; i++) {
    const points = centerline(g.land[path[i - 1]], g.land[path[i]]).map(screen);
    if (i === path.length - 1) points[points.length - 1] = { x: token.x, y: token.y };
    line.push(...points);
    drawLeg(ctx, points, '#ad5216', token.selected ? 4 : 3, true);
  }
  if (progress < 1) Object.assign(token, remainingLine(line, progress)[0]);
}

export function vectors(
  ctx: CanvasRenderingContext2D,
  g: Game,
  tokens: Token[],
  layer: Layer,
  screen: (p: Point) => Point,
  preview: string[],
) {
  const planning = preview.length > 0;
  for (const t of tokens) {
    const a = t.army;
    if (a.nation !== g.player || (planning && !t.selected)) continue;
    const supplying = layer === 'Supply' && !planning;
    const field = a.order?.after ?? a.field;
    if (
      t.selected &&
      !supplying &&
      !planning &&
      field &&
      (field.kind === 'advance' || field.kind === 'withdraw')
    ) {
      const continuation = legLine(g, a.nation, g.land[field.site], g.land[field.to]).map(screen);
      drawLeg(ctx, continuation, field.kind === 'withdraw' ? '#194f75' : '#965510', 3, true);
    }
    const path = planning
      ? preview
      : supplying
        ? a.chain.slice(1)
        : a.fighting && a.order?.path.length
          ? [a.order.path[0]]
          : a.order?.path;
    if (!path?.length) continue;
    const color = supplying
      ? a.supply >= 80
        ? '#267049'
        : a.supply >= 40
          ? '#ad6917'
          : '#a42819'
      : a.fighting
        ? '#d13b28'
        : planning
          ? '#8b3317'
          : a.order?.schedule?.waiting
            ? '#355a70'
            : t.selected
              ? '#9c3222'
              : '#842f27e8';
    let source = g.land[a.at];
    for (const [i, key] of path.entries()) {
      const target = g.land[key];
      const line =
        i === 0 && !planning && !supplying
          ? remainingLeg(g, a)
          : legLine(g, a.nation, source, target);
      const points = line.map(screen);
      if (i === 0) {
        if (supplying || planning) points.unshift(t);
        else points[0] = t;
      }
      drawLeg(ctx, points, color, planning ? 5 : t.selected ? 4 : 3, !supplying);
      if (planning && i < path.length - 1) {
        const p = screen(target);
        ctx.save();
        ctx.fillStyle = '#222d32';
        ctx.strokeStyle = '#ffda88';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffedd3';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 12px "IBM Plex Sans"';
        ctx.fillText(String(i + 1), p.x, p.y);
        ctx.restore();
      }
      source = target;
    }
  }
}

export function drawCounter(
  ctx: CanvasRenderingContext2D,
  t: Token,
  g: Game,
  layer: Layer,
  markers: Marker[] = [],
  tracked = false,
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
  const root = a.formation;
  const divisions =
    root.level === 'Army'
      ? root.children.reduce((n, u) => n + u.children.length, 0)
      : root.level === 'Corps'
        ? root.children.length
        : root.level === 'Division'
          ? 1
          : 0;
  const mini = w < 45 || !!t.members,
    big = w > 70;
  ctx.save();
  ctx.translate(Math.round(x), Math.round(y));
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineCap = 'square';
  ctx.save();
  ctx.rotate(t.angle);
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
  const iconWidth = t.members ? 22 : w * 0.42,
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
    t.members
      ? '×' + t.members.length
      : friendly && a.attachment && root.level === 'Corps'
        ? root.code
        : branch
          ? 'HQ'
          : !friendly
            ? String(Math.max(1, Math.ceil(a.troops / 13500)))
            : divisions
              ? String(divisions)
              : 'III',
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
  if (t.anchor) {
    const n = t.anchor.normal,
      dx = n.x * Math.cos(t.angle) + n.y * Math.sin(t.angle),
      dy = n.y * Math.cos(t.angle) - n.x * Math.sin(t.angle);
    ctx.fillStyle = a.fighting ? '#ff683d' : '#f6d397';
    if (Math.abs(dx) > Math.abs(dy)) ctx.fillRect(-Math.sign(dx) * (w / 2 + 3) - 1.5, -h / 2, 3, h);
    else ctx.fillRect(-w / 2, -Math.sign(dy) * (h / 2 + 3) - 1.5, w, 3);
  }
  ctx.restore();
  if (
    (selected || a.rout || a.fighting || !a.supply || (big && friendly) || tracked) &&
    !(branch && ctx.canvas.clientWidth <= 720 && a.supply && !t.risk)
  ) {
    ctx.font = '600 13px "IBM Plex Sans"';
    const title = !a.supply
      ? 'CUT OFF' + (friendly ? ' · ' + rationTime(g, a) : '')
      : a.rout
        ? (selected && ctx.canvas.clientWidth > 720 ? a.at + ' · ' : '') +
          'Regrouping · ' +
          recoveryHours(g, a) +
          'h'
        : t.members
          ? t.members.length +
            ' commands · ' +
            Math.round(t.members.reduce((s, b) => s + b.troops, 0) / 1000) +
            'k'
          : a.fighting
            ? 'In combat'
            : t.risk
              ? 'Last route · ' + t.risk
              : tracked
                ? a.name
                : big
                  ? (branch ? command.name + ' · ' : a.training ? 'Green · ' : 'Regular · ') +
                    (strength < 10000
                      ? strength.toLocaleString('en-US')
                      : Math.round(strength / 1000) + 'k')
                  : a.name;
    const size = ctx.measureText(title).width + 16;
    const offset = (Math.abs(Math.sin(t.angle)) * w) / 2;
    ctx.fillStyle =
      a.rout && a.supply
        ? '#833f17'
        : a.fighting || !a.supply
          ? '#882a1b'
          : t.risk
            ? '#744015'
            : '#17212bed';
    ctx.fillRect(-size / 2, h / 2 + 6 + offset, size, 22);
    ctx.fillStyle = selected ? '#f4cf83' : '#fff5df';
    ctx.fillText(title, 0, h / 2 + 16 + offset);
  }
  if (friendly && (a.dug || !a.supply || (big && congestion(g, a)))) {
    ctx.font = 'bold 14px Georgia';
    ctx.fillStyle = '#3e231c';
    ctx.fillText(!a.supply ? '!' : a.dug ? '▼' : '≋', 0, -h / 2 - 10);
  }
  if (friendly && a.order?.schedule?.waiting) {
    const s = a.order.schedule;
    const text =
      s.depart > g.hour
        ? s.depart - g.hour + 'h'
        : s.release === 'Timed'
          ? 'H'
          : s.release === 'Contact'
            ? 'RES'
            : 'II';
    ctx.font = '700 11px "IBM Plex Sans"';
    const size = ctx.measureText(text).width + 9;
    ctx.fillStyle = '#234154';
    ctx.strokeStyle = '#a6c9d8';
    ctx.lineWidth = 1;
    ctx.fillRect(w / 2 - size + 6, -h / 2 - 12, size, 16);
    ctx.strokeRect(w / 2 - size + 6, -h / 2 - 12, size, 16);
    ctx.fillStyle = '#e2f5ff';
    ctx.fillText(text, w / 2 - size / 2 + 6, -h / 2 - 4);
  }
  ctx.restore();
}

export type MapTarget = DrillTarget | ObjectiveSector;
export const targetPlace = (target: MapTarget) =>
  'order' in target ? target.order.place : target.place;

// Offshore islands may be smaller than a pixel. Give every target a readable
// label and a hit area, sharing the same occupied space as the unit counters.
export function targetMarkers(
  ctx: CanvasRenderingContext2D,
  g: Game,
  targets: MapTarget[],
  screen: (p: Point) => Point,
  occupied: Box[],
  width: number,
  height: number,
) {
  const labels: (Box & { target: MapTarget })[] = [];
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 12px "IBM Plex Sans"';
  const places = new Set(targets.map(targetPlace));
  for (const place of places) {
    const tasks = targets.filter((t) => targetPlace(t) === place);
    const target = tasks.find((t) => !t.done) ?? tasks[0];
    const origin = screen(g.land[place]);
    if (origin.x < 0 || origin.y < 0 || origin.x > width || origin.y > height) continue;
    const label = (target.done ? '✓' : String(targets.indexOf(target) + 1)) + '  ' + place;
    const w = Math.ceil(ctx.measureText(label).width) + 20;
    const box = { ...origin, w, h: 28, target };
    for (let step = 0; step < 80; step++) {
      const angle = Math.PI * (-0.5 + step / 4);
      const radius = 28 + 16 * Math.floor(step / 8);
      const x = origin.x + Math.cos(angle) * (radius + w / 2);
      const y = origin.y + Math.sin(angle) * radius;
      box.x = Math.max(w / 2 + 5, Math.min(width - w / 2 - 5, x));
      box.y = Math.max(18, Math.min(height - 18, y));
      if (!occupied.some((b) => overlaps(b, box))) break;
    }
    occupied.push(box);
    labels.push(box);
    const color = target.done ? '#9fe3b8' : '#ffda87';
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    ctx.lineTo(box.x, box.y);
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#162735';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(origin.x, origin.y, 4, 0, 2 * Math.PI);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(box.x - w / 2, box.y - 12, w, 24, 4);
    ctx.fillStyle = '#152535';
    ctx.fill();
    ctx.strokeStyle = ctx.fillStyle = color;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillText(label, box.x, box.y);
  }
  ctx.restore();
  return labels;
}

export function annotations(
  ctx: CanvasRenderingContext2D,
  g: Game,
  screen: (p: Point) => Point,
  layer: Layer,
  z: number,
  occupied: Box[] = [],
) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 12px "IBM Plex Sans"';
  if (layer === 'Recon') {
    // Use only saved observations. The actual unit may have moved out of sight.
    const seen = new Set<string>();
    for (const c of Object.values(g.ops.contacts)
      .filter((c) => c.hour < g.hour)
      .sort((a, b) => b.hour - a.hour)) {
      if (seen.has(c.at)) continue;
      seen.add(c.at);
      const origin = screen(g.land[c.at]);
      const box: Box = { x: origin.x, y: origin.y, w: 60, h: 30 };
      for (const [dx, dy] of [
        [0, 0],
        [0, -28],
        [0, 28],
        [44, 0],
        [-44, 0],
      ]) {
        box.x = origin.x + dx;
        box.y = origin.y + dy;
        if (!occupied.some((b) => overlaps(b, box))) break;
      }
      occupied.push({ ...box });
      ctx.save();
      ctx.fillStyle = '#18293ed6';
      ctx.fillRect(box.x - 28, box.y - 13, 56, 26);
      ctx.strokeStyle = '#ffdf90';
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(box.x - 28, box.y - 13, 56, 26);
      ctx.fillStyle = '#ffe6b1';
      ctx.fillText('?  ' + (g.hour - c.hour) + 'h', box.x, box.y);
      ctx.restore();
    }
  }
  const resources = {
    grain: 'Grain',
    steel: 'Fe',
    coal: 'Coal',
    oil: 'Oil',
    rare: 'Rare',
    uranium: 'U',
  };
  const candidates: [number, number][] = [
    [0, -28],
    [0, 28],
    [46, -18],
    [-46, -18],
    [0, -48],
    [46, 18],
    [-46, 18],
  ];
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
    let chosen: Box | undefined;
    for (const [dx, dy] of candidates) {
      const box = { x: x + dx, y: y + dy, w: width + 6, h: 23 };
      if (!occupied.some((b) => overlaps(b, box))) {
        chosen = box;
        break;
      }
    }
    if (!chosen) {
      if (layer !== 'Resources' && layer !== 'Weather' && !p.works) continue;
      chosen = { x, y: y - 28, w: width + 6, h: 23 };
    }
    occupied.push(chosen);
    ctx.fillStyle = layer === 'Weather' ? '#3b5063e8' : '#423821cf';
    ctx.fillRect(chosen.x - width / 2, chosen.y - 9.5, width, 19);
    ctx.fillStyle = '#fff5d7';
    ctx.fillText(text, chosen.x, chosen.y);
  }
}

export interface FleetToken extends Box {
  fleet: Fleet;
  selected: boolean;
}

export function fleetCounters(
  g: Game,
  screen: (p: Point) => Point,
  zoom: number,
  occupied: Box[],
  selected?: Fleet,
): FleetToken[] {
  const out: FleetToken[] = [];
  for (const f of g.fleets ?? []) {
    if (!visibleFleet(g, f)) continue;
    let worldPos: Point = g.land[f.at];
    if (!worldPos) continue;
    if (f.target && f.progress && f.nation === g.player) {
      const track = seaLine(g, f.nation, f.at, f.target);
      worldPos = remainingLine(track, f.progress)[0];
    }
    const origin = screen(worldPos);
    const important = f === selected;
    const w = zoom < 1.95 ? 40 : important ? 58 : 48;
    const h = zoom < 1.95 ? 19 : important ? 24 : 21;
    const item: FleetToken = { x: origin.x, y: origin.y - 22, w, h, fleet: f, selected: important };
    for (let i = 0; i < 64; i++) {
      if (![...occupied, ...out].some((b) => overlaps({ ...item, w: w + 10, h: h + 8 }, b))) break;
      const d = 22 + Math.floor(i / 8) * 15;
      const angle = -Math.PI / 2 + i * 0.785;
      item.x = origin.x + Math.cos(angle) * d;
      item.y = origin.y + Math.sin(angle) * d;
    }
    occupied.push({ x: item.x, y: item.y, w: w + 8, h: h + 6 });
    out.push(item);
  }
  return out;
}

export function drawFleetTracks(
  ctx: CanvasRenderingContext2D,
  g: Game,
  screen: (p: Point) => Point,
  selected?: Fleet,
) {
  for (const f of g.fleets ?? []) {
    if (f.nation !== g.player || !f.ships.length) continue;
    const dest = f.target ?? (f.at !== f.base ? f.at : '');
    const from = f.target ? f.at : f.base;
    if (!dest || from === dest) continue;
    const track = seaLine(g, f.nation, from, dest).map(screen);
    const r = f.raid;
    if (r && g.hour >= r.recover) {
      drawLeg(ctx, remainingLine(track.reverse(), 1 - (f.progress ?? 0)), '#235575', 2.5, true);
      continue;
    }
    const line = remainingLine(track, f.target ? (f.progress ?? 0) : 0);
    if (r && g.hour >= r.launch && r.bombers) {
      const returning = g.hour >= r.impact;
      const start = line[0],
        end = line[line.length - 1];
      const progress = returning
        ? (r.recover - g.hour) / (r.recover - r.impact)
        : (g.hour - r.launch) / (r.impact - r.launch);
      const x = start.x + (end.x - start.x) * progress,
        y = start.y + (end.y - start.y) * progress;
      drawLeg(ctx, [start, end], returning ? '#235575' : '#8b2720', 2, true);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(end.y - start.y, end.x - start.x) + (returning ? Math.PI : 0));
      ctx.fillStyle = '#ffe2a2';
      ctx.strokeStyle = '#192537';
      ctx.lineWidth = 1.4;
      const plane = new Path2D(
        'M11 0 L7 2 L2 2 L-3 10 L-5 10 L-3 2 L-8 1 L-10 4 L-11 4 L-10 0 L-11 -4 L-10 -4 L-8 -1 L-3 -2 L-5 -10 L-3 -10 L2 -2 L7 -2 Z',
      );
      for (const [dx, dy] of [
        [0, 0],
        [-20, -15],
        [-20, 15],
      ]) {
        ctx.save();
        ctx.translate(dx, dy);
        ctx.fill(plane);
        ctx.stroke(plane);
        ctx.restore();
      }
      ctx.restore();
      continue;
    }
    const color =
      f.mission === 'Raiding'
        ? '#b5561e'
        : f.mission === 'Strike' || f.mission === 'Intercept'
          ? '#a82c26'
          : '#1e5f85';
    drawLeg(ctx, line, color, f === selected ? 3.4 : 2.3, !!f.target);
  }
}

export function drawFleet(ctx: CanvasRenderingContext2D, t: FleetToken, g: Game) {
  const f = t.fleet;
  const own = f.nation === g.player;
  const hostile = atWar(g, g.player, f.nation);
  const ally = !own && allied(g, g.player, f.nation);
  const lead = f.ships[0] ? shipSpecs[f.ships[0].hull].code : 'DD';
  const badge = f.mission === 'Raiding' ? '⚔' : '⚓';
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.beginPath();
  ctx.roundRect(-t.w / 2, -t.h / 2, t.w, t.h, 4);
  ctx.fillStyle = own ? '#10283d' : hostile ? '#3d191b' : ally ? '#1b3530' : '#262e36';
  ctx.fill();
  ctx.lineWidth = t.selected ? 2.2 : 1.3;
  ctx.strokeStyle = t.selected ? '#ffda87' : own ? '#89c4e8' : hostile ? '#f08d86' : '#aebbc4';
  ctx.stroke();
  ctx.fillStyle = t.selected ? '#ffe6a8' : '#eef6fc';
  ctx.font = t.w <= 40 ? '600 10px "IBM Plex Sans"' : '600 11px "IBM Plex Sans"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`${badge} ${lead}·${f.ships.length}`, 0, 0.5, t.w - 6);
  ctx.restore();
}

export interface BattleToken extends Box {
  battle: Battle;
  share: number;
}

export function battleMarkers(
  g: Game,
  screen: (p: Point) => Point,
  occupied: Box[],
): BattleToken[] {
  const out: BattleToken[] = [];
  for (const b of g.ops.battles) {
    if (b.result !== 'Engaged') continue;
    const p = g.land[b.place];
    if (!p) continue;
    const origin = screen(p);
    const share = b.attacking ? attackShare(b) : 100 - attackShare(b);
    const item: BattleToken = { x: origin.x, y: origin.y - 36, w: 92, h: 25, battle: b, share };
    for (let i = 0; i < 36; i++) {
      if (![...occupied, ...out].some((box) => overlaps({ ...item, w: 98, h: 30 }, box))) break;
      const ring = 1 + Math.floor(i / 6);
      const ang = -Math.PI / 2 + (i % 6) * (Math.PI / 3);
      item.x = origin.x + Math.cos(ang) * ring * 52;
      item.y = origin.y + Math.sin(ang) * ring * 30;
    }
    occupied.push({ x: item.x, y: item.y, w: 96, h: 29 });
    out.push(item);
  }
  return out;
}

export function drawBattleMarker(ctx: CanvasRenderingContext2D, t: BattleToken) {
  const b = t.battle;
  ctx.save();
  ctx.translate(Math.round(t.x), Math.round(t.y));
  ctx.beginPath();
  ctx.roundRect(-t.w / 2, -t.h / 2, t.w, t.h, 4);
  ctx.fillStyle = '#241515eb';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#ff9c6e';
  ctx.stroke();

  const label = `⚔ ${b.place}${b.fronts > 1 ? ' · ' + b.fronts + 'F' : ''}`;
  ctx.fillStyle = '#fff3dc';
  ctx.font = '600 10.5px "IBM Plex Sans"';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, -3.5, t.w - 10);

  const barW = t.w - 12;
  ctx.fillStyle = '#a83228';
  ctx.fillRect(-barW / 2, 5, barW, 4);
  ctx.fillStyle = '#7ecb89';
  ctx.fillRect(-barW / 2, 5, (barW * t.share) / 100, 4);
  ctx.restore();
}
