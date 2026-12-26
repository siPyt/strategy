import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  ChangeDetectionStrategy,
} from '@angular/core';
import { DrillOrder } from '../../models/field-drills';
import { DrillTarget, FieldDrill, duration, medalFor } from '../../services/drill.service';
import { Icon } from '../icon.component';

@Component({
  selector: 'field-drill',
  imports: [Icon],
  changeDetection: ChangeDetectionStrategy.Eager,
  templateUrl: './drill.component.html',
  styleUrl: './drill.component.scss',
})
export class DrillComponent {
  @Input({ required: true }) run!: FieldDrill;
  @Input() record?: string;
  @Input() recoverable = true;
  @Output() review = new EventEmitter<DrillOrder>();
  @Output() pause = new EventEmitter<void>();
  @Output() retry = new EventEmitter<void>();
  @Output() browse = new EventEmitter<void>();
  @Output() leave = new EventEmitter<void>();
  @ViewChild('modal') modal!: ElementRef<HTMLDialogElement>;
  readonly duration = duration;
  readonly medals = ['Gold', 'Silver', 'Bronze'];
  readonly goals = {
    Secure: 'Hold with a supplied, stationary force',
    'Dig in': 'Reach entrenchment 2 with supply',
    Strike: 'Hit the harbor with carrier aircraft',
    Rebase: 'Establish a fleet base here',
    Patrol: 'Keep a fleet on patrol here',
    Bombard: 'Shell the coast at the daily update',
  };

  get opened() {
    return this.modal.nativeElement.open;
  }
  get remaining() {
    return this.run.deadline - this.run.game.hour;
  }
  get completed() {
    return this.run.targets.filter((t) => t.done).length;
  }
  get medal() {
    return medalFor(this.run.battle.id, this.run.game.hour);
  }
  get won() {
    return this.run.result && this.medals.includes(this.run.result);
  }
  get feedback() {
    const run = this.run;
    if (!this.won) return run.plan.advice;
    const [first, last] = [...run.targets].sort((a, b) => a.metAt! - b.metAt!);
    const gap = last.metAt! - first.metAt!;
    const timing = gap
      ? 'You completed the second objective ' + duration(gap) + ' after the first.'
      : 'You completed both objectives in the same hour.';
    if (run.result === 'Gold')
      return timing + ' You beat the final deadline by ' + duration(this.remaining) + '.';
    const next = run.result === 'Silver' ? 0 : 1;
    return (
      timing +
      ' Finish ' +
      duration(run.game.hour - run.plan.days[next] * 24) +
      ' sooner for ' +
      this.medals[next] +
      '.'
    );
  }
  open() {
    this.pause.emit();
    this.modal.nativeElement.showModal();
    this.modal.nativeElement.scrollTop = 0;
  }

  status({ order, done }: DrillTarget) {
    if (done) return 'Complete';
    if (this.run.result) return 'Missed';
    const { game } = this.run;
    if ('mode' in order) {
      const unit = game.armies.find((a) => a.id === order.unit);
      if (unit?.order?.path.at(-1) === order.place) return unit.fighting ? 'In battle' : 'Moving';
      if (unit?.at === order.place) {
        if (!unit.supply) return 'Isolated';
        if (order.kind === 'Dig in') return unit.dug ? 'Digging in' : 'Dig in now';
      }
    } else {
      const fleet = game.fleets.find((f) => f.id === order.unit);
      if (fleet?.target === order.place && fleet.mission === order.kind) return 'At sea';
      if (fleet?.at === order.place && fleet.mission === 'Bombard') return 'On station';
    }
    return order.kind;
  }
}
