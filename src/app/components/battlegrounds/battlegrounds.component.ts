import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  ViewChild,
  inject,
} from '@angular/core';
import { Atlas, CampaignRules, Game, Point } from '../../models/game.types';
import { drills } from '../../models/field-drills';
import { duration, medalFor } from '../../services/drill.service';
import { bestTime } from '../../services/drill-storage';
import { WORLD, near, wrapX } from '../../models/world';
import { initialState } from '../../services/game-data.service';
import { Icon } from '../icon.component';
import { Box, Cartography, lettering, overlaps } from '../map/cartography';
import {
  Arrow,
  Battleground,
  Force,
  battlegrounds,
  forceColor,
  forceName,
  sectorsOf,
} from './battlegrounds';

const PHASE_MS = 1800;
const PLAY_MS = 7500;

/** The Battleground Series: illustrated campaigns drawn on the campaign map. */
@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'battleground-series',
  imports: [Icon],
  templateUrl: './battlegrounds.component.html',
  styleUrl: './battlegrounds.component.scss',
})
export class BattlegroundsComponent implements AfterViewInit, OnDestroy {
  @Input({ required: true }) rules!: CampaignRules;
  @Input() practicing = false;
  @Input({ required: true }) atlas!: Atlas;
  @Input() initial = '';
  @Output() dismiss = new EventEmitter<void>();
  @Output() drill = new EventEmitter<Battleground>();
  readonly drills = drills;
  readonly duration = duration;
  readonly medalFor = medalFor;
  readonly records: Record<string, number> = {};
  completed = 0;
  @ViewChild('modal') modal!: ElementRef<HTMLDialogElement>;
  @ViewChild('stage') stage!: ElementRef<HTMLCanvasElement>;
  private changes = inject(ChangeDetectorRef);
  readonly series = battlegrounds;
  readonly forceColor = forceColor;
  readonly forceName = forceName;
  battle: Battleground = battlegrounds[0];
  phase = 0;
  playing = false;
  reading = false;
  private geo?: Cartography;
  private scene?: Game;
  private start: Record<string, string> = {};
  private started = 0;
  private frame = 0;
  private playTimer = 0;
  private observer?: ResizeObserver;
  private base = document.createElement('canvas');
  private baseKey = '';
  private baseTaken: Box[] = [];
  private readonly reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  get current() {
    return this.battle.phases[this.phase];
  }
  get last() {
    return this.phase === this.battle.phases.length - 1;
  }
  get forces(): Force[] {
    return [...new Set(this.battle.phases.flatMap((p) => p.arrows.map((a) => a.force)))];
  }
  get hasPocket() {
    return this.battle.phases.some((p) => p.pocket?.length);
  }
  get hasHold() {
    return this.battle.phases.some((p) => p.hold?.length);
  }
  year(b: Battleground) {
    return b.date.match(/\d{4}/)?.[0] ?? '';
  }
  nationName(id: string) {
    return this.scene?.countries[id]?.name ?? id;
  }

  ngAfterViewInit() {
    for (const b of this.series) {
      const best = bestTime(b.id, this.rules);
      if (best) {
        this.records[b.id] = best;
        this.completed++;
      }
    }
    this.modal.nativeElement.showModal();
    this.scene = initialState(this.atlas, 'DE');
    this.start = Object.fromEntries(Object.entries(this.scene.land).map(([k, p]) => [k, p.owner]));
    this.geo = new Cartography(this.atlas, () => {
      this.baseKey = '';
      this.render();
    });
    this.observer = new ResizeObserver(() => {
      this.baseKey = '';
      this.render();
    });
    this.observer.observe(this.stage.nativeElement);
    const first = battlegrounds.find((b) => b.id === this.initial);
    if (first) {
      this.battle = first;
      this.reading = true;
    }
    this.restart();
    this.changes.detectChanges();
  }
  ngOnDestroy() {
    this.observer?.disconnect();
    cancelAnimationFrame(this.frame);
    clearInterval(this.playTimer);
    this.modal.nativeElement.close();
  }

