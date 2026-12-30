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
import { Army, Atlas, Fleet, Game, Layer, Point, Province, span } from '../../models/game.types';
import { WORLD, project, unitsPerKm, unwrapLine, wrapX } from '../../models/world';
import { Icon } from '../icon.component';
import { Box, Cartography, lettering, overlaps } from './cartography';
import {
  BattleToken,
  FleetToken,
  Token,
  battleMarkers,
  counters,
  drawBattleMarker,
  drawCounter,
  drawFleet,
  drawFleetTracks,
  drawLeg,
  drawRetreat,
  targetMarkers,
  targetPlace,
  MapTarget,
  fleetCounters,
  vectors,
  annotations,
  hit,
} from './counters';
import { readFront, FrontMap, drawFront, drawHistory, drawLastRoad } from './front-lines';
import { Terrain } from './terrain';
import { drawTree, subcommands, Marker, branch } from './subcommands';
import { detailZoom, levels, zoomLevel } from '../../services/formations.service';
import { legLine, miles, position, centerline } from '../../services/geography.service';
import type { ManeuverAxis } from '../../services/maneuvers.service';
import { Theater, View } from './theater';
import { Block, drawTheater } from './draw-theater';
import { visible, observation } from '../../services/recon.service';
import { Echelon } from '../../models/game.types';
import type { DrillTarget } from '../../services/drill.service';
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
  @Output() pick = new EventEmitter<{
    province: Province;
    army?: Army;
    fleet?: Fleet;
    battle?: string;
    quick: boolean;
    shift?: boolean;
  }>();
  @Output() unitPicked = new EventEmitter<string>();
  @Output() targetPicked = new EventEmitter<DrillTarget>();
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
    const points = unwrapLine(forces && data.sites.length ? data.sites : data.result.line);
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
  @Input() maneuverAxes: ManeuverAxis[] = [];
  @Input() strikeIds: string[] = [];
  @Input() targets?: MapTarget[];
  @Output() objectivePicked = new EventEmitter<string>();
  private targetLabels: ReturnType<typeof targetMarkers> = [];
  @Input() group = '';
  @Input() ring?: RingView;
  @Input() operation?: GrandOperation;
  @Input() line?: string[];
  @Input() choosingLine = false;
  @Input() inspecting = false;
  private front?: FrontMap;
  private readonly reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  readonly levels = levels;
  get echelon() {
    return zoomLevel(this.zoom);
  }
  private terrain?: Terrain;
  private markers: Marker[] = [];
  @Input({ required: true }) g!: Game;
  @Input({ required: true }) atlas!: Atlas;
  @Input() army?: Army;
  @Input() fleet?: Fleet;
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
  private fleetTokens: FleetToken[] = [];
  private battleTokens: BattleToken[] = [];
  private replays = new Map<Army, number>();
  private touches = new Map<number, Point>();
  private moved = false;
  private anchor = { x: 0, y: 0 };
  private center = project(10.2, 51);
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
  hover?: {
    p: Province;
    a?: Army;
    f?: Fleet;
    x: number;
    y: number;
    marker?: Marker;
    altitude?: number;
  };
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
      if (
        !this.reduceMotion.matches &&
        !this.survey &&
        this.g.armies.some((a) => (!a.supply || a.fighting) && visible(this.g, a))
      )
        this.render();
    }, 120);
  }
  ngOnChanges() {
    this.front = undefined;
    if (
      this.hover?.a &&
      (this.g !== this.initGame ||
        !this.g.armies.includes(this.hover.a) ||
        this.hover.a.at !== this.hover.p.name ||
        !visible(this.g, this.hover.a))
    )
      this.hover = undefined;
    if (this.initGame !== this.g) {
      this.replays.clear();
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
    if (this.g.player === 'DE' && !this.g.hour && this.width > 720) this.center = project(10.2, 51);
    else this.focus(this.army?.at ?? this.g.countries[this.g.player].capital);
    this.render();
  }
  focus(key: string, panel = this.panel) {
    const p = this.g.land[key];
    if (!p) return;
    this.centerOn(p, panel);
  }
  focusArmy(a: Army, panel = this.panel) {
    this.centerOn(position(this.g, a), panel);
  }
  replayRetreat(a: Army, focus?: 'overview' | 'panel') {
    if (!a.rout || a.nation !== this.g.player) return;
    if (focus) {
      this.layer = 'Political';
      this.fit(
        a.rout.path.map((k) => this.g.land[k]),
        focus === 'overview',
        7,
      );
    }
    if (!this.reduceMotion.matches) this.replays.set(a, performance.now());
    this.render();
  }
  // Keep room for the command strip, counters and objective labels. Island
  // objectives may span the Pacific, including the map's wrap seam.
  fitObjectives(places: string[]) {
    const points = unwrapLine(places.map((place) => this.g.land[place]));
    const xs = points.map((p) => p.x),
      ys = points.map((p) => p.y);
    const left = Math.min(...xs),
      right = Math.max(...xs);
    const top = Math.min(...ys),
      bottom = Math.max(...ys);
    const factor = this.scale / this.zoom;
    const mobile = this.width <= 720;
    this.zoom = Math.max(
      0.28,
      Math.min(
        3.9,
        Math.max(90, this.width - (mobile ? 220 : 440)) / ((right - left + 25) * factor),
        Math.max(80, this.h - (mobile ? 390 : 360)) / ((bottom - top + 25) * factor),
      ),
    );
    this.center = {
      x: (left + right) / 2 + (mobile ? 16 : 0) / this.scale,
      y: (top + bottom) / 2 - (mobile ? 40 : 0) / this.scale,
    };
    this.hover = undefined;
    this.zoomChange.emit(this.zoom);
    this.render();
  }
  fitRoute(points: Point[]) {
    // Match the 68% order sheet on phones. Reserve room for both counters
    // and their labels in the unobstructed part of the map.
    const sheet = this.width <= 720 && this.h > 420 ? 0.68 : 0;
    this.fit(points, false, 16, sheet);
  }
  fit(points: Point[], overview = false, ceiling = 16, sheet = 0) {
    points = unwrapLine(points);
    const xs = points.map((p) => p.x),
      ys = points.map((p) => p.y);
    const x = Math.min(...xs),
      y = Math.min(...ys);
    const w = Math.max(...xs) - x,
      h = Math.max(...ys) - y;
    const desktop = this.width > 720;
    const factor = this.scale / this.zoom;
    const available = sheet
      ? Math.max(60, this.h * (1 - sheet) - 100)
      : this.h * (overview ? 0.61 : desktop ? 0.66 : 0.31);
    this.zoom = Math.max(
      1,
      Math.min(
        ceiling,
        overview ? 14 : 16,
        (this.width - (desktop ? (overview ? 350 : 550) : 155)) / ((w + 25) * factor),
        available / ((h + 25) * factor),
      ),
    );
    this.zoomChange.emit(this.zoom);
    this.center = {
      x: x + w / 2 - (overview ? 0 : desktop ? 115 : -20) / this.scale,
      y:
        y +
        h / 2 +
        (overview ? 0 : desktop ? 28 : this.h * (sheet ? sheet / 2 : 0.24)) / this.scale,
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
    // East and west wrap around the globe. North and south stop at the map edge.
    this.center = {
      x: wrapX(this.center.x + x / this.scale),
      y: Math.min(WORLD.bottom, Math.max(WORLD.top, this.center.y + y / this.scale)),
    };
    this.render();
  }
  zoomBy(
    amount: number,
    anchor: Point = {
      x: this.width / 2 + (this.panel && this.width > 720 && !this.survey ? 138 : 0),
      y: this.h / 2 - (this.panel && this.width <= 720 && !this.survey ? this.h * 0.285 - 20 : 0),
    },
  ) {
    const before = this.world(anchor);
    this.zoom = Math.min(40, Math.max(this.survey ? 0.12 : 0.28, this.zoom * amount));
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
    const copies = this.copies();
    if (hash !== this.key) {
      this.key = hash;
      const bg = this.base.getContext('2d')!;
      bg.setTransform(s * d, 0, 0, s * d, origin.x * d, origin.y * d);
      this.geo.base(bg, this.g, s, this.layer, false, copies);
      for (const offset of copies) {
        bg.save();
        bg.translate(offset, 0);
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
        bg.restore();
      }
      this.miniDraw();
    }
    ctx.resetTransform();
    ctx.drawImage(this.base, 0, 0);
    this.tokens = [];
    this.fleetTokens = [];
    this.battleTokens = [];
    this.markers = [];
    this.postLabels = [];
    this.targetLabels = [];
    const front = (this.front ??= readFront(this.g, this.army));
    const home = this.center;
    // Draw every overlay once for each visible copy of the world.
    try {
      for (const offset of copies) {
        this.center = { x: home.x - offset, y: home.y };
        if (this.survey) {
          ctx.setTransform(d, 0, 0, d, 0, 0);
          lettering(ctx, this.g, this.screen, this.zoom, []);
          if (!offset) this.blocks = drawTheater(ctx, this.survey, this.screen, this.width, this.h);
        } else this.overlay(ctx, front, s, d);
      }
    } finally {
      this.center = home;
    }
  }
  // World offsets whose copy of the map is on screen, the primary copy first.
  private copies() {
    const left = this.world({ x: 0, y: 0 }).x,
      right = this.world({ x: this.width, y: 0 }).x;
    return [0, -WORLD.width, WORLD.width].filter(
      (o) => !o || (WORLD.left + o < right && WORLD.left + WORLD.width + o > left),
    );
  }
  private overlay(ctx: CanvasRenderingContext2D, front: FrontMap, s: number, d: number) {
    if (!this.geo) return;
    const origin = this.screen({ x: 0, y: 0 });
    ctx.setTransform(s * d, 0, 0, s * d, origin.x * d, origin.y * d);
    if (this.line) {
      for (const key of this.line) {
        const path = this.geo.paths[key];
        ctx.fillStyle = '#efbc4647';
        ctx.fill(path, 'evenodd');
        ctx.lineWidth = 3 / s;
        ctx.strokeStyle = '#80511b';
        ctx.stroke(path);
        ctx.lineWidth = 1.6 / s;
        ctx.strokeStyle = '#ffe69c';
        ctx.stroke(path);
      }
    }
    drawFront(ctx, this.g, front, s, !this.reduceMotion.matches, this.layer === 'Recon');
    const hq = this.g.countries[this.g.player].headquarters;
    if (hq && !this.operation && !this.ring && !this.line && this.layer === 'Supply') {
      ctx.save();
      for (const key of [hq.at, ...this.g.land[hq.at].links]) {
        const path = this.geo.paths[key];
        if (!path) continue;
        ctx.fillStyle = key === hq.at ? '#ffcd6380' : '#ffcd6326';
        ctx.fill(path, 'evenodd');
        ctx.lineWidth = (key === hq.at ? 3 : 1.4) / s;
        ctx.setLineDash(key === hq.at ? [] : [6 / s, 4 / s]);
        ctx.strokeStyle = '#674920';
        ctx.stroke(path);
      }
      ctx.restore();
    }
    if (this.layer === 'Supply' && !this.operation && !this.ring && !this.line) {
      ctx.save();
      const express = this.g.countries[this.g.player].express;
      if (express) {
        for (const k of express.path) {
          const shape = this.geo.paths[k];
          if (!shape) continue;
          const dump = k === express.path.at(-1);
          ctx.fillStyle = express.blocked ? '#b3443355' : '#15847550';
          ctx.fill(shape, 'evenodd');
          ctx.lineWidth = (dump ? 3.2 : 1.8) / s;
          ctx.strokeStyle = express.blocked ? '#a43226' : '#084f49';
          ctx.stroke(shape);
        }
      }
      for (const a of this.g.armies) {
        if (a.nation !== this.g.player || !a.watch) continue;
        ctx.strokeStyle = '#193c73';
        ctx.lineWidth = 3 / s;
        ctx.setLineDash([7 / s, 4 / s]);
        ctx.stroke(this.geo.paths[a.watch.sector]);
      }
      ctx.restore();
    }
    if (this.targets && !this.ring && !this.operation && !this.line) {
      ctx.save();
      const marked = new Set<string>();
      for (const target of this.targets) {
        const place = targetPlace(target);
        if (marked.has(place)) continue;
        marked.add(place);
        const secured =
          target.done && this.targets.every((t) => targetPlace(t) !== place || t.done);
        const path = this.geo.paths[place];
        ctx.fillStyle = secured ? '#68bf9859' : '#ffca4861';
        ctx.fill(path, 'evenodd');
        ctx.strokeStyle = '#172735';
        ctx.lineWidth = 3.6 / s;
        ctx.stroke(path);
        ctx.strokeStyle = secured ? '#a2f3c7' : '#ffdb75';
        ctx.lineWidth = 1.9 / s;
        ctx.stroke(path);
      }
      ctx.restore();
    }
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
        ctx.arc(p.x, p.y, this.circle.range * unitsPerKm(p), 0, Math.PI * 2);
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
    const planning = !!(
      this.ring ||
      this.operation ||
      this.group ||
      this.line ||
      this.preview.length ||
      this.maneuverAxes.length
    );
    if (!planning && this.layer === 'Political') drawHistory(ctx, this.g, this.screen);
    const list = counters(this.g, this.screen, this.zoom, this.army, front, planning && !this.line);
    this.tokens.push(...list);
    const markers =
      this.targeting || this.group || this.ring || this.operation || !this.inspecting
        ? []
        : subcommands(
            list,
            this.zoom,
            this.code,
            this.panel && this.width <= 720
              ? Math.max(70, Math.min(105, (this.h * 0.43 - 116) / 1.65))
              : 126,
          );
    this.markers.push(...markers);
    const occupied: Box[] = [
      ...list.map((t) => ({ ...t, h: t.h + (t.selected ? 60 : 12), w: t.w + 10 })),
      ...markers.map((m) => ({ ...m, h: m.h + 30 })),
    ];
    if (this.line)
      for (const k of this.line) occupied.push({ ...this.screen(this.g.land[k]), w: 130, h: 64 });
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
    if (this.maneuverAxes.length && !this.ring) {
      for (const axis of this.maneuverAxes) {
        if (axis.path.length < 2) continue;
        if (axis.kind === 'air') {
          const a = this.g.land[axis.path[0]],
            b = this.g.land[axis.path[1]];
          if (!a || !b) continue;
          const pa = this.screen(a),
            pb = this.screen(b);
          ctx.save();
          ctx.strokeStyle = axis.color;
          ctx.lineWidth = 3;
          ctx.setLineDash([5, 6]);
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y);
          ctx.lineTo(pb.x, pb.y);
          ctx.stroke();
          ctx.restore();
          continue;
        }
        for (let i = 1; i < axis.path.length; i++) {
          const from = this.g.land[axis.path[i - 1]],
            to = this.g.land[axis.path[i]];
          if (!from || !to) continue;
          drawLeg(
            ctx,
            legLine(this.g, this.g.player, from, to).map(this.screen),
            axis.color,
            4.5,
            true,
          );
        }
      }
    }
    const focused = this.group
      ? list.filter((t) => t.army.order?.schedule?.group === this.group)
      : list;
    if (!this.ring && !this.operation && (!this.line || this.army?.front))
      vectors(ctx, this.g, focused, this.layer, this.screen, this.preview);
    if (!planning && !this.inspecting) drawFleetTracks(ctx, this.g, this.screen, this.fleet);
    if (!planning && this.army && (this.layer === 'Political' || this.layer === 'Supply'))
      drawLastRoad(ctx, this.g, this.army, front, this.screen);
    const fleets =
      planning || this.inspecting || this.choosingLine
        ? []
        : fleetCounters(this.g, this.screen, this.zoom, occupied, this.fleet);
    this.fleetTokens.push(...fleets);
    const clashes =
      planning || this.inspecting || this.choosingLine
        ? []
        : battleMarkers(this.g, this.screen, occupied);
    this.battleTokens.push(...clashes);
    if (this.targets && !planning && !this.inspecting && !this.targeting)
      this.targetLabels.push(
        ...targetMarkers(ctx, this.g, this.targets, this.screen, occupied, this.width, this.h),
      );
    annotations(ctx, this.g, this.screen, this.layer, this.zoom, occupied);
    if ((!planning || this.army?.front) && this.zoom >= 4) {
      ctx.save();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = '#1b3245c4';
      ctx.setLineDash([5, 4]);
      for (const t of list) {
        if (!t.army.attachment || t.army.nation !== this.g.player) continue;
        const parent = list.find((b) => b.army.id === t.army.attachment?.parent);
        if (!parent || (!parent.selected && !t.selected) || t.army.order) continue;
        ctx.beginPath();
        ctx.moveTo(parent.x, parent.y);
        ctx.lineTo(t.x, t.y);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (!this.choosingLine) {
      ctx.save();
      for (const token of list) {
        const edge = token.anchor?.at;
        if (!edge || span(token, edge) < Math.max(token.w, token.h) * 0.85) continue;
        ctx.beginPath();
        ctx.moveTo(token.x, token.y);
        ctx.lineTo(edge.x, edge.y);
        ctx.strokeStyle = '#f7e8c5cf';
        ctx.lineWidth = 3.4;
        ctx.stroke();
        ctx.strokeStyle = '#393632';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
      ctx.restore();
    }
    for (const [unit, start] of this.replays)
      if (!unit.rout || performance.now() - start >= 2100 || this.reduceMotion.matches)
        this.replays.delete(unit);
    if (!planning && !this.inspecting) {
      for (const t of list) {
        if (t.army.nation !== this.g.player || !t.army.rout) continue;
        const time = this.replays.get(t.army);
        if (time !== undefined || this.layer === 'Political')
          drawRetreat(
            ctx,
            this.g,
            t,
            this.screen,
            time === undefined ? 1 : (performance.now() - time) / 2100,
          );
      }
      if (this.replays.size) this.render();
    }
    drawTree(ctx, markers, list);
    for (const token of [...list].reverse()) {
      ctx.save();
      if (this.choosingLine) ctx.globalAlpha = 0.32;
      if (this.group && !focused.includes(token) && token.army.nation === this.g.player)
        ctx.globalAlpha = 0.53;
      drawCounter(
        ctx,
        token,
        this.g,
        this.layer,
        markers,
        (!!this.group && focused.includes(token)) || this.strikeIds.includes(token.army.id),
      );
      ctx.restore();
    }
    for (const ft of fleets) drawFleet(ctx, ft, this.g);
    for (const clash of clashes) drawBattleMarker(ctx, clash);
    if (this.line) {
      ctx.save();
      ctx.font = '600 12px "IBM Plex Sans"';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const placed: Box[] = [];
      for (const [i, k] of this.line.entries()) {
        const point = this.screen(this.g.land[k]);
        const label = (this.choosingLine ? '' : i + 1 + ' · ') + k;
        const box = { ...point, w: ctx.measureText(label).width + 14, h: 24 };
        const base = point.y - (this.choosingLine ? 0 : 49);
        for (let n = 0; n < 12; n++) {
          box.y = base + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 27;
          if (box.y < 16 || (this.panel && this.width <= 720 && box.y > this.h * 0.43 - 16))
            continue;
          if (
            !placed.some((b) => overlaps(b, box)) &&
            (this.choosingLine || !list.some((b) => overlaps(b, box)))
          )
            break;
        }
        placed.push(box);
        ctx.strokeStyle = '#6e481a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(point.x, point.y);
        ctx.lineTo(box.x, box.y);
        ctx.stroke();
        ctx.fillStyle = '#18232f';
        ctx.fillRect(box.x - box.w / 2, box.y - 12, box.w, 24);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = ctx.fillStyle = '#ffda87';
        ctx.strokeRect(box.x - box.w / 2, box.y - 12, box.w, 24);
        ctx.fillText(label, box.x, box.y);
      }
      this.postLabels.push(...placed);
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
    const s = canvas.width / WORLD.width;
    ctx.setTransform(s, 0, 0, s, -WORLD.left * s, -WORLD.top * s);
    this.geo!.base(ctx, this.g, s, 'Political', true);
    const from = this.world({ x: 0, y: 0 });
    ctx.lineWidth = 3 / s;
    ctx.strokeStyle = '#ffdf96';
    ctx.fillStyle = '#ffdfa224';
    for (const offset of [0, -WORLD.width, WORLD.width]) {
      ctx.fillRect(from.x + offset, from.y, this.width / this.scale, this.h / this.scale);
      ctx.strokeRect(from.x + offset, from.y, this.width / this.scale, this.h / this.scale);
    }
  }
  miniMove(e: PointerEvent) {
    if (e.type === 'pointermove' && !e.buttons) return;
    const rect = this.mini.nativeElement.getBoundingClientRect();
    this.center = {
      x: ((e.clientX - rect.left) / rect.width) * WORLD.width + WORLD.left,
      y: ((e.clientY - rect.top) / rect.height) * WORLD.height + WORLD.top,
    };
    this.render();
  }
  private locate(e: MouseEvent) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }
  private postLabels: Box[] = [];
  private find(pos: Point) {
    if (this.choosingLine && this.line) {
      const i = this.postLabels.findIndex(
        (b) => Math.abs(pos.x - b.x) < b.w / 2 && Math.abs(pos.y - b.y) < 14,
      );
      if (i >= 0 && this.line[i])
        return { p: this.g.land[this.line[i]], a: undefined, marker: undefined };
    }
    if (this.survey?.mode === 'Army span') {
      const block = this.blocks.find(
        (b) => Math.abs(b.x - pos.x) <= b.w / 2 && Math.abs(b.y - pos.y) <= b.h / 2,
      );
      if (block) {
        const a = block.site.units[0];
        return { p: this.g.land[a.at], a, marker: undefined };
      }
    }
    const clash =
      !this.choosingLine &&
      !this.inspecting &&
      !this.targeting &&
      this.battleTokens.find(
        (t) => Math.abs(pos.x - t.x) <= t.w / 2 + 2 && Math.abs(pos.y - t.y) <= t.h / 2 + 2,
      );
    if (clash)
      return {
        p: this.g.land[clash.battle.place],
        a: undefined,
        battle: clash.battle.place,
        marker: undefined,
      };
    const marker = this.markers.find(
      (m) => Math.abs(m.x - pos.x) <= m.w / 2 + 4 && Math.abs(m.y - pos.y) <= m.h / 2 + 6,
    );
    if (marker) return { p: this.g.land[marker.army.at], a: marker.army, marker };
    const token = !this.choosingLine && this.tokens.find((t) => hit(t, pos));
    if (token) return { p: this.g.land[token.army.at], a: token.army, marker: undefined };
    const naval =
      !this.choosingLine &&
      !this.inspecting &&
      this.fleetTokens.find(
        (t) => Math.abs(pos.x - t.x) <= t.w / 2 + 3 && Math.abs(pos.y - t.y) <= t.h / 2 + 3,
      );
    if (naval)
      return { p: this.g.land[naval.fleet.at], a: undefined, f: naval.fleet, marker: undefined };
    const world = this.world(pos),
      ctx = this.canvas.getContext('2d')!;
    world.x = wrapX(world.x);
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
        this.zoomBy(span(p, other) / Math.max(1, span(old, other)), {
          x: (p.x + other.x) / 2,
          y: (p.y + other.y) / 2,
        });
      } else if (this.moved || span(p, this.anchor) > 4) {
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
    const pos = this.locate(e);
    const label = this.targetLabels.find(
      (b) => Math.abs(b.x - pos.x) <= b.w / 2 && Math.abs(b.y - pos.y) <= b.h / 2,
    );
    if (label && !this.targeting && e.type !== 'contextmenu') {
      this.hover = undefined;
      if ('order' in label.target) this.targetPicked.emit(label.target);
      else this.objectivePicked.emit(label.target.place);
      return;
    }
    const found = this.find(pos);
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
    if (
      found?.a &&
      !this.targeting &&
      e.type !== 'contextmenu' &&
      this.tokens.some((t) => t.army === found.a && t.members)
    ) {
      this.pick.emit({ province: found.p, army: found.a, quick: false });
      this.detail('Corps', found.a);
      return;
    }
    if (found)
      this.pick.emit({
        province: found.p,
        army: found.a,
        fleet: found.f,
        battle: found.battle,
        quick: e.type === 'contextmenu',
        shift: e.shiftKey,
      });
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
