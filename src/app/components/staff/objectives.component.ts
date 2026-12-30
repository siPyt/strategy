import {
  afterNextRender,
  Component,
  ElementRef,
  EventEmitter,
  inject,
  Injector,
  Input,
  OnChanges,
  Output,
} from '@angular/core';
import { Game } from '../../models/game.types';
import type { Directive } from '../../services/orders.service';
import { Objective, ObjectiveSector, objectives } from '../../services/operations.service';
import {
  ObjectiveApproach,
  ObjectiveOptions,
  objectiveOptions,
} from '../../services/objective-orders.service';
import { Icon } from '../icon.component';

type Destination =
  NonNullable<Objective['action'] | ObjectiveSector['action']> | 'Province' | 'Diplomacy';
export type ObjectiveCommand =
  | { kind: 'track'; goal?: Objective }
  | { kind: 'plan'; draft: Directive }
  | { kind: 'preview'; approach: ObjectiveApproach; place: string }
  | { kind: 'open'; destination: Destination; place: string };

@Component({
  selector: 'campaign-objectives',
  imports: [Icon],
  templateUrl: './objectives.component.html',
  styleUrl: './objectives.component.scss',
})
export class ObjectivesComponent implements OnChanges {
  @Input({ required: true }) g!: Game;
  @Input() revision = 0;
  @Input() focus = '';
  @Output() command = new EventEmitter<ObjectiveCommand>();
  goals: Objective[] = [];
  selected?: Objective;
  sector?: ObjectiveSector;
  options?: ObjectiveOptions;
  readonly date = (hour: number) =>
    new Date(Date.UTC(1939, 8, 1, 6 + hour)).toUTCString().slice(5, 16);

  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly injector = inject(Injector);
  ngOnChanges() {
    // A cabinet decision or a stand-down can change the available forces
    // while the briefing is open and the simulation clock is paused.
    const goals = objectives(this.g);
    this.goals = goals;
    const tracked = goals.find((o) => o.id === this.g.ops.tracked?.id);
    const previous = goals.find((o) => o.id === this.selected?.id);
    this.select(
      previous ?? tracked ?? goals.find((o) => o.progress < o.goal) ?? goals[0],
      this.sector?.place ?? this.focus,
    );
  }
  select(goal: Objective, place = '') {
    this.selected = goal === this.selected ? undefined : goal;
    const sectors = this.selected?.sectors ?? [];
    this.inspect(
      sectors.find((s) => s.place === place) ?? sectors.find((s) => !s.done) ?? sectors[0],
    );
    if (this.selected && goal !== this.goals[0]) {
      afterNextRender(
        () =>
          this.host.nativeElement.querySelector('.expanded')?.scrollIntoView({ block: 'nearest' }),
        { injector: this.injector },
      );
    }
  }
  inspect(sector?: ObjectiveSector) {
    this.sector = sector;
    this.options =
      sector && !sector.action && !sector.done ? objectiveOptions(this.g, sector.place) : undefined;
  }
  open(destination: Destination) {
    this.command.emit({ kind: 'open', destination, place: this.sector?.place ?? '' });
  }
}
