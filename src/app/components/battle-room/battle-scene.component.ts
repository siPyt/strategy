import {
  AfterViewInit,
  Component,
  ElementRef,
  HostListener,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  inject,
} from '@angular/core';
import { BattleSample, Terrain } from '../../models/game.types';
import { FieldIllustration } from './field-illustration';

@Component({
  selector: 'battle-scene',
  template:
    '<canvas #scene width="1440" height="720" role="img" [attr.aria-label]="\'Illustrated battlefield at \'+place+\', our forces on the left\'"></canvas>',
  styles: [':host,canvas{display:block;width:100%;height:100%}'],
})
export class BattleSceneComponent implements AfterViewInit, OnChanges, OnDestroy {
  @Input({ required: true }) place!: string;
  @Input({ required: true }) terrain!: Terrain;
  @Input({ required: true }) river!: boolean;
  @Input({ required: true }) sample!: BattleSample;
  @Input({ required: true }) attacking!: boolean;
  @Input({ required: true }) ended!: boolean;
  @ViewChild('scene') canvas!: ElementRef<HTMLCanvasElement>;
  private zone = inject(NgZone);
  private illustration?: FieldIllustration;
  private motion = matchMedia('(prefers-reduced-motion: reduce)');
  private frame = 0;
  private last = 0;
  sound = false;
  private ambience?: HTMLAudioElement;
  private cannon?: HTMLAudioElement;
  toggleSound() {
    if (this.sound) {
      this.silence();
      return;
    }
    this.ambience ??= new Audio('assets/battle/distant-front.mp3');
    this.cannon ??= new Audio('assets/battle/field-gun.mp3');
    this.ambience.loop = true;
    this.ambience.volume = 0.5;
    this.sound = true;
    this.ambience.play().catch(() => this.silence());
  }
  @HostListener('document:visibilitychange')
  background() {
    if (document.hidden) this.silence();
  }
  private silence() {
    this.ambience?.pause();
    this.cannon?.pause();
    this.sound = false;
  }
  ngAfterViewInit() {
    this.buildScene();
    this.motion.addEventListener('change', this.redraw);
    this.redraw();
  }
  private buildScene() {
    this.illustration = new FieldIllustration(
      this.canvas.nativeElement,
      this.place,
      this.terrain,
      this.river,
      this.attacking,
    );
  }
  ngOnChanges(changes: SimpleChanges) {
    if (!this.illustration) return;
    if (changes['attacking'] || changes['river'] || changes['terrain'] || changes['place'])
      this.buildScene();
    if (this.motion.matches) this.redraw();
  }
  private redraw = () => {
    cancelAnimationFrame(this.frame);
    this.illustration?.paint(this.sample, this.ended, 1.2);
    if (!this.motion.matches)
      this.zone.runOutsideAngular(() => (this.frame = requestAnimationFrame(this.animate)));
  };
  private animate = (ms: number) => {
    if (ms - this.last >= 1000 / 30 && !document.hidden) {
      // Match the left battery's recoil cycle. Keep the firing sample out
      // of the simulation clock and never queue missed salvos on tab return.
      if (this.sound && !this.ended && this.cannon && ms % 3100 < this.last % 3100) {
        this.cannon.volume = 0.32;
        this.cannon.currentTime = 0;
        this.cannon.play().catch(() => this.silence());
      }
      this.last = ms;
      this.illustration!.paint(this.sample, this.ended, ms / 1000);
    }
    this.frame = requestAnimationFrame(this.animate);
  };
  ngOnDestroy() {
    this.silence();
    cancelAnimationFrame(this.frame);
    this.motion.removeEventListener('change', this.redraw);
  }
}