  select(b: Battleground) {
    this.battle = b;
    this.phase = 0;
    this.reading = true;
    this.stop();
    this.modal.nativeElement.querySelector('article')?.scrollTo(0, 0);
    this.restart();
  }
  go(i: number) {
    this.phase = Math.max(0, Math.min(this.battle.phases.length - 1, i));
    this.restart();
  }
  toggle() {
    if (this.playing) return this.stop();
    this.playing = true;
    if (this.last) this.go(0);
    this.playTimer = window.setInterval(() => {
      if (this.last) return this.stop();
      this.go(this.phase + 1);
      this.changes.detectChanges();
    }, PLAY_MS);
  }
  stop() {
    this.playing = false;
    clearInterval(this.playTimer);
  }
  keys(e: KeyboardEvent) {
    if (e.key === 'ArrowRight') this.go(this.phase + 1);
    else if (e.key === 'ArrowLeft') this.go(this.phase - 1);
    else if (e.key === ' ') {
      e.preventDefault();
      this.toggle();
    } else return;
  }
  startDrill() {
    this.drill.emit(this.battle);
  }

  private restart() {
    this.started = performance.now();
    this.baseKey = '';
    this.render();
  }
  private render() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.draw();
      // Keep animating convoy dashes and newly drawn arrows.
      if (!this.reduceMotion.matches) this.render();
    });
  }

  // Sector owners at the start of the battle and after each completed phase.
  private applyOwners(complete: boolean) {
    const g = this.scene!;
    for (const [k, owner] of Object.entries(this.start)) g.land[k].owner = owner;
    for (const [key, owner] of Object.entries(this.battle.control ?? {})) {
      if (key.startsWith('@')) {
        for (const p of Object.values(g.land)) if (p.core === key.slice(1)) p.owner = owner;
      } else if (g.land[key]) g.land[key].owner = owner;
    }
    this.battle.phases.forEach((p, i) => {
      if (i > this.phase || (i === this.phase && !complete)) return;
      for (const [k, owner] of Object.entries(p.captures ?? {}))
        if (g.land[k] && g.countries[owner]) g.land[k].owner = owner;
    });
  }

  // Frame every sector in the battle, taking the short way across the seam.
  private camera(w: number, h: number) {
    const g = this.scene!;
    const names = sectorsOf(this.battle).filter((k) => g.land[k]);
    const anchor = g.land[names[0]];
    const points = names.map((k) => near(g.land[k], anchor));
    const xs = points.map((p) => p.x),
      ys = points.map((p) => p.y);
    const minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minY = Math.min(...ys),
      maxY = Math.max(...ys);
    const bw = Math.max(400, maxX - minX),
      bh = Math.max(300, maxY - minY);
    const scale = Math.min((w * 0.78) / bw, (h * 0.72) / bh, (6 * w) / 7150);
    return { scale, cx: wrapX((minX + maxX) / 2), cy: (minY + maxY) / 2 };
  }

  private draw() {
    const canvas = this.stage?.nativeElement;
    if (!canvas || !this.geo || !this.scene) return;
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      dpr = Math.min(devicePixelRatio || 1, 2);
    if (w < 10 || h < 10) return;
    if (canvas.width !== Math.round(w * dpr)) canvas.width = this.base.width = Math.round(w * dpr);
    if (canvas.height !== Math.round(h * dpr))
      canvas.height = this.base.height = Math.round(h * dpr);
    const elapsed = this.reduceMotion.matches ? PHASE_MS : performance.now() - this.started;
    const complete = elapsed >= PHASE_MS;
    const { scale, cx, cy } = this.camera(w, h);
    const screen = (p: Point) => ({
      x: (near(p, { x: cx, y: cy }).x - cx) * scale + w / 2,
      y: (p.y - cy) * scale + h / 2,
    });
    const key = [this.battle.id, this.phase, complete, w, h, !!this.geo.relief].join('|');
    if (key !== this.baseKey) {
      this.baseKey = key;
      this.applyOwners(complete);
      const ctx = this.base.getContext('2d')!;
      const left = cx - w / 2 / scale,
        right = cx + w / 2 / scale;
      const copies = [0, -WORLD.width, WORLD.width].filter(
        (o) => !o || (WORLD.left + o < right && WORLD.left + WORLD.width + o > left),
      );
      ctx.setTransform(
        scale * dpr,
        0,
        0,
        scale * dpr,
        (w / 2 - cx * scale) * dpr,
        (h / 2 - cy * scale) * dpr,
      );
      this.geo.base(ctx, this.scene, scale, 'Political', false, copies);
      // Encircled forces are hatched in red, held anchors outlined in gold.
      for (const offset of copies) {
        ctx.save();
        ctx.translate(offset, 0);
        for (const k of this.current.pocket ?? []) {
          const path = this.geo.paths[k];
          if (!path) continue;
          ctx.fillStyle = '#c0281c55';
          ctx.fill(path, 'evenodd');
          ctx.save();
          ctx.clip(path, 'evenodd');
          ctx.strokeStyle = '#8e1c1299';
          ctx.lineWidth = 2.2 / scale;
          ctx.beginPath();
          const b = this.scene.land[k];
          for (let d = -900; d < 900; d += 14 / scale) {
            ctx.moveTo(b.x + d - 600, b.y - 600);
            ctx.lineTo(b.x + d + 600, b.y + 600);
          }
          ctx.stroke();
          ctx.restore();
          ctx.strokeStyle = '#7d150c';
          ctx.lineWidth = 3 / scale;
          ctx.stroke(path);
        }
        for (const k of this.current.hold ?? []) {
          const path = this.geo.paths[k];
          if (!path) continue;
          ctx.fillStyle = '#f0c45a2e';
          ctx.fill(path, 'evenodd');
          ctx.strokeStyle = '#7a5410';
          ctx.lineWidth = 3.4 / scale;
          ctx.setLineDash([9 / scale, 5 / scale]);
          ctx.stroke(path);
          ctx.setLineDash([]);
        }
        ctx.restore();
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.baseTaken = [];
      lettering(ctx, this.scene, screen, this.zoomAt(w, h, scale), this.baseTaken);
    }
    const ctx = canvas.getContext('2d')!;
    ctx.resetTransform();
    ctx.drawImage(this.base, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Reserve base-map labels and the bottom legend overlay so unit pills and sector tags avoid them.
    const legendH = w < 520 ? 68 : 48;
    const legendBox: Box = { x: w / 2, y: h - legendH / 2, w: w - 12, h: legendH };
    const placed: Box[] = [...this.baseTaken, legendBox];
    const pendingLabels: { label: string; mid: Point; color: string; alpha: number }[] = [];
    // Earlier phases remain as faint arrows so the campaign reads as a sequence.
    this.battle.phases
      .slice(0, this.phase)
      .forEach((p) =>
        p.arrows.forEach((a, i) => this.arrow(ctx, a, i, screen, 1, 0.26, pendingLabels, false)),
      );
    this.current.arrows.forEach((a, i) => {
      const t = Math.max(0, Math.min(1, (elapsed - i * 180) / (PHASE_MS - 500)));
      this.arrow(ctx, a, i, screen, t, 1, pendingLabels, true);
    });
    this.tags(ctx, screen, placed, this.zoomAt(w, h, scale));
    this.drawUnitLabels(ctx, pendingLabels, placed, legendBox, w, h);
  }
  // The equivalent campaign-map zoom, which decides which place names the base map shows.
  private zoomAt(w: number, h: number, scale: number) {
    return scale / Math.min(w / 7150, h / 4500);
  }

  private arrow(
    ctx: CanvasRenderingContext2D,
    a: Arrow,
    index: number,
    screen: (p: Point) => Point,
    t: number,
    alpha: number,
    pendingLabels: { label: string; mid: Point; color: string; alpha: number }[],
    labelled: boolean,
  ) {
    const g = this.scene!;
    const from = g.land[a.from],
      to = g.land[a.to];
    if (!from || !to || t <= 0) return;
    const p = screen(from),
      q0 = screen(near(to, near(from, { x: 0, y: 0 }))),
      q = Math.abs(q0.x - p.x) > (WORLD.width / 2) * 0.1 ? screen(to) : q0;
    const dx = q.x - p.x,
      dy = q.y - p.y,
      length = Math.hypot(dx, dy);
    if (length < 4) return;
    const bend = (index % 2 ? -1 : 1) * Math.min(0.22, 60 / length + 0.08);
    const c = { x: (p.x + q.x) / 2 - dy * bend, y: (p.y + q.y) / 2 + dx * bend };
    const at = (s: number) => ({
      x: (1 - s) ** 2 * p.x + 2 * (1 - s) * s * c.x + s * s * q.x,
      y: (1 - s) ** 2 * p.y + 2 * (1 - s) * s * c.y + s * s * q.y,
    });
    const ease = 1 - (1 - t) ** 3;
    const trim = 14 / length;
    const end = Math.max(0, Math.min(1 - trim, ease));
    const kind = a.kind ?? 'attack';
    const color = forceColor[a.force];
    const width = { attack: 6, sea: 3.6, air: 3, retreat: 3.4, supply: 3 }[kind];
    ctx.save();
    ctx.globalAlpha = alpha * (kind === 'retreat' ? 0.75 : 1);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const trace = () => {
      ctx.beginPath();
      for (let s = 0; s <= end + 1e-6; s += 0.025) {
        const pt = at(Math.min(s, end));
        if (s === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
    };
    trace();
    ctx.strokeStyle = '#fff6dfe6';
    ctx.lineWidth = width + 3.5;
    ctx.stroke();
    trace();
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    const dash = { attack: [], sea: [14, 8], air: [2, 7], retreat: [8, 6], supply: [6, 6] }[kind];
    ctx.setLineDash(dash);
    if (dash.length && !this.reduceMotion.matches) ctx.lineDashOffset = -performance.now() / 45;
    ctx.stroke();
    ctx.setLineDash([]);
    if (ease >= 0.98) {
      const tip = at(1 - trim * 0.2),
        back = at(1 - trim * 1.6);
      const angle = Math.atan2(tip.y - back.y, tip.x - back.x);
      const size = width * 2.1 + 6;
      ctx.translate(tip.x, tip.y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(4, 0);
      ctx.lineTo(-size, -size * 0.62);
      ctx.lineTo(-size * 0.72, 0);
      ctx.lineTo(-size, size * 0.62);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.strokeStyle = '#fff6dfe6';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fill();
    }
    ctx.restore();
    if (!labelled || !a.label || ease < 0.6) return;
    pendingLabels.push({
      label: a.label,
      mid: at(0.48),
      color,
      alpha: Math.min(1, (ease - 0.6) / 0.3),
    });
  }

  // Draw unit pills after all arrow shafts so subsequent arrows never slice across earlier labels.
  private drawUnitLabels(
    ctx: CanvasRenderingContext2D,
    labels: { label: string; mid: Point; color: string; alpha: number }[],
    placed: Box[],
    legendBox: Box,
    w: number,
    h: number,
  ) {
    if (!labels.length) return;
    const compact = w < 440;
    const bh = compact ? 19 : 22;
    const padX = compact ? 10 : 14;
    const offsets: [number, number][] = [[0, 0]];
    for (const r of [22, 42, 62, 84, 108]) {
      for (const [ux, uy] of [
        [0, -1],
        [0, 1],
        [-1, 0],
        [1, 0],
        [-0.85, -0.75],
        [0.85, -0.75],
        [-0.85, 0.75],
        [0.85, 0.75],
        [-1.35, -0.45],
        [1.35, -0.45],
        [-1.35, 0.45],
        [1.35, 0.45],
      ]) {
        offsets.push([Math.round(ux * r), Math.round(uy * r)]);
      }
    }
    const pillBoxes: Box[] = [];
    ctx.save();
    ctx.font = compact
      ? '600 10.5px "IBM Plex Sans", sans-serif'
      : '600 12px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const item of labels) {
      const bw = ctx.measureText(item.label).width + padX;
      const minX = bw / 2 + 5;
      const maxX = Math.max(minX, w - bw / 2 - 5);
      const minY = bh / 2 + 5;
      const maxY = Math.max(minY, h - legendBox.h - bh / 2 - 6);
      let chosen: Box = {
        x: Math.max(minX, Math.min(maxX, item.mid.x)),
        y: Math.max(minY, Math.min(maxY, item.mid.y)),
        w: bw,
        h: bh,
      };
      let bestScore = Infinity;
      for (const [ox, oy] of offsets) {
        const candidate: Box = {
          x: Math.max(minX, Math.min(maxX, item.mid.x + ox)),
          y: Math.max(minY, Math.min(maxY, item.mid.y + oy)),
          w: bw,
          h: bh,
        };
        const padded: Box = { x: candidate.x, y: candidate.y, w: bw + 4, h: bh + 3 };
        let score = Math.hypot(candidate.x - item.mid.x, candidate.y - item.mid.y) * 0.08;
        if (overlaps(legendBox, padded)) score += 50000;
        for (const p of pillBoxes) if (overlaps(p, padded)) score += 20000;
        for (const b of placed) if (overlaps(b, candidate)) score += 12;
        if (score < bestScore) {
          bestScore = score;
          chosen = candidate;
          if (score < 4) break;
        }
      }
      pillBoxes.push(chosen);
      placed.push(chosen);
      ctx.globalAlpha = item.alpha;
      ctx.fillStyle = item.color;
      ctx.beginPath();
      ctx.roundRect(chosen.x - chosen.w / 2, chosen.y - bh / 2, chosen.w, bh, 4);
      ctx.fill();
      ctx.strokeStyle = '#fff6df99';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#fffaf0';
      ctx.fillText(item.label, chosen.x, chosen.y + 0.5);
    }
    ctx.restore();
  }

  // Mark the sectors in play during this phase. Close up, the base map already names them.
  private tags(
    ctx: CanvasRenderingContext2D,
    screen: (p: Point) => Point,
    placed: Box[],
    zoom: number,
  ) {
    const g = this.scene!;
    const names = new Set<string>();
    for (const a of this.current.arrows) names.add(a.from).add(a.to);
    for (const k of [...(this.current.pocket ?? []), ...(this.current.hold ?? [])]) names.add(k);
    ctx.save();
    ctx.font = '600 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const k of names) {
      const p = g.land[k];
      if (!p) continue;
      const s = screen(p);
      placed.push({ x: s.x, y: s.y, w: 12, h: 12 });
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = '#231c14';
      ctx.fill();
      ctx.strokeStyle = '#fff3d2';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      if (zoom >= 4) continue;
      const text = k.replace('-FR', '').replace(/-/g, ' ');
      const tw = ctx.measureText(text).width + 10;
      let box: Box | undefined;
      for (const dy of [15, -15, 28, -28]) {
        const candidate: Box = { x: s.x, y: s.y + dy, w: tw, h: 17 };
        if (!placed.some((b) => overlaps(b, candidate))) {
          box = candidate;
          break;
        }
      }
      if (!box) continue;
      placed.push(box);
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#f6edcfd9';
      ctx.strokeText(text, box.x, box.y);
      ctx.fillStyle = '#231c14';
      ctx.fillText(text, box.x, box.y);
    }
    ctx.restore();
  }
}
