import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  ViewChild,
} from '@angular/core';
import { Army, Atlas, Game, Layer, Point, Province, km } from '../../models/game.types';
import { Icon } from '../icon.component';
import { Box, Cartography, lettering } from './cartography';
import { Token, counters, drawCounter, drawLeg, vectors, annotations } from './counters';
import { Terrain } from './terrain';
import { drawTree, subcommands, Marker, branch } from './subcommands';
import { detailZoom, levels, zoomLevel } from '../../services/formations.service';
import { miles, position, centerline } from '../../services/geography.service';
import { Theater, View } from './theater';
import { Block, drawTheater } from './draw-theater';
import { visible, observation } from '../../services/recon.service';
import { Echelon } from '../../models/game.types';
import type { RingView } from '../staff/encirclement.component';
import type { GrandOperation } from '../../models/game.types';

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'battle-map',
  imports: [Icon],
  templateUrl: './map.component.html',
  styleUrl: './map.component.scss',
})
export class MapComponent implements AfterViewInit, OnChanges, OnDestroy {
  @ViewChild('field') field!: ElementRef<HTMLCanvasElement>;
  @ViewChild('mini') mini!: ElementRef<HTMLCanvasElement>;
  @Output() pick = new EventEmitter<{ province: Province; army?: Army; quick: boolean }>();
  @Output() unitPicked = new EventEmitter<string>();
  @Output() zoomChange = new EventEmitter<number>();
  @Output() surveyChange = new EventEmitter<boolean>();
  readonly miles = (k: number) => Math.round(miles(k));
  survey?: Theater;
  private blocks: Block[] = [];
  private previous?: { center: Point; zoom: number; layer: Layer };

