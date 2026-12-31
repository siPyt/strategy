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
import { Battle, BattleSample, Game } from '../../models/game.types';
import type { BattleTrial, TrialSide } from '../../services/battle-trial.service';
import {
  battleSamples,
  FieldDecision,
  fieldDecision,
  fieldForecast,
} from '../../services/battle-room.service';
import { Icon } from '../icon.component';
import { BattleSceneComponent } from './battle-scene.component';

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'battle-room',
  imports: [Icon, BattleSceneComponent],
  templateUrl: './battle-room.component.html',
  styleUrl: './battle-room.component.scss',
})
export class BattleRoomComponent implements OnChanges, AfterViewInit, OnDestroy {
  @Input({ required: true }) g!: Game;
  @Input({ required: true }) battle!: Battle;
  @Input({ required: true }) hour!: number;
  @Input() alert = '';
  @Input() trial?: BattleTrial;
  @Output() restart = new EventEmitter<TrialSide>();
  @Output() advance = new EventEmitter<number>();
  @Output() changed = new EventEmitter<void>();
  @Output() dismiss = new EventEmitter<'close' | 'report' | 'map'>();
  @ViewChild('room') room!: ElementRef<HTMLDialogElement>;
  @ViewChild(BattleSceneComponent) scene!: BattleSceneComponent;
  samples: BattleSample[] = [];
  index = 0;
  watching = false;
  pace = 3;
  replaying = false;
  confirmHalt = false;
  feedback = '';
  forecast?: ReturnType<typeof fieldForecast>;
  private timer?: number;
  private focus = '';
  readonly count = (n: number) => Math.round(n).toLocaleString('en-US');
  readonly date = (h: number) => new Date(Date.UTC(1939, 8, 1, 6 + h)).toUTCString().slice(5, 22);
  get frame() {
    return this.samples[this.index];
  }
  get latest() {
    return this.index === this.samples.length - 1;
  }
  get live() {
    return !this.finished && this.latest && !this.replaying;
  }
  get finished() {
    return !!this.trial?.result || this.battle.result !== 'Engaged';
  }
  get victory() {
    return this.trial ? this.trial.result === 'Objective secured' : this.battle.result === 'Won';
  }
  retry(swap = false) {
    if (!this.trial) return;
    this.pause();
    this.focus = this.feedback = '';
    this.confirmHalt = false;
    this.room.nativeElement.scrollTop = 0;
    this.restart.emit(swap ? (this.trial.side === 'DE' ? 'PL' : 'DE') : this.trial.side);
  }
  get own() {
    return this.battle.attacking ? this.frame.attack : this.frame.defense;
  }
  get enemy() {
    return this.battle.attacking ? this.frame.defense : this.frame.attack;
  }
  get share() {
    return this.battle.attacking ? this.frame.share : 100 - this.frame.share;
  }
  get losses() {
    return this.battle.attacking ? this.frame.attackers : this.frame.defenders;
  }
  get enemyLosses() {
    return this.battle.attacking ? this.frame.defenders : this.frame.attackers;
  }
  get firstShare() {
    return this.battle.attacking ? this.samples[0].share : 100 - this.samples[0].share;
  }
  get line() {
    const first = this.samples[0].hour;
    const duration = Math.max(1, this.samples.at(-1)!.hour - first);
    return this.samples
      .map(
        (p) =>
          ((p.hour - first) * 500) / duration +
          ',' +
          (this.battle.attacking ? 100 - p.share : p.share),
      )
      .join(' ');
  }
  get marker() {
    return (
      (100 * (this.frame.hour - this.battle.start)) /
      Math.max(1, this.battle.last - this.battle.start)
    );
  }
  side(own: boolean) {
    const ids = new Set(
      this.battle.forces
        .filter((f) => (f.attacking === this.battle.attacking) === own)
        .map((f) => f.nation),
    );
    return [...ids].map((id) => this.g.countries[id]?.name ?? id).join(' + ');
  }
  ngOnChanges() {
    if (this.finished && this.room) this.room.nativeElement.scrollTop = 0;
    this.samples = battleSamples(this.battle);
    this.index = this.samples.length - 1;
    if (this.alert || this.finished) this.watching = false;
    this.refresh();
  }
  ngAfterViewInit() {
    this.room.nativeElement.showModal();
    this.timer = window.setInterval(() => {
      if (document.hidden) {
        this.pause();
        return;
      }
      if (this.watching && this.live) this.advance.emit(this.pace);
      if (this.replaying) {
        this.index++;
        if (this.latest) this.pause();
      }
    }, 800);
  }
  ngOnDestroy() {
    clearInterval(this.timer);
    this.room.nativeElement.close();
  }
  private refresh() {
    this.forecast = this.finished ? undefined : fieldForecast(this.g, this.battle, this.focus);
    this.focus = this.forecast?.selected.id ?? '';
  }
  pause() {
    this.watching = this.replaying = false;
  }
  toggle() {
    this.confirmHalt = false;
    this.feedback = '';
    if (this.watching || this.replaying) {
      this.pause();
      return;
    }
    if (this.live) {
      this.watching = true;
      this.room.nativeElement.scrollTop = 0;
    } else if (this.samples.length > 1) {
      this.room.nativeElement.scrollTop = 0;
      if (this.latest) this.index = 0;
      this.replaying = true;
    }
  }
  seek(index: number) {
    this.pause();
    this.confirmHalt = false;
    this.feedback = '';
    this.index = Math.max(0, Math.min(index, this.samples.length - 1));
  }
  step(n: number) {
    this.pause();
    if (!this.live) return;
    this.feedback = '';
    this.confirmHalt = false;
    this.advance.emit(n);
  }
  select(id: string) {
    this.pause();
    this.focus = id;
    this.confirmHalt = false;
    this.feedback = '';
    this.refresh();
  }
  issue(order: FieldDecision) {
    this.pause();
    if (!this.live || !this.forecast) return;
    this.confirmHalt = false;
    const error = fieldDecision(this.g, this.battle, this.focus, order);
    this.feedback = error || this.g.log[0].message;
    this.refresh();
    if (!error) this.changed.emit();
  }
  keys(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    if (e.key === '.' || e.key === '>') {
      e.preventDefault();
      this.step(e.shiftKey ? 6 : 1);
    }
  }
}
