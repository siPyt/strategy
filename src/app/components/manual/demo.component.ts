import {
  AfterViewInit,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  ViewChild,
  inject,
} from '@angular/core';
import { Icon } from '../icon.component';
import { DemoKind, DemoSpec, demoForTopic } from './demos';

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * clamp01(t);

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'manual-demo',
  imports: [Icon],
  template: `
    @if (demo; as d) {
      <section
        #root
        class="demo-player"
        [class.tall]="tall"
        aria-label="Animated tactical demonstration"
      >
        <div class="demo-top">
          <span class="badge">
            <i class="live-dot" [class.paused]="!playing"></i>
            <b>{{ d.badge.replace('Tactical Demo · ', 'Video Walkthrough · ') }}</b>
          </span>
          <span class="time">{{ timeLabel }}</span>
        </div>
        <div class="screen" (click)="toggle()">
          <canvas
            #stage
            role="img"
            [attr.aria-label]="d.badge + ' · ' + d.scenes[scene].label"
          ></canvas>
          @if (!playing) {
            <div class="paused-overlay" aria-hidden="true">
              <span><ico name="Play" /></span>
            </div>
          }
        </div>
        <div
          class="scrubber"
          role="progressbar"
          aria-label="Video timeline"
          [attr.aria-valuenow]="Math.round(totalProgress * 100)"
          aria-valuemin="0"
          aria-valuemax="100"
          (click)="scrub($event)"
        >
          <div class="track">
            <div class="fill" [style.width.%]="totalProgress * 100"></div>
          </div>
        </div>
        <div class="caption">{{ d.scenes[scene].caption }}</div>
        <div class="transport">
          <button
            class="play-btn"
            type="button"
            [attr.aria-label]="playing ? 'Pause demonstration' : 'Play demonstration'"
            (click)="toggle()"
          >
            <ico [name]="playing ? 'Pause' : 'Play'" />{{ playing ? 'Pause' : 'Play' }}
          </button>
          <button
            class="icon-btn"
            type="button"
            aria-label="Replay demonstration"
            title="Replay from start"
            (click)="replay()"
          >
            <ico name="RotateCcw" />
          </button>
          <div class="chapters" role="tablist" aria-label="Demonstration steps">
            @for (s of d.scenes; track s.label; let i = $index) {
              <button
                type="button"
                role="tab"
                [attr.aria-selected]="i === scene"
                [attr.aria-label]="'Demo step ' + s.label"
                [class.active]="i === scene"
                (click)="jump(i)"
              >
                <span>{{ s.label }}</span>
                <i
                  ><em [style.width.%]="i < scene ? 100 : i === scene ? progress * 100 : 0"></em
                ></i>
              </button>
            }
          </div>
        </div>
      </section>
    }
  `,
  styles: `
    .demo-player {
      margin: 8px 0 16px;
      background: #0b1620;
      border: 1px solid #8c785375;
      border-radius: 6px;
      overflow: hidden;
      box-shadow: 0 4px 16px #0006;
    }
    .demo-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      padding: 6px 12px;
      background: #132230;
      border-bottom: 1px solid #ffffff1a;
      font-size: 11px;
      letter-spacing: 0.8px;
      text-transform: uppercase;
      color: var(--gold);
      font-weight: 600;
    }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }
    .badge b {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: 600;
    }
    .live-dot {
      flex: none;
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #ff5d4d;
      box-shadow: 0 0 8px #ff5d4dcc;
    }
    .live-dot.paused {
      background: #e4c181;
      box-shadow: none;
    }
    .time {
      flex: none;
      color: #b7c6d2;
      font-variant-numeric: tabular-nums;
    }
    .screen {
      position: relative;
      cursor: pointer;
      background: #162430;
    }
    .paused-overlay {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      background: #09131c4d;
      pointer-events: none;
    }
    .paused-overlay span {
      width: 52px;
      height: 52px;
      border-radius: 50%;
      background: #12202de6;
      border: 2px solid var(--gold);
      color: var(--gold);
      display: grid;
      place-items: center;
      box-shadow: 0 4px 16px #0009;
    }
    .paused-overlay ico {
      width: 24px;
      height: 24px;
    }
    .scrubber {
      padding: 6px 12px;
      background: #0f1b27;
      border-top: 1px solid #ffffff17;
      cursor: pointer;
    }
    .scrubber .track {
      height: 5px;
      background: #ffffff21;
      border-radius: 3px;
      overflow: hidden;
    }
    .scrubber .fill {
      height: 100%;
      background: linear-gradient(90deg, #d8ad64, #ffe09e);
    }
    canvas {
      display: block;
      width: 100%;
      height: 232px;
    }
    .tall canvas {
      height: 272px;
    }
    .caption {
      padding: 7px 12px;
      background: #0d1823f2;
      border-top: 1px solid #ffffff17;
      color: #eef3f7;
      font-size: 12.5px;
      line-height: 1.45;
      min-height: 40px;
    }
    .transport {
      display: flex;
      align-items: center;
      gap: 6px;
      padding: 7px 10px;
      background: #111e2a;
      border-top: 1px solid #ffffff1a;
      flex-wrap: wrap;
    }
    .play-btn,
    .icon-btn {
      height: 32px;
      border-radius: 4px;
      border: 1px solid #ffffff2b;
      background: #1b2c3b;
      font-size: 12px;
      font-weight: 600;
      padding: 0 10px;
      gap: 5px;
      display: inline-flex;
      align-items: center;
    }
    .play-btn {
      background: #e0bf7e linear-gradient(#ecd299, #d5ad6c);
      border-color: #edce94;
      color: #172028;
    }
    .play-btn:hover {
      background: #f5d696 linear-gradient(#f9e0aa, #e0bb79);
      color: #111e29;
    }
    .play-btn ico,
    .icon-btn ico {
      width: 14px;
      height: 14px;
    }
    .chapters {
      display: flex;
      flex: 1;
      min-width: 180px;
      gap: 5px;
    }
    .chapters button {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      align-items: stretch;
      justify-content: center;
      gap: 4px;
      padding: 4px 7px;
      border-radius: 4px;
      border: 1px solid #ffffff21;
      background: #172634;
      font-size: 11px;
      color: #bfd0dc;
      text-align: left;
    }
    .chapters button.active {
      border-color: var(--gold);
      color: #fff5dc;
      background: #e3be781c;
    }
    .chapters span {
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      display: block;
    }
    .chapters i {
      display: block;
      height: 3px;
      background: #ffffff1c;
      border-radius: 2px;
      overflow: hidden;
    }
    .chapters em {
      display: block;
      height: 100%;
      background: var(--gold);
    }
    @media (max-width: 640px) {
      canvas {
        height: 188px;
      }
      .chapters {
        width: 100%;
        flex-basis: 100%;
      }
    }
  `,
})
export class ManualDemoComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) topicId!: string;
  @Input() tall = false;
  @Input() loop = true;
  @Output() ended = new EventEmitter<void>();
  @ViewChild('stage') stage?: ElementRef<HTMLCanvasElement>;
  @ViewChild('root') root?: ElementRef<HTMLElement>;
  private cdr = inject(ChangeDetectorRef);
  readonly Math = Math;
  demo?: DemoSpec;
  scene = 0;
  progress = 0;
  playing = true;
  private raf = 0;
  private lastTick = 0;
  private observer?: ResizeObserver;

  get sceneCount() {
    return this.demo?.scenes.length ?? 0;
  }

  get totalProgress() {
    if (!this.demo || !this.demo.scenes.length) return 0;
    return clamp01((this.scene + this.progress) / this.demo.scenes.length);
  }

  get timeLabel() {
    if (!this.demo) return '';
    const total = Math.round((this.demo.scenes.length * this.demo.durationMs) / 1000);
    const cur = Math.min(
      total,
      Math.round(((this.scene + this.progress) * this.demo.durationMs) / 1000),
    );
    const fmt = (s: number) => '0:' + String(s).padStart(2, '0');
    return `${fmt(cur)} / ${fmt(total)}`;
  }

  ngOnChanges() {
    const next = demoForTopic(this.topicId);
    this.demo = next;
    this.scene = 0;
    this.progress = 0;
    this.playing = true;
    this.lastTick = performance.now();
    queueMicrotask(() => {
      this.bindObserver();
      this.startLoop();
      this.draw();
    });
  }

  ngAfterViewInit() {
    this.bindObserver();
    this.startLoop();
    this.draw();
  }

  ngOnDestroy() {
    cancelAnimationFrame(this.raf);
    this.observer?.disconnect();
  }

  private bindObserver() {
    this.observer?.disconnect();
    const el = this.stage?.nativeElement;
    if (!el) return;
    this.observer = new ResizeObserver(() => this.draw());
    this.observer.observe(el);
  }

  toggle() {
    this.playing = !this.playing;
    if (this.playing) {
      this.lastTick = performance.now();
      this.startLoop();
    } else {
      cancelAnimationFrame(this.raf);
      this.draw();
    }
  }

  stop() {
    this.playing = false;
    cancelAnimationFrame(this.raf);
    this.scene = 0;
    this.progress = 0;
    this.draw();
    this.cdr.detectChanges();
  }

  replay() {
    this.scene = 0;
    this.progress = 0;
    this.playing = true;
    this.lastTick = performance.now();
    this.startLoop();
  }

  jump(index: number) {
    this.scene = index;
    this.progress = this.playing ? 0.18 : 0.68;
    this.lastTick = performance.now();
    this.draw();
  }

  watchStep(index: number) {
    if (!this.demo || !this.demo.scenes.length) return;
    this.scene = Math.max(0, Math.min(this.demo.scenes.length - 1, index));
    this.progress = 0.12;
    this.playing = true;
    this.lastTick = performance.now();
    this.startLoop();
    this.draw();
    this.root?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  scrub(event: MouseEvent) {
    if (!this.demo || !this.demo.scenes.length) return;
    const bar = event.currentTarget as HTMLElement;
    const rect = bar.getBoundingClientRect();
    const ratio = clamp01((event.clientX - rect.left) / Math.max(1, rect.width));
    const exact = ratio * this.demo.scenes.length;
    this.scene = Math.min(this.demo.scenes.length - 1, Math.floor(exact));
    this.progress = clamp01(exact - this.scene);
    this.lastTick = performance.now();
    this.draw();
  }

  private startLoop() {
    cancelAnimationFrame(this.raf);
    if (!this.playing || !this.demo) return;
    const step = (now: number) => {
      if (!this.playing || !this.demo) return;
      const dt = Math.min(80, Math.max(0, now - this.lastTick));
      this.lastTick = now;
      this.progress += dt / this.demo.durationMs;
      if (this.progress >= 1) {
        if (!this.loop && this.scene + 1 >= this.demo.scenes.length) {
          this.progress = 1;
          this.playing = false;
          this.draw();
          this.cdr.detectChanges();
          this.ended.emit();
          return;
        }
        this.progress = 0;
        this.scene = (this.scene + 1) % this.demo.scenes.length;
      }
      this.draw();
      this.cdr.detectChanges();
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }

  private draw() {
    const canvas = this.stage?.nativeElement;
    const d = this.demo;
    if (!canvas || !d) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(280, Math.round(rect.width || 540));
    const h = Math.max(160, Math.round(rect.height || 224));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const mapW = Math.round(w * 0.63);
    this.drawMapBackdrop(ctx, mapW, h, d.kind);
    this.drawScenario(ctx, mapW, h, d.kind, this.scene, this.progress);
    this.drawHudPanel(ctx, mapW, w - mapW, h, d, this.scene, this.progress);
    this.drawCursor(ctx, w, h, d.scenes[this.scene], this.progress);
  }

  private drawMapBackdrop(ctx: CanvasRenderingContext2D, w: number, h: number, kind: DemoKind) {
    const maritimeBg = kind === 'navy' || kind === 'straits';
    ctx.fillStyle = maritimeBg ? '#7d9cad' : '#d8cbb0';
    ctx.fillRect(0, 0, w, h);

    if (maritimeBg) {
      // Draw western & eastern landmasses around an ocean/strait theater.
      ctx.fillStyle = '#d4c6a9';
      ctx.strokeStyle = '#6f624c';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(w * 0.34, 0);
      ctx.lineTo(w * 0.28, h * 0.44);
      ctx.lineTo(w * 0.16, h * 0.56);
      ctx.lineTo(0, h * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(w, h * 0.18);
      ctx.lineTo(w * 0.72, h * 0.24);
      ctx.lineTo(w * 0.66, h * 0.54);
      ctx.lineTo(w * 0.76, h);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      // Subtle province borders & enemy territory shading on right side of map.
      ctx.fillStyle = '#c8a99b70';
      ctx.beginPath();
      ctx.moveTo(w * 0.52, 0);
      ctx.lineTo(w, 0);
      ctx.lineTo(w, h);
      ctx.lineTo(w * 0.47, h);
      ctx.lineTo(w * 0.56, h * 0.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#7e6f5766';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(w * 0.52, 0);
      ctx.lineTo(w * 0.56, h * 0.5);
      ctx.lineTo(w * 0.47, h);
      ctx.moveTo(0, h * 0.5);
      ctx.lineTo(w * 0.56, h * 0.5);
      ctx.moveTo(w * 0.56, h * 0.5);
      ctx.lineTo(w, h * 0.46);
      ctx.stroke();
    }

    // Fine tactical map graticule.
    ctx.strokeStyle = '#20303c18';
    ctx.lineWidth = 1;
    for (let x = 44; x < w; x += 44) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 44; y < h; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }

  private drawCounterBox(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    label: string,
    fill: string,
    morale = 92,
    armor = false,
    selected = false,
  ) {
    const cw = 48,
      ch = 28;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    if (selected) {
      ctx.strokeStyle = '#ffd97d';
      ctx.lineWidth = 2.6;
      ctx.strokeRect(-cw / 2 - 3, -ch / 2 - 3, cw + 6, ch + 6);
    }
    ctx.fillStyle = fill;
    ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
    ctx.strokeStyle = '#f5ecd8';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-cw / 2 + 1, -ch / 2 + 1, cw - 2, ch - 2);

    ctx.strokeStyle = '#fff8e7';
    ctx.lineWidth = 1.3;
    ctx.strokeRect(-cw / 2 + 4, -8, 17, 11);
    if (armor) {
      ctx.beginPath();
      ctx.ellipse(-cw / 2 + 12.5, -2.5, 6, 3.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-cw / 2 + 4, -8);
      ctx.lineTo(-cw / 2 + 21, 3);
      ctx.moveTo(-cw / 2 + 4, 3);
      ctx.lineTo(-cw / 2 + 21, -8);
      ctx.stroke();
    }
    ctx.fillStyle = '#fff8e7';
    ctx.font = '700 12px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 11, -2);

    ctx.fillStyle = '#141e24aa';
    ctx.fillRect(-cw / 2 + 4, ch / 2 - 6, cw - 8, 3);
    ctx.fillStyle = morale < 30 ? '#ff6955' : morale < 65 ? '#f0be63' : '#85d28a';
    ctx.fillRect(-cw / 2 + 4, ch / 2 - 6, (cw - 8) * clamp01(morale / 100), 3);
    ctx.restore();
  }

  private drawFleetChip(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    text: string,
    hostile = false,
  ) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.beginPath();
    ctx.roundRect(-27, -11, 54, 22, 4);
    ctx.fillStyle = hostile ? '#421a1c' : '#10283d';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = hostile ? '#f28c84' : '#8cc8ec';
    ctx.stroke();
    ctx.fillStyle = '#eff7fd';
    ctx.font = '600 10.5px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 0.5);
    ctx.restore();
  }

  private drawArrow(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    color: string,
    progress = 1,
    dashed = true,
  ) {
    const ex = lerp(x1, x2, progress),
      ey = lerp(y1, y2, progress);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(ex, ey);
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#fff5ddcc';
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.strokeStyle = color;
    if (dashed) ctx.setLineDash([7, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.translate(ex, ey);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.lineTo(-6, 6);
    ctx.lineTo(-4, 0);
    ctx.lineTo(-6, -6);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    ctx.restore();
  }

  private drawBattleHud(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    title: string,
    share: number,
  ) {
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y));
    ctx.beginPath();
    ctx.roundRect(-59, -15, 118, 30, 4);
    ctx.fillStyle = '#241414ee';
    ctx.fill();
    ctx.strokeStyle = '#ffa070';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#fff3dd';
    ctx.font = '600 10.5px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, 0, -3, 108);
    ctx.fillStyle = '#a83228';
    ctx.fillRect(-50, 6, 100, 4.5);
    ctx.fillStyle = '#7ecb89';
    ctx.fillRect(-50, 6, 100 * clamp01(share / 100), 4.5);
    ctx.restore();
  }

  private drawLabel(ctx: CanvasRenderingContext2D, x: number, y: number, text: string) {
    ctx.save();
    ctx.font = '600 10.5px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#2d2418';
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  private drawBurst(ctx: CanvasRenderingContext2D, x: number, y: number, pulse: number) {
    const r = 6 + (pulse % 1) * 18;
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 198, 92, ${1 - (pulse % 1)})`;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ff7b3d';
    ctx.fill();
    ctx.restore();
  }

  private drawScenario(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    kind: DemoKind,
    scene: number,
    t: number,
  ) {
    const after = clamp01((t - 0.28) / 0.55);
    switch (kind) {
      case 'setup': {
        if (scene < 2) {
          ctx.save();
          ctx.beginPath();
          ctx.roundRect(w * 0.1, h * 0.14, w * 0.8, h * 0.72, 6);
          ctx.fillStyle = '#14222ff2';
          ctx.fill();
          ctx.strokeStyle = '#e4c18199';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = '#e4c181';
          ctx.font = '600 10px "IBM Plex Sans", sans-serif';
          ctx.textAlign = 'left';
          ctx.fillText('CHOOSE NATION · 1 SEPTEMBER 1939', w * 0.16, h * 0.26);
          ctx.fillStyle = '#fff5e0';
          ctx.font = '700 15px "Barlow Condensed", sans-serif';
          ctx.fillText('✠  GERMANY · Berlin (1,652,000 in field)', w * 0.16, h * 0.41);
          ctx.fillStyle = '#8ad697';
          ctx.font = '600 11px "IBM Plex Sans", sans-serif';
          ctx.fillText('Difficulty: EASY   ·   Pace: LONG', w * 0.16, h * 0.55);
          ctx.fillStyle = scene === 1 ? '#ffd884' : '#b7c6d2';
          ctx.font = '500 10.5px "IBM Plex Sans", sans-serif';
          ctx.fillText('☐ Start with five invasion orders (Unchecked)', w * 0.16, h * 0.7);
          ctx.restore();
        } else {
          this.drawLabel(ctx, w * 0.5, h * 0.15, '01 SEP 1939 · 06:00 · PAUSED · BRIEFING');
          this.drawLabel(ctx, w * 0.24, h * 0.46, 'Breslau · 420k');
          this.drawLabel(ctx, w * 0.3, h * 0.88, 'Gleiwitz · 250k');
          this.drawLabel(ctx, w * 0.74, h * 0.65, 'Katowice');
          this.drawCounterBox(ctx, w * 0.24, h * 0.31, '31', '#34414a', 95, false, true);
          this.drawCounterBox(ctx, w * 0.3, h * 0.72, '18', '#34414a', 95, true, true);
          this.drawCounterBox(ctx, w * 0.74, h * 0.49, '12', '#ae4940', 88);
        }
        break;
      }
      case 'flank': {
        this.drawLabel(ctx, w * 0.22, h * 0.14, 'Küstrin');
        this.drawLabel(ctx, w * 0.22, h * 0.87, 'Breslau');
        this.drawLabel(ctx, w * 0.74, h * 0.61, 'Poznań · Hills');
        const foeX =
          scene === 2 && after > 0.65 ? lerp(w * 0.74, w * 0.93, (after - 0.65) * 3) : w * 0.74;
        const foeMorale =
          scene === 0 ? 92 : scene === 1 ? lerp(90, 58, after) : lerp(55, 12, after);
        if (scene === 2 && after > 0.65) {
          this.drawArrow(ctx, w * 0.74, h * 0.44, w * 0.94, h * 0.44, '#c7621f', 1, true);
        }
        this.drawArrow(
          ctx,
          w * 0.24,
          h * 0.68,
          w * 0.66,
          h * 0.48,
          '#a62e22',
          scene === 0 ? ease(t) : 1,
        );
        if (scene >= 1) {
          this.drawArrow(
            ctx,
            w * 0.24,
            h * 0.3,
            w * 0.66,
            h * 0.41,
            '#a62e22',
            scene === 1 ? after : 1,
          );
        }
        this.drawCounterBox(ctx, w * 0.22, h * 0.68, '31', '#34414a', 94, false, true);
        this.drawCounterBox(ctx, w * 0.22, h * 0.3, '18', '#34414a', 95, true, scene >= 1);
        this.drawCounterBox(ctx, foeX, h * 0.44, '13', '#ae4940', foeMorale);
        const share = scene === 0 ? 39 : scene === 1 ? lerp(39, 64, after) : lerp(64, 82, after);
        const tag = scene === 0 ? '⚔ 1 Front · 39%' : `⚔ 2 Fronts (+35%) · ${Math.round(share)}%`;
        this.drawBattleHud(ctx, w * 0.69, h * 0.2, tag, share);
        break;
      }
      case 'combined': {
        // Blue river down the middle + coastal sea corner for Battleship bombardment.
        ctx.strokeStyle = '#3d7ca6';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(w * 0.49, 0);
        ctx.bezierCurveTo(w * 0.44, h * 0.35, w * 0.55, h * 0.65, w * 0.48, h);
        ctx.stroke();
        ctx.fillStyle = '#7d9cad';
        ctx.beginPath();
        ctx.moveTo(w * 0.62, 0);
        ctx.lineTo(w, 0);
        ctx.lineTo(w, h * 0.26);
        ctx.closePath();
        ctx.fill();

        this.drawArrow(ctx, w * 0.22, h * 0.58, w * 0.66, h * 0.52, '#a62e22', 1);
        if (scene >= 1 && after > 0.1) {
          // Pontoon bridge icon over river + artillery shell bursts!
          ctx.fillStyle = '#ffd67a';
          ctx.fillRect(w * 0.45, h * 0.52, 16, 6);
          this.drawBurst(ctx, w * 0.72, h * 0.48, t * 3);
        }
        if (scene === 2) {
          this.drawFleetChip(ctx, w * 0.82, h * 0.14, '⚓ BB·3');
          this.drawArrow(ctx, w * 0.82, h * 0.19, w * 0.73, h * 0.45, '#1d5f87', after);
          this.drawBurst(ctx, w * 0.75, h * 0.54, t * 4 + 0.4);
        }
        this.drawCounterBox(ctx, w * 0.22, h * 0.58, '24', '#34414a', 95, true, true);
        const foeM = scene === 0 ? 94 : scene === 1 ? lerp(94, 62, after) : lerp(62, 18, after);
        this.drawCounterBox(ctx, w * 0.73, h * 0.52, '♜14', '#ae4940', foeM);
        const share = scene === 0 ? 41 : scene === 1 ? lerp(41, 63, after) : lerp(63, 79, after);
        this.drawBattleHud(
          ctx,
          w * 0.68,
          h * 0.82,
          scene === 0
            ? '⚔ River −22% · Fort'
            : scene === 1
              ? '⚔ Pontoon + Barrage'
              : '⚔ Combined 1.85:1',
          share,
        );
        break;
      }
      case 'move': {
        this.drawLabel(ctx, w * 0.18, h * 0.34, 'Motorized · 68 km/d');
        this.drawLabel(ctx, w * 0.18, h * 0.74, 'Foot March · 22 km/d');
        const truckP =
          scene === 0 ? 0.15 : scene === 1 ? lerp(0.15, 0.75, ease(t)) : lerp(0.75, 1, after);
        const footP =
          scene === 0 ? 0.15 : scene === 1 ? lerp(0.15, 0.38, ease(t)) : lerp(0.38, 0.58, after);
        this.drawArrow(ctx, w * 0.18, h * 0.44, w * 0.8, h * 0.44, '#a62e22', 1);
        this.drawArrow(ctx, w * 0.18, h * 0.82, w * 0.8, h * 0.82, '#355a70', 1);
        this.drawCounterBox(
          ctx,
          lerp(w * 0.18, w * 0.8, truckP),
          h * 0.44,
          '16',
          '#34414a',
          94,
          true,
          true,
        );
        this.drawCounterBox(ctx, lerp(w * 0.18, w * 0.8, footP), h * 0.82, '20', '#34414a', 92);
        this.drawLabel(
          ctx,
          w * 0.82,
          h * 0.28,
          scene === 2 && after > 0.6 ? 'Captured!' : 'Objective',
        );
        break;
      }
      case 'encircle': {
        // Gold pincer sectors top & bottom, red encircled pocket in the center!
        const closed = scene >= 2 || (scene === 1 && after > 0.7);
        ctx.save();
        ctx.beginPath();
        ctx.arc(w * 0.56, h * 0.5, 34, 0, Math.PI * 2);
        ctx.fillStyle = closed ? '#bf322d55' : '#ffbc2e33';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = closed ? '#e85d52' : '#eab64d';
        ctx.setLineDash([6, 4]);
        ctx.stroke();
        ctx.restore();

        this.drawLabel(ctx, w * 0.56, h * 0.2, 'Częstochowa');
        this.drawLabel(ctx, w * 0.56, h * 0.84, 'Kraków');
        const p = scene === 0 ? 0.1 : scene === 1 ? ease(after) : 1;
        this.drawArrow(ctx, w * 0.18, h * 0.28, w * 0.56, h * 0.26, '#a62e22', p);
        this.drawArrow(ctx, w * 0.18, h * 0.74, w * 0.56, h * 0.74, '#a62e22', p);
        this.drawCounterBox(
          ctx,
          lerp(w * 0.18, w * 0.56, p),
          h * 0.26,
          '28',
          '#34414a',
          95,
          false,
          true,
        );
        this.drawCounterBox(ctx, lerp(w * 0.18, w * 0.56, p), h * 0.74, '18', '#34414a', 95, true);
        const pocketM = scene < 2 ? 84 : lerp(84, 10, t);
        this.drawCounterBox(ctx, w * 0.56, h * 0.5, '12', '#ae4940', pocketM);
        if (closed) {
          this.drawBattleHud(
            ctx,
            w * 0.56,
            h * 0.5 - 32,
            scene === 2
              ? `CUT OFF · ${Math.max(0, Math.round(12 * (1 - t)))}d left`
              : 'RING CLOSED · 0% SUP',
            15,
          );
        }
        break;
      }
      case 'operations': {
        const p1 = scene === 0 ? 0 : scene === 1 ? ease(t) : 1;
        const p2 = scene === 2 ? ease(after) : 0;
        const fastP1 = scene === 1 ? clamp01((t - 0.35) / 0.65) : p1;
        this.drawArrow(ctx, w * 0.16, h * 0.32, w * 0.52, h * 0.32, '#174d70', 1);
        this.drawArrow(
          ctx,
          w * 0.52,
          h * 0.32,
          w * 0.84,
          h * 0.32,
          '#174d70',
          scene >= 2 ? 1 : 0.35,
        );
        this.drawArrow(ctx, w * 0.16, h * 0.7, w * 0.52, h * 0.7, '#943a23', 1);
        this.drawArrow(ctx, w * 0.52, h * 0.7, w * 0.84, h * 0.7, '#943a23', scene >= 2 ? 1 : 0.35);

        for (const [sx, sy, num] of [
          [w * 0.52, h * 0.32, '1'],
          [w * 0.84, h * 0.32, '2'],
          [w * 0.52, h * 0.7, '1'],
          [w * 0.84, h * 0.7, '2'],
        ] as const) {
          ctx.beginPath();
          ctx.arc(sx, sy - 22, 9, 0, Math.PI * 2);
          ctx.fillStyle = '#18232f';
          ctx.fill();
          ctx.strokeStyle = '#ffda87';
          ctx.stroke();
          ctx.fillStyle = '#ffda87';
          ctx.font = '700 10px "IBM Plex Sans"';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(num, sx, sy - 22);
        }

        const ax1 = scene < 2 ? lerp(w * 0.16, w * 0.52, p1) : lerp(w * 0.52, w * 0.84, p2);
        const ax2 = scene < 2 ? lerp(w * 0.16, w * 0.52, fastP1) : lerp(w * 0.52, w * 0.84, p2);
        this.drawCounterBox(ctx, ax1, h * 0.32, '31', '#34414a', 94, false, true);
        this.drawCounterBox(ctx, ax2, h * 0.7, '19', '#34414a', 96, true);
        break;
      }
      case 'front': {
        // Frontier line turns from dashed thin warning into solid fortified corps line!
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(w * 0.54, h * 0.12);
        ctx.lineTo(w * 0.54, h * 0.88);
        ctx.lineWidth = 4;
        ctx.strokeStyle = scene === 0 ? '#c94538' : '#2d6e4e';
        if (scene === 0) ctx.setLineDash([8, 6]);
        ctx.stroke();
        ctx.restore();

        const spread = scene === 0 ? 0 : scene === 1 ? ease(after) : 1;
        this.drawCounterBox(
          ctx,
          lerp(w * 0.25, w * 0.43, spread),
          h * 0.24,
          'I',
          '#34414a',
          95,
          false,
          true,
        );
        this.drawCounterBox(ctx, lerp(w * 0.25, w * 0.43, spread), h * 0.52, 'II', '#34414a', 95);
        this.drawCounterBox(ctx, lerp(w * 0.25, w * 0.43, spread), h * 0.8, 'III', '#34414a', 95);
        this.drawCounterBox(
          ctx,
          w * 0.74,
          h * 0.52,
          '18',
          '#ae4940',
          scene === 2 ? lerp(88, 45, t) : 90,
        );
        if (scene >= 1 && spread > 0.7) {
          this.drawLabel(
            ctx,
            w * 0.42,
            h * 0.11,
            `Dug in Lv.${scene === 2 ? 5 : 3} (+${scene === 2 ? 30 : 18}%)`,
          );
        }
        break;
      }
      case 'navy': {
        this.drawFleetChip(ctx, w * 0.22, h * 0.34, '⚓ CV·4');
        this.drawFleetChip(ctx, w * 0.78, h * 0.36, '⚓ BB·3', true);
        if (scene === 0) {
          // Carrier air strike arc across the ocean!
          this.drawArrow(ctx, w * 0.28, h * 0.32, w * 0.72, h * 0.35, '#d94832', ease(t));
          if (t > 0.55) this.drawBurst(ctx, w * 0.78, h * 0.36, t * 4);
        } else if (scene === 1) {
          // Convoy track + U-boat wolfpack vs ASW Destroyer escort!
          this.drawArrow(ctx, w * 0.2, h * 0.74, w * 0.78, h * 0.74, '#246b48', 1);
          this.drawFleetChip(ctx, w * 0.5, h * 0.62, '⚔ SS·3', true);
          const ddX = lerp(w * 0.2, w * 0.48, after);
          this.drawFleetChip(ctx, ddX, h * 0.78, '⚓ DD·3');
          if (after > 0.6) this.drawBurst(ctx, w * 0.5, h * 0.62, t * 4);
        } else {
          this.drawFleetChip(ctx, w * 0.56, h * 0.54, '⚓ BB·4');
          this.drawArrow(ctx, w * 0.56, h * 0.54, w * 0.75, h * 0.58, '#1e5f85', after);
          this.drawBurst(ctx, w * 0.78, h * 0.6, t * 3);
        }
        break;
      }
      case 'straits': {
        // Strait diamond in the narrows between the two continents!
        const closed = scene === 0 && t > 0.48;
        ctx.save();
        ctx.translate(w * 0.48, h * 0.48);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = closed ? '#b8322a' : '#e8c468';
        ctx.fillRect(-7, -7, 14, 14);
        ctx.strokeStyle = '#14202b';
        ctx.lineWidth = 2;
        ctx.strokeRect(-7, -7, 14, 14);
        ctx.restore();
        if (closed) {
          ctx.beginPath();
          ctx.arc(w * 0.48, h * 0.48, 15, 0, Math.PI * 2);
          ctx.strokeStyle = '#ff5c4d';
          ctx.lineWidth = 2.2;
          ctx.stroke();
        }
        this.drawLabel(ctx, w * 0.48, h * 0.31, closed ? 'Strait CLOSED' : 'Strait OPEN');
        if (!closed) {
          this.drawArrow(ctx, w * 0.16, h * 0.75, w * 0.82, h * 0.24, '#1e5f85', ease(t));
        } else {
          this.drawArrow(
            ctx,
            w * 0.16,
            h * 0.78,
            w * 0.55,
            h * 0.9,
            '#b5561e',
            ease((t - 0.48) * 2),
          );
        }
        if (scene >= 1) {
          this.drawFleetChip(ctx, w * 0.62, h * 0.64, '⚓ BB·3');
          this.drawCounterBox(
            ctx,
            lerp(w * 0.22, w * 0.76, scene === 1 ? after : 1),
            h * 0.42,
            '12',
            '#3d6784',
            94,
            false,
            true,
          );
        }
        break;
      }
      case 'air': {
        // Dashed air range circle + target reveal / bombing / fighter cover!
        ctx.save();
        ctx.beginPath();
        ctx.arc(w * 0.24, h * 0.54, w * 0.54, 0, Math.PI * 2);
        ctx.fillStyle = '#fff2a31c';
        ctx.fill();
        ctx.strokeStyle = '#3b5249';
        ctx.setLineDash([6, 5]);
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();

        this.drawLabel(ctx, w * 0.24, h * 0.74, '✈ Airbase Lv.II');
        this.drawCounterBox(ctx, w * 0.24, h * 0.54, '22', '#34414a', 95, false, true);
        this.drawArrow(ctx, w * 0.28, h * 0.5, w * 0.72, h * 0.46, '#27648c', ease(t));
        if (scene === 0 && t < 0.4) {
          this.drawBattleHud(ctx, w * 0.73, h * 0.46, '? Unobserved', 50);
        } else {
          this.drawCounterBox(
            ctx,
            w * 0.73,
            h * 0.46,
            '14',
            '#ae4940',
            scene === 1 ? lerp(90, 58, after) : 88,
          );
          if (scene === 1 && after > 0.3) this.drawBurst(ctx, w * 0.73, h * 0.46, t * 4);
          if (scene === 2) this.drawLabel(ctx, w * 0.26, h * 0.32, '✈ Air Cover +15%');
        }
        break;
      }
      case 'industry': {
        this.drawLabel(ctx, w * 0.28, h * 0.24, 'Capital · ▣ Depot · ✈ Airbase');
        this.drawCounterBox(ctx, w * 0.28, h * 0.48, '24', '#34414a', 94, false, scene === 0);
        if (scene >= 1) {
          this.drawCounterBox(
            ctx,
            w * 0.54,
            h * 0.48,
            '4',
            '#34414a',
            scene === 1 ? lerp(60, 82, after) : 92,
            false,
            scene === 1,
          );
          this.drawLabel(ctx, w * 0.54, h * 0.7, 'Reserve Corps 1 · 50k');
        }
        if (scene === 2) {
          this.drawCounterBox(
            ctx,
            w * 0.76,
            h * 0.48,
            lerp(12, 18, after).toFixed(0),
            '#34414a',
            lerp(64, 96, after),
            true,
            true,
          );
          this.drawLabel(ctx, w * 0.76, h * 0.7, '+30,000 Reinforced');
        }
        break;
      }
      case 'echelons': {
        this.drawCounterBox(ctx, w * 0.24, h * 0.5, 'HQ', '#34414a', 95, false, scene === 0);
        const fan = scene === 0 ? ease(t) : 1;
        const detached = scene >= 1 ? after : 0;
        for (const [idx, [lbl, arm, dy]] of [
          ['I', false, -46],
          ['7Pz', true, 0],
          ['II', false, 46],
        ].entries() as Iterable<[number, [string, boolean, number]]>) {
          const cx =
            idx === 1 && scene >= 1
              ? lerp(w * 0.52, w * 0.8, scene === 1 ? detached : 1)
              : lerp(w * 0.24, w * 0.52, fan);
          const cy = h * 0.5 + dy * fan;
          ctx.strokeStyle = '#1b3245aa';
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(w * 0.24, h * 0.5);
          ctx.lineTo(cx, cy);
          ctx.stroke();
          ctx.setLineDash([]);
          this.drawCounterBox(ctx, cx, cy, lbl, '#34414a', 94, arm, idx === 1 && scene >= 1);
        }
        break;
      }
      case 'morale': {
        const m = scene === 0 ? lerp(85, 24, t) : scene === 1 ? 24 : lerp(28, 88, t);
        const x = scene === 1 ? w * 0.34 : w * 0.38;
        if (scene === 0) this.drawArrow(ctx, x, h * 0.5, w * 0.72, h * 0.5, '#d13b28', 1);
        this.drawCounterBox(ctx, x, h * 0.5, '18', '#34414a', m, false, true);
        this.drawCounterBox(ctx, w * 0.74, h * 0.5, '26', '#ae4940', 92);
        this.drawBattleHud(
          ctx,
          w * 0.5,
          h * 0.22,
          scene === 0
            ? `Morale ${Math.round(m)}% · Outgunned`
            : scene === 1
              ? 'HALTED · Saved from rout!'
              : `Resting · Morale ${Math.round(m)}%`,
          scene === 0 ? 32 : 75,
        );
        break;
      }
      case 'campaign': {
        this.drawLabel(
          ctx,
          w * 0.5,
          h * 0.18,
          scene === 0
            ? '01 SEP 1939 · 06:00 · PAUSED'
            : scene === 1
              ? 'Staging Rights Secured'
              : 'Capital Occupied · Victory!',
        );
        const p = scene === 2 ? ease(t) : 0.45;
        this.drawArrow(ctx, w * 0.2, h * 0.38, w * 0.72, h * 0.48, '#a62e22', p);
        this.drawArrow(ctx, w * 0.2, h * 0.72, w * 0.72, h * 0.54, '#a62e22', p);
        this.drawCounterBox(ctx, w * 0.22, h * 0.38, '25', '#34414a', 95, true, true);
        this.drawCounterBox(ctx, w * 0.22, h * 0.72, '20', '#34414a', 94);
        this.drawCounterBox(
          ctx,
          w * 0.75,
          h * 0.5,
          '★',
          '#ae4940',
          scene === 2 ? lerp(70, 12, t) : 85,
        );
        break;
      }
    }
  }

  private drawHudPanel(
    ctx: CanvasRenderingContext2D,
    x0: number,
    pw: number,
    h: number,
    d: DemoSpec,
    scene: number,
    t: number,
  ) {
    ctx.fillStyle = '#111d29f6';
    ctx.fillRect(x0, 0, pw, h);
    ctx.strokeStyle = '#8b775280';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x0, 0);
    ctx.lineTo(x0, h);
    ctx.stroke();

    ctx.fillStyle = '#e7c37a';
    ctx.font = '600 10px "IBM Plex Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('COMMAND PANEL', x0 + 10, 18);

    const btnH = 30,
      gap = 10,
      top = 32;
    d.scenes.forEach((s, idx) => {
      const by = top + idx * (btnH + gap);
      const active = idx === scene;
      const clicked = active && t >= s.clickAt;
      ctx.beginPath();
      ctx.roundRect(x0 + 8, by, pw - 16, btnH, 4);
      ctx.fillStyle = clicked ? '#e3c07b' : active ? '#213649' : '#162635';
      ctx.fill();
      ctx.lineWidth = active ? 1.5 : 1;
      ctx.strokeStyle = clicked ? '#fff0c2' : active ? '#e3c07b' : '#ffffff24';
      ctx.stroke();

      ctx.fillStyle = clicked ? '#152028' : active ? '#fff4dc' : '#9fb1bf';
      ctx.font = `${clicked || active ? 600 : 500} 11px "IBM Plex Sans", sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText(s.uiButton, x0 + 15, by + btnH / 2, pw - 30);
    });

    // Bottom status readout inside simulated command panel.
    ctx.fillStyle = '#9db0bf';
    ctx.font = '500 10.5px "IBM Plex Sans", sans-serif';
    ctx.fillText(`Step ${scene + 1} of ${d.scenes.length}`, x0 + 10, h - 16);
  }

  private drawCursor(
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    s: DemoSpec['scenes'][number],
    t: number,
  ) {
    const moveT = ease(clamp01(t / Math.max(0.05, s.clickAt)));
    const cx = lerp(s.cursorFrom[0] * w, s.cursorTo[0] * w, moveT);
    const cy = lerp(s.cursorFrom[1] * h, s.cursorTo[1] * h, moveT);

    // Expanding gold click ripple when the cursor clicks the UI control!
    if (t >= s.clickAt && t <= s.clickAt + 0.34) {
      const p = (t - s.clickAt) / 0.34;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 4 + p * 20, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255, 218, 128, ${1 - p})`;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    }

    // Crisp pointer arrow cursor with dark outline.
    ctx.save();
    ctx.translate(cx, cy);
    const press = t >= s.clickAt && t < s.clickAt + 0.12 ? 0.86 : 1;
    ctx.scale(press, press);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 15);
    ctx.lineTo(4.2, 11.5);
    ctx.lineTo(7.5, 17.5);
    ctx.lineTo(10, 16.2);
    ctx.lineTo(6.8, 10.2);
    ctx.lineTo(11.5, 10.2);
    ctx.closePath();
    ctx.fillStyle = '#fffdf7';
    ctx.fill();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#101a24';
    ctx.stroke();
    ctx.restore();
  }
}