  openSurvey() {
    this.previous = { center: this.center, zoom: this.zoom, layer: this.layer };
    this.survey = new Theater(this.g);
    this.layersOpen = false;
    this.layer = 'Political';
    this.surveyChange.emit(true);
    this.viewSurvey('Army span');
  }
  closeSurvey() {
    if (this.previous) {
      this.center = this.previous.center;
      this.zoom = this.previous.zoom;
      this.layer = this.previous.layer;
    }
    this.previous = undefined;
    this.survey = undefined;
    this.blocks = [];
    this.hover = undefined;
    this.surveyChange.emit(false);
    this.render();
  }
  viewSurvey(mode: View) {
    this.survey?.view(mode);
    this.fitSurvey();
  }
  fitSurvey() {
    this.hover = undefined;
    this.render();
    const data = this.survey;
    if (!data?.result) return;
    const forces = data.mode === 'Army span';
    const points = forces && data.sites.length ? data.sites : data.result.line;
    const xs = points.map((p) => p.x),
      ys = points.map((p) => p.y);
    const minX = Math.min(...xs),
      maxX = Math.max(...xs),
      minY = Math.min(...ys),
      maxY = Math.max(...ys);
    const small = this.width < 700;
    const top = forces ? (small ? 100 : 115) : 160,
      bottom = forces ? (small ? 215 : 175) : data.mode === 'Measure' ? 280 : 235;
    const factor = this.scale / this.zoom;
    const spaceX = Math.max(80, this.width - (small ? 130 : forces ? 310 : 220));
    const spaceY = Math.max(80, this.h - top - bottom);
    this.zoom = Math.min(
      14,
      spaceX / (Math.max(10, maxX - minX) * factor),
      spaceY / (Math.max(10, maxY - minY) * factor),
    );
    this.center = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 + (bottom - top) / 2 / this.scale };
  }
  @Input() code = 'HQ';
  @Input() preview: string[] = [];
  @Input() group = '';
  @Input() ring?: RingView;
  @Input() operation?: GrandOperation;

  readonly levels = levels;
  get echelon() {
    return zoomLevel(this.zoom);
  }
  private terrain?: Terrain;
  private markers: Marker[] = [];
  @Input({ required: true }) g!: Game;
  @Input({ required: true }) atlas!: Atlas;
  @Input() army?: Army;
  @Input() highlight = '';
  @Input() circle?: { at: string; range: number };
  @Input() targeting = false;
  @Input() hour = 0;
  @Input() revision = 0;
  @Input() panel = true;

  private geo?: Cartography;
  private base = document.createElement('canvas');
  private key = '';
  private observer?: ResizeObserver;
  private frame = 0;
  private animation = 0;
  private tokens: Token[] = [];
  private touches = new Map<number, Point>();
  private moved = false;
  private anchor = { x: 0, y: 0 };
  private center = { x: -195, y: 0 };
  private initial = true;
  private width = 1;
  private h = 1;
  private dpr = 1;
  private initGame?: Game;
  zoom = 2.85;
  layer: Layer = 'Political';
  layers: Layer[] = ['Political', 'Supply', 'Terrain', 'Recon', 'Resources', 'Weather'];
  readonly observed = observation;
  icons: Record<Layer, string> = {
    Political: 'Map',
    Supply: 'Route',
    Terrain: 'Mountain',
    Recon: 'Binoculars',
    Resources: 'Pickaxe',
    Weather: 'CloudSun',
  };
  layersOpen = false;
  hover?: { p: Province; a?: Army; x: number; y: number; marker?: Marker; altitude?: number };
  get scale() {
    return Math.max(0.135, Math.min(this.width / 7150, this.h / 4500)) * this.zoom;
  }
  get scaleLength() {
    return this.scale < 0.3
      ? 500
      : this.scale < 0.75
        ? 200
        : this.scale < 1.6
          ? 100
          : this.scale < 3
            ? 50
            : this.scale < 6
              ? 20
              : 10;
  }
  get canvas() {
    return this.field.nativeElement;
  }
  private screen = (p: Point) => ({
    x: (p.x - this.center.x) * this.scale + this.width / 2,
    y: (p.y - this.center.y) * this.scale + this.h / 2,
  });
  private world = (p: Point) => ({
    x: (p.x - this.width / 2) / this.scale + this.center.x,
    y: (p.y - this.h / 2) / this.scale + this.center.y,
  });
  ngAfterViewInit() {
    this.geo = new Cartography(this.atlas, () => this.refresh());
    if (this.atlas.detail) this.terrain = new Terrain(this.atlas.detail, () => this.refresh());
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(this.canvas);
    document.fonts.ready.then(() => this.refresh());
    queueMicrotask(() => this.resize());
    this.animation = window.setInterval(() => {
      if (this.g.armies.some((a) => !a.supply)) this.render();
    }, 120);
  }
  ngOnChanges() {
    if (
      this.hover?.a &&
      (this.g !== this.initGame ||
        !this.g.armies.includes(this.hover.a) ||
        this.hover.a.at !== this.hover.p.name ||
        !visible(this.g, this.hover.a))
    )
      this.hover = undefined;
    if (this.initGame !== this.g) {
      this.survey = undefined;
      this.previous = undefined;
      this.blocks = [];
      this.initGame = this.g;
      this.initial = true;
      this.key = '';
      this.layer = 'Political';
      if (this.geo) this.resize();
    }
    this.render();
  }
  ngOnDestroy() {
    this.observer?.disconnect();
    cancelAnimationFrame(this.frame);
    clearInterval(this.animation);
  }
  resize() {
    this.width = this.canvas.clientWidth;
    this.h = this.canvas.clientHeight;
    this.dpr = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = this.base.width = Math.round(this.width * this.dpr);
    this.canvas.height = this.base.height = Math.round(this.h * this.dpr);
    if (this.initial && this.width > 10) {
      this.initial = false;
      this.home();
    }
    if (this.survey) this.fitSurvey();
    this.refresh();
  }
  home() {
    this.zoom = this.width <= 720 ? 2.3 : 2.85;
    this.zoomChange.emit(this.zoom);
    if (this.g.player === 'DE' && !this.g.hour && this.width > 720) this.center = { x: -195, y: 0 };
    else this.focus(this.army?.at ?? this.g.countries[this.g.player].capital);
    this.render();
  }
  focus(key: string) {
    const p = this.g.land[key];
    if (!p) return;
    this.centerOn(p);
  }
  focusArmy(a: Army, panel = this.panel) {
    this.centerOn(position(this.g, a), panel);
  }
  fit(points: Point[], overview = false) {
    const xs = points.map((p) => p.x),
      ys = points.map((p) => p.y);
    const x = Math.min(...xs),
      y = Math.min(...ys);
    const w = Math.max(...xs) - x,
      h = Math.max(...ys) - y;
    const desktop = this.width > 720;
    const factor = this.scale / this.zoom;
    this.zoom = Math.max(
      1,
      Math.min(
        overview ? 14 : 16,
        (this.width - (desktop ? (overview ? 350 : 550) : 155)) / ((w + 25) * factor),
        (this.h * (overview ? 0.61 : desktop ? 0.66 : 0.31)) / ((h + 25) * factor),
      ),
    );
    this.zoomChange.emit(this.zoom);
    this.center = {
      x: x + w / 2 - (overview ? 0 : desktop ? 115 : -20) / this.scale,
      y: y + h / 2 + (overview ? 0 : desktop ? 28 : this.h * 0.24) / this.scale,
    };
    this.hover = undefined;
    this.render();
  }
  detail(level: Echelon, a = this.army) {
    this.zoom = detailZoom[level];
    this.zoomChange.emit(this.zoom);
    if (a) this.focusArmy(a, true);
    else this.render();
    this.hover = undefined;
  }
  private centerOn(p: Point, panel = this.panel) {
    const bottomSheet = panel && this.width <= 720 && this.h > 420;
    this.center = {
      x: p.x - (panel && !bottomSheet ? 138 : 0) / this.scale,
      y: p.y + (bottomSheet ? this.h * 0.285 - 20 : 0) / this.scale,
    };
    this.render();
  }
  pan(x: number, y: number) {
    this.center = {
      x: Math.min(4050, Math.max(-3100, this.center.x + x / this.scale)),
      y: Math.min(2470, Math.max(-2530, this.center.y + y / this.scale)),
    };
    this.render();
  }
  zoomBy(amount: number, anchor: Point = { x: this.width / 2, y: this.h / 2 }) {
    const before = this.world(anchor);
    this.zoom = Math.min(40, Math.max(this.survey ? 0.15 : 1, this.zoom * amount));
    if (!this.survey) this.zoomChange.emit(this.zoom);
    const after = this.world(anchor);
    this.pan((before.x - after.x) * this.scale, (before.y - after.y) * this.scale);
    this.hover = undefined;
  }
  refresh() {
    this.key = '';
    this.render();
  }
  render() {
    if (!this.geo || this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.draw();
    });
  }
  private draw() {
    const ctx = this.canvas.getContext('2d')!;
    if (!this.base.width || !this.base.height || !this.geo) return;
    const s = this.scale,
      d = this.dpr;
    const hash = [
      this.center.x,
      this.center.y,
      s,
      this.layer,
      this.layer === 'Recon'
        ? Object.values(this.g.land)
            .map((p) => observation(this.g, p))
            .join('|')
        : '',
      ...Object.values(this.g.land).map((p) => p.owner + (p.damage > 20 ? '!' : '')),
    ].join(',');
    const origin = this.screen({ x: 0, y: 0 });
    if (hash !== this.key) {
      this.key = hash;
      const bg = this.base.getContext('2d')!;
      bg.setTransform(s * d, 0, 0, s * d, origin.x * d, origin.y * d);
      this.geo.base(bg, this.g, s, this.layer);
      if (this.zoom >= 4 && this.width / s <= 1800 && this.h / s <= 1650)
        this.terrain?.draw(bg, this.g, s, this.layer, this.zoom);
      if (this.layer === 'Recon') {
        for (const p of Object.values(this.g.land)) {
          const source = observation(this.g, p);
          if (!source || source === 'Air patrol') {
            bg.fillStyle = source ? '#56e6c04a' : '#0c20366e';
            bg.fill(this.geo.paths[p.name], 'evenodd');
          }
        }
      }
      this.miniDraw();
    }
    ctx.resetTransform();
    ctx.drawImage(this.base, 0, 0);
    if (this.survey) {
      ctx.setTransform(d, 0, 0, d, 0, 0);
      this.tokens = [];
      this.markers = [];
      lettering(ctx, this.g, this.screen, this.zoom, []);
      this.blocks = drawTheater(ctx, this.survey, this.screen, this.width, this.h);
      return;
    }
    ctx.setTransform(s * d, 0, 0, s * d, origin.x * d, origin.y * d);
    if (this.highlight && this.geo.paths[this.highlight]) {
      const path = this.geo.paths[this.highlight];
      ctx.fillStyle = '#fff1a345';
      ctx.fill(path);
      ctx.lineWidth = 2 / s;
      ctx.strokeStyle = '#7c541e';
      ctx.stroke(path);
    }
    if (this.circle) {
      const p = this.g.land[this.circle.at];
      if (p) {
        ctx.beginPath();
        ctx.arc(p.x, p.y, this.circle.range, 0, Math.PI * 2);
        ctx.fillStyle = '#fff2a323';
        ctx.fill();
        ctx.strokeStyle = '#3b4e46';
        ctx.lineWidth = 2 / s;
        ctx.setLineDash([7 / s, 6 / s]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    if (this.ring) {
      ctx.save();
      for (const key of [...this.ring.inside, ...this.ring.objectives]) {
        const path = this.geo.paths[key];
        if (!path) continue;
        const objective = this.ring.objectives.includes(key);
        ctx.fillStyle = objective ? '#ffbc2e69' : '#bf322d70';
        ctx.fill(path, 'evenodd');
        ctx.strokeStyle = '#30251ade';
        ctx.lineWidth = 4 / s;
        ctx.stroke(path);
        ctx.strokeStyle = objective ? '#ffe3a1' : '#f68876';
        ctx.lineWidth = 2.4 / s;
        ctx.setLineDash(objective ? [8 / s, 4 / s] : []);
        ctx.stroke(path);
        ctx.setLineDash([]);
      }
      ctx.restore();
    }
    ctx.setTransform(d, 0, 0, d, 0, 0);
    const list = counters(this.g, this.screen, this.zoom, this.army);
    this.tokens = list;
    this.markers =
      this.targeting || this.group || this.ring || this.operation
        ? []
        : subcommands(
            list,
            this.zoom,
            this.code,
            this.panel && this.width <= 720
              ? Math.max(70, Math.min(105, (this.h * 0.43 - 116) / 1.65))
              : 126,
          );
    const occupied: Box[] = [
      ...list.map((t) => ({ ...t, h: t.h + (t.selected ? 50 : 6), w: t.w + 6 })),
      ...this.markers.map((m) => ({ ...m, h: m.h + 30 })),
    ];
    if (this.ring) {
      for (const key of this.ring.objectives)
        occupied.push({ ...this.screen(this.g.land[key]), w: 136, h: 48 });
      for (const path of this.ring.paths) {
        for (let i = 1; i < path.length; i++) {
          const points = centerline(this.g.land[path[i - 1]], this.g.land[path[i]]).map(
            this.screen,
          );
          drawLeg(ctx, points, '#274e68', 4, true);
        }
      }
    }
    const colors = ['#174d70', '#943a23', '#236348', '#634282'];
    if (this.operation) {
      for (const [axisIndex, axis] of this.operation.axes.entries()) {
        const color = colors[axisIndex % colors.length];
        for (let i = 1; i < axis.path.length; i++) {
          drawLeg(
            ctx,
            centerline(this.g.land[axis.path[i - 1]], this.g.land[axis.path[i]]).map(this.screen),
            color,
            4,
            true,
          );
        }
        for (const k of axis.stops) occupied.push({ ...this.screen(this.g.land[k]), w: 46, h: 46 });
      }
    }
    lettering(ctx, this.g, this.screen, this.zoom, occupied);
    if (this.zoom >= 4) this.terrain?.names(ctx, this.screen, this.zoom, occupied);
    const focused = this.group
      ? list.filter((t) => t.army.order?.schedule?.group === this.group)
      : list;
    if (!this.ring && !this.operation)
      vectors(ctx, this.g, focused, this.layer, this.screen, this.preview);
    annotations(ctx, this.g, this.screen, this.layer, this.zoom);
    drawTree(ctx, this.markers, list);
    for (const token of [...list].reverse()) {
      ctx.save();
      if (this.group && !focused.includes(token) && token.army.nation === this.g.player)
        ctx.globalAlpha = 0.53;
      drawCounter(
        ctx,
        token,
        this.g,
        this.layer,
        this.markers,
        !!this.group && focused.includes(token),
      );
      ctx.restore();
    }
    if (this.operation) {
      ctx.save();
      ctx.font = '600 13px "IBM Plex Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const repeated = new Map<string, number>();
      for (const [axisIndex, axis] of this.operation.axes.entries()) {
        for (const [phase, k] of axis.stops.entries()) {
          const offset = repeated.get(k) ?? 0;
          repeated.set(k, offset + 1);
          const p = this.screen(this.g.land[k]);
          const x = p.x + offset * 32,
            y = p.y - (list.some((t) => t.army.at === k) ? 45 : 0);
          ctx.beginPath();
          ctx.arc(x, y, 14, 0, Math.PI * 2);
          ctx.fillStyle = colors[axisIndex % colors.length];
          ctx.fill();
          ctx.strokeStyle = '#fff3cd';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.fillStyle = '#fff';
          ctx.fillText(String(phase + 1), x, y);
        }
      }
      ctx.restore();
    }
    if (this.ring) {
      ctx.save();
      ctx.font = '600 12px "IBM Plex Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const [i, key] of this.ring.objectives.entries()) {
        const { x, y } = this.screen(this.g.land[key]);
        const label = i + 1 + ' · ' + key;
        const width = ctx.measureText(label).width + 16;
        const top = y - (list.some((t) => t.army.at === key) ? 48 : 12);
        ctx.fillStyle = '#18232f';
        ctx.fillRect(x - width / 2, top, width, 24);
        ctx.lineWidth = 1.5;
        ctx.fillStyle = ctx.strokeStyle = '#f7d188';
        ctx.strokeRect(x - width / 2, top, width, 24);
        ctx.fillText(label, x, top + 12);
      }
      ctx.restore();
    }
  }
  private miniDraw() {
    const canvas = this.mini.nativeElement,
      ctx = canvas.getContext('2d')!;
    const s = canvas.width / 7150;
    ctx.setTransform(s, 0, 0, s, 3100 * s, 2530 * s);
    this.geo!.base(ctx, this.g, s, 'Political', true);
    const from = this.world({ x: 0, y: 0 });
    ctx.lineWidth = 3 / s;
    ctx.strokeStyle = '#ffdf96';
    ctx.fillStyle = '#ffdfa224';
    ctx.fillRect(from.x, from.y, this.width / this.scale, this.h / this.scale);
    ctx.strokeRect(from.x, from.y, this.width / this.scale, this.h / this.scale);
  }
  miniMove(e: PointerEvent) {
    if (e.type === 'pointermove' && !e.buttons) return;
    const rect = this.mini.nativeElement.getBoundingClientRect();
    this.center = {
      x: ((e.clientX - rect.left) / rect.width) * 7150 - 3100,
      y: ((e.clientY - rect.top) / rect.height) * 5000 - 2530,
    };
    this.render();
  }
  private locate(e: MouseEvent) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  private find(pos: Point) {
    if (this.survey?.mode === 'Army span') {
      const block = this.blocks.find(
        (b) => Math.abs(b.x - pos.x) <= b.w / 2 && Math.abs(b.y - pos.y) <= b.h / 2,
      );
      if (block) {
        const a = block.site.units[0];
        return { p: this.g.land[a.at], a, marker: undefined };
      }
    }
    const marker = this.markers.find(
      (m) => Math.abs(m.x - pos.x) <= m.w / 2 + 4 && Math.abs(m.y - pos.y) <= m.h / 2 + 6,
    );
    if (marker) return { p: this.g.land[marker.army.at], a: marker.army, marker };
    const token = this.tokens.find(
      (t) => Math.abs(t.x - pos.x) <= t.w / 2 + 4 && Math.abs(t.y - pos.y) <= t.h / 2 + 4,
    );
    if (token) return { p: this.g.land[token.army.at], a: token.army, marker: undefined };
    const world = this.world(pos),
      ctx = this.canvas.getContext('2d')!;
    ctx.save();
    ctx.resetTransform();
    const name = Object.keys(this.geo!.paths).find((k) =>
      ctx.isPointInPath(this.geo!.paths[k], world.x, world.y, 'evenodd'),
    );
    ctx.restore();
    return name
      ? {
          p: this.g.land[name],
          a: undefined,
          marker: undefined,
          altitude: this.terrain?.altitude(world),
        }
      : undefined;
  }
  down(e: PointerEvent) {
    if (e.button !== 0) return;
    this.canvas.setPointerCapture(e.pointerId);
    this.anchor = this.locate(e);
    this.touches.set(e.pointerId, this.anchor);
    this.moved = this.touches.size > 1;
    this.layersOpen = false;
    this.hover = undefined;
  }
  move(e: PointerEvent) {
    const p = this.locate(e),
      old = this.touches.get(e.pointerId);
    if (old) {
      if (this.touches.size === 2) {
        const other = Array.from(this.touches.values()).find((q) => q !== old)!;
        this.zoomBy(km(p, other) / Math.max(1, km(old, other)), {
          x: (p.x + other.x) / 2,
          y: (p.y + other.y) / 2,
        });
      } else if (this.moved || km(p, this.anchor) > 4) {
        this.moved = true;
        this.pan(old.x - p.x, old.y - p.y);
      }
      this.touches.set(e.pointerId, p);
    } else if (e.pointerType === 'mouse') {
      const hit = this.find(p);
      this.hover = hit && {
        ...hit,
        x: Math.min(this.width - 217, p.x + 18),
        y: p.y > this.h - 142 ? p.y - 128 : p.y + 21,
      };
    }
  }
  up(e: PointerEvent) {
    if (!this.touches.has(e.pointerId)) return;
    this.touches.delete(e.pointerId);
    if (!this.moved) this.select(e);
  }
  cancel(e: PointerEvent) {
    this.touches.delete(e.pointerId);
    this.moved = true;
  }
  select(e: MouseEvent) {
    e.preventDefault();
    const found = this.find(this.locate(e));
    if (this.survey) {
      if (e.type === 'contextmenu' || !found) return;
      this.survey.select(found.p);
      this.fitSurvey();
      return;
    }
    if (found?.marker && e.type !== 'contextmenu') {
      this.unitPicked.emit(found.marker.unit.code);
      this.hover = undefined;
      return;
    }
    if (found)
      this.pick.emit({ province: found.p, army: found.a, quick: e.type === 'contextmenu' });
    this.hover = undefined;
  }
  wheel(e: WheelEvent) {
    e.preventDefault();
    if (e.deltaY < 0 && !this.targeting && !this.survey) {
      const hit = this.find(this.locate(e));
      if (hit?.a?.nation === this.g.player && hit.a !== this.army)
        this.pick.emit({ province: hit.p, army: hit.a, quick: false });
      if (hit?.marker) this.unitPicked.emit(hit.marker.unit.code);
    }
    this.zoomBy(e.deltaY < 0 ? 1.16 : 1 / 1.16, this.locate(e));
  }
  drill(e: MouseEvent) {
    if (this.survey) return;
    const hit = this.find(this.locate(e));
    if (hit?.a?.nation !== this.g.player || this.targeting) return;
    if (hit.marker) this.unitPicked.emit(hit.marker.unit.code);
    this.detail(levels[Math.min(levels.indexOf(this.echelon) + 1, 3)], hit.a);
  }
}
