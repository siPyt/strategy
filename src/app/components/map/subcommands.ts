import { Army, Formation, Point } from '../../models/game.types';
import {
  elements,
  levels,
  organization,
  Subunit,
  zoomLevel,
} from '../../services/formations.service';
import { Box, overlaps } from './cartography';
import { Token } from './counters';

export interface Marker extends Box, Subunit {
  army: Army;
  active: boolean;
  short: string;
}

export function branch(a: Army, code: string, zoom: number) {
  const hierarchy = organization(a);
  const focus = hierarchy.find((s) => s.unit.code === code) ?? hierarchy[0];
  const level = zoomLevel(zoom);
  const units = elements(a, level);
  return (
    units.find((s) => s.unit === focus.unit || focus.unit.code.startsWith(s.unit.code + '.')) ??
    units.find(
      (s) => focus.unit === a.formation || s.unit.code.startsWith(focus.unit.code + '.'),
    ) ??
    units[0]
  );
}

// Expand a single parent at a time. The connecting lines are the chain of command,
// not additional geographic positions or extra armies on the simulation grid.
export function subcommands(
  tokens: Token[],
  zoom: number,
  code: string,
  radiusLimit = 126,
): Marker[] {
  const hq = tokens.find((t) => t.selected);
  if (!hq || zoom < 4) return [];
  const { army } = hq;
  const selected = branch(army, code, zoom);
  if (!selected.parent) return [];
  const units = elements(army, zoomLevel(zoom)).filter((s) => s.parent === selected.parent);
  const tier = levels.indexOf(zoomLevel(zoom));
  const w = 72 - 6 * tier,
    h = 39 - 4 * tier;
  const result: Marker[] = [];
  const edge = zoomLevel(zoom) === 'Corps' ? hq.anchor : undefined;
  const columns = edge ? Math.min(3, Math.max(1, Math.floor(edge.width / 160))) : 0;
  for (const [i, sub] of units.entries()) {
    const theta = (i / units.length) * 2 * Math.PI - Math.PI * 0.58;
    const size = Math.min(radiusLimit, units.length > 4 ? 126 : 106);
    let x = 0,
      y = 0;
    for (let step = 0; step < 46; step++) {
      if (edge && step < 16) {
        // Fill slots along the line first, then use another rank on our side.
        const slot = i + step;
        const n = edge.normal;
        const along = (slot % 2 === 0 ? 1 : -1) * ((Math.floor(slot / 2) % columns) + 1) * 86;
        const back = Math.floor(slot / (2 * columns)) * 78;
        x = hq.x + n.y * along + n.x * back;
        y = hq.y - n.x * along + n.y * back;
        if (Math.abs(x - hq.x) > size * 1.55 || Math.abs(y - hq.y) > size * 1.22) continue;
      } else {
        const angle = theta + (step % 7) * 0.22;
        const radius = size + Math.floor((step - (edge ? 16 : 0)) / 7) * 25;
        x = hq.x + Math.cos(angle) * radius;
        y = hq.y + Math.sin(angle) * radius * 0.82;
      }
      if (![...tokens, ...result].some((t) => overlaps({ x, y, w: w + 16, h: h + 45 }, t))) break;
    }
    const short =
      sub.unit.level === 'Corps' ? sub.unit.code : sub.unit.name.split(' ')[0].replace(/\D/g, '');
    result.push({ ...sub, x, y, w, h, army, short, active: sub.unit === selected.unit });
  }
  return result;
}

export function drawTree(ctx: CanvasRenderingContext2D, markers: Marker[], tokens: Token[]) {
  if (!markers.length) return;
  const center = tokens.find((t) => t.selected)!;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const m of markers) {
    ctx.beginPath();
    ctx.moveTo(center.x, center.y);
    ctx.lineTo(m.x, m.y);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ece2baab';
    ctx.stroke();
    ctx.lineWidth = 1.7;
    ctx.strokeStyle = '#333e40';
    ctx.setLineDash([5, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const { unit, x, y, w, h, short, active, troops } of markers) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.shadowBlur = 5;
    ctx.shadowColor = '#1119';
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#202d37';
    ctx.fillRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4);
    ctx.shadowBlur = ctx.shadowOffsetY = 0;
    ctx.fillStyle = active ? '#ebc478' : '#414e50';
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.strokeStyle = active ? '#fff4ca' : '#faf4de';
    ctx.lineWidth = active ? 2.5 : 1;
    ctx.strokeRect(-w / 2, -h / 2, w, h);
    ctx.fillStyle = ctx.strokeStyle = active ? '#1d2931' : '#f5eedc';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-w / 2 + 5, -6, 18, 12);
    ctx.save();
    ctx.translate(-w / 2 + 14, 0);
    if (unit.arm === 'Artillery') {
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (unit.arm === 'Armor') {
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 4, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (unit.arm === 'Engineers') {
      ctx.beginPath();
      ctx.moveTo(-6, 4);
      ctx.lineTo(-6, -2);
      ctx.lineTo(6, -2);
      ctx.lineTo(6, 4);
      ctx.moveTo(0, -2);
      ctx.lineTo(0, 4);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-9, 6);
      ctx.lineTo(9, -6);
      if (unit.arm !== 'Recon') {
        ctx.moveTo(-9, -6);
        ctx.lineTo(9, 6);
      }
      ctx.stroke();
      if (unit.arm === 'Motorized') {
        ctx.fillRect(-6, 7, 4, 2);
        ctx.fillRect(2, 7, 4, 2);
      }
    }
    ctx.restore();
    ctx.font = '700 ' + (short.length > 3 ? 12 : 15) + 'px "Barlow Condensed"';
    ctx.fillText(short, 12, 0, w - 29);
    const count =
      troops >= 10000 ? Math.round(troops / 1000) + 'k' : (troops / 1000).toFixed(1) + 'k';
    ctx.fillStyle = '#f8efdb';
    ctx.strokeStyle = '#293239';
    ctx.lineWidth = 3;
    ctx.font = '600 12px "IBM Plex Sans"';
    ctx.strokeText(count, 0, h / 2 + 11);
    ctx.fillText(count, 0, h / 2 + 11);
    ctx.restore();
  }
  ctx.restore();
}
