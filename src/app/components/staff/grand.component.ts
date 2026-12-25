import { Component, Input, Output, EventEmitter, OnInit } from '@angular/core';
import { Army, Game, GrandOperation, armyOf, atWar, friendly, km } from '../../models/game.types';
import {
  GrandDraft,
  forecastOperation,
  issueOperation,
  phaseCount,
  resumeOperation,
  cancelOperation,
  assignedOperation,
} from '../../services/grand-operations.service';
import { unavailable } from '../../services/orders.service';
import { distanceText } from '../../services/geography.service';
import { Icon } from '../icon.component';
import type { Locate } from './staff.component';

export interface GrandView {
  op: GrandOperation;
  draft?: GrandDraft;
}
@Component({
  selector: 'battle-grand',
  imports: [Icon],
  templateUrl: './grand.component.html',
  styleUrl: './grand.component.scss',
})
export class GrandComponent implements OnInit {
  @Input({ required: true }) g!: Game;
  @Input() selected?: Army;
  @Input() view?: GrandView;
  @Output() locate = new EventEmitter<Locate>();
  @Output() changed = new EventEmitter<string>();
  draft: GrandDraft = { name: '', startDays: 7, restDays: 7, axes: [] };
  result?: Exclude<ReturnType<typeof forecastOperation>, string>;
  editing = false;
  error = '';
  days = [0, 1, 3, 7, 14, 21, 30, 45, 60, 90];
  destinations: string[][] = [];
  readonly phaseCount = phaseCount;
  readonly distance = distanceText;
  readonly count = (n: number) => n.toLocaleString('en-US');
  readonly date = (hour: number) =>
    new Date(Date.UTC(1939, 8, 1, 6 + hour)).toUTCString().slice(5, 22);
  get ready() {
    return armyOf(this.g, this.g.player).filter(
      (a) => !a.order && !unavailable(a) && !assignedOperation(this.g, a.id),
    );
  }
  get next() {
    return this.ready.find((a) => !this.draft.axes.some((axis) => axis.id === a.id));
  }
  get operations() {
    return this.g.ops.operations ?? [];
  }
  ngOnInit() {
    const places = Object.keys(this.g.land).sort((a, b) => a.localeCompare(b));
    this.destinations = [
      places.filter((k) => atWar(this.g, this.g.player, this.g.land[k].owner)),
      places.filter((k) => friendly(this.g, this.g.player, this.g.land[k].owner)),
    ];
    if (this.view?.draft) {
      this.draft = this.view.draft;
      this.editing = true;
      this.preview();
    } else if (!this.operations.length) this.create();
  }
  create() {
    this.editing = true;
    this.draft = { name: '', startDays: 7, restDays: 7, axes: [] };
    this.add(this.ready.find((a) => a === this.selected) ?? this.next);
    if (!this.draft.axes.length) this.preview();
  }
  add(a = this.next) {
    if (!a) return;
    const near = this.g.land[a.at];
    const choices = this.destinations[0].length ? this.destinations[0] : this.destinations[1];
    const capitals = choices.filter((k) => this.g.countries[this.g.land[k].owner].capital === k);
    const objective = [...capitals, ...choices]
      .filter((k) => k !== a.at)
      .sort((k, l) => {
        const score = (key: string) =>
          km(near, this.g.land[key]) + (capitals.includes(key) ? 0 : 450);
        return score(k) - score(l);
      })[0];
    this.draft.axes.push({
      id: a.id,
      via: '',
      objective: objective ?? '',
      mode: a.armor ? 'Motorized' : 'March',
    });
    this.preview();
  }
  remove(index: number) {
    this.draft.axes.splice(index, 1);
    this.preview();
  }
  stop(index: number, via: boolean, value: string) {
    if (via) this.draft.axes[index].via = value;
    else this.draft.axes[index].objective = value;
    this.preview();
  }
  select(index: number, id: string) {
    const row = this.draft.axes[index];
    row.id = id;
    row.mode = this.ready.find((a) => a.id === id)?.armor ? 'Motorized' : 'March';
    this.preview();
  }
  busy(id: string, index: number) {
    return this.draft.axes.some((axis, i) => axis.id === id && i !== index);
  }
  preview() {
    const f = forecastOperation(this.g, this.draft);
    this.result = typeof f === 'string' ? undefined : f;
    this.error = typeof f === 'string' ? f : '';
  }
  issue() {
    this.error = issueOperation(this.g, this.draft);
    if (!this.error) {
      this.editing = false;
      this.changed.emit(this.operations[0].name + ' issued.');
    }
  }
  map(op: GrandOperation) {
    if (this.editing) op.name = this.draft.name.trim() || 'Advance on ' + op.axes[0].objective;
    this.locate.emit({
      key: op.axes[0].objective,
      layer: 'Political',
      grand: { op, draft: this.editing ? this.draft : undefined },
    });
  }
  run(op: GrandOperation) {
    this.locate.emit({ key: op.axes[0].objective, layer: 'Political', run: op });
  }
  resume(op: GrandOperation) {
    resumeOperation(this.g, op);
    this.changed.emit(this.g.log[0].message);
  }
  cancel(op: GrandOperation) {
    cancelOperation(this.g, op);
    this.changed.emit(this.g.log[0].message);
  }
  status(id: string) {
    const a = armyOf(this.g, this.g.player).find((a) => a.id === id);
    if (!a) return 'Missing';
    const state = a.fighting
      ? 'In combat'
      : a.order?.schedule?.waiting
        ? 'Staging'
        : a.order
          ? 'Moving'
          : 'Holding';
    return state + ' at ' + a.at + ' · ' + a.supply + '% supply';
  }
}
