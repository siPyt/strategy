import { Component, Input, Output, EventEmitter, OnInit } from '@angular/core';
import {
  Army,
  Game,
  Province,
  armyOf,
  atWar,
  friendly,
  km,
  assemblyLimits,
} from '../../models/game.types';
import {
  Directive,
  Timetable,
  issueDirective,
  timetable,
  unavailable,
  reserveStatus,
  cancelDirective,
  allowSeparateAttacks,
} from '../../services/orders.service';
import { findFlankers } from '../../services/combat-advisor.service';
import { checkRoute } from '../../services/logistics.service';
import { fieldSupply } from '../../services/command.service';
import { Icon } from '../icon.component';
import { distanceText } from '../../services/geography.service';
import type { Locate } from './staff.component';

@Component({
  selector: 'battle-plans',
  imports: [Icon],
  templateUrl: './plans.component.html',
  styleUrl: './plans.component.scss',
})
export class PlansComponent implements OnInit {
  @Input({ required: true }) g!: Game;
  @Input() selected?: Army;
  @Input() targetFocus: string | Directive = '';
  @Output() changed = new EventEmitter<string>();
  @Output() locate = new EventEmitter<Locate>();
  draft: Directive = { target: '', columns: [], preparation: 0 };
  schedule?: Timetable;
  error = '';
  editing = false;
  readonly unavailable = unavailable;
  readonly fieldSupply = fieldSupply;
  readonly distanceText = distanceText;
  readonly reserveStatus = reserveStatus;
  readonly assemblyLimits = assemblyLimits;
  readonly round = Math.round;
  chooseTiming(value: string) {
    this.draft.waitForAll = assemblyLimits.find((h) => String(h) === value);
    this.refresh();
  }
  get timed() {
    const ids = new Set(this.draft.columns.filter((c) => c.release === 'Timed').map((c) => c.id));
    return this.forces.filter((a) => ids.has(a.id));
  }
  release(group: string) {
    allowSeparateAttacks(this.g, group);
    this.changed.emit('');
  }
  readonly count = (n: number) => n.toLocaleString('en-US');
  readonly date = (h: number) => new Date(Date.UTC(1939, 8, 1, 6 + h)).toUTCString().slice(5, 22);
  readonly delays = [0, 6, 12, 24, 48, 72, 168, 336, 720, 1440, 2160];
  readonly roles = { Timed: 'Timed arrival', Contact: 'On contact', Secured: 'After capture' };
  get forces() {
    return armyOf(this.g, this.g.player);
  }
  destinations: Province[][] = [];
  private listDestinations() {
    const places = Object.values(this.g.land).sort((a, b) => a.name.localeCompare(b.name));
    return [
      places.filter((p) => atWar(this.g, this.g.player, p.owner)),
      places.filter((p) => friendly(this.g, this.g.player, p.owner)),
    ];
  }
  get groups() {
    const plans = new Map<string, Army[]>();
    for (const a of this.forces) {
      const s = a.order?.schedule;
      if (!s) continue;
      if (!plans.has(s.group)) plans.set(s.group, []);
      plans.get(s.group)!.push(a);
    }
    return [...plans.values()];
  }
  get hostile() {
    return (
      !!this.g.land[this.draft.target] &&
      atWar(this.g, this.g.player, this.g.land[this.draft.target].owner)
    );
  }
  get hasTimed() {
    return this.draft.columns.some((c) => c.release === 'Timed');
  }
  ngOnInit() {
    this.destinations = this.listDestinations();
    if (typeof this.targetFocus !== 'string') {
      this.draft = structuredClone(this.targetFocus);
      this.editing = true;
      this.refresh();
    } else if (this.targetFocus && this.g.land[this.targetFocus]) {
      this.createFlankPlan(this.targetFocus);
    } else if (!this.groups.length) {
      this.create();
    }
  }
  private createFlankPlan(target: string) {
    const ready = this.forces.filter((a) => !unavailable(a));
    const lead = this.selected && ready.includes(this.selected) ? this.selected : ready[0];
    this.draft = { target, preparation: 0, columns: [] };
    this.editing = true;
    if (lead) {
      const mode = lead.armor ? 'Motorized' : 'March';
      const path = checkRoute(this.g, lead, target, mode);
      const approach = Array.isArray(path) ? (path.at(-2) ?? lead.at) : lead.at;
      this.draft.columns.push({ id: lead.id, mode, release: 'Timed' });
      for (const flanker of findFlankers(this.g, lead, target, approach).slice(0, 2)) {
        this.draft.columns.push({
          id: flanker.id,
          mode: flanker.armor ? 'Motorized' : 'March',
          release: 'Timed',
        });
      }
    }
    this.refresh();
  }
  create() {
    const ready = this.forces.filter((a) => !unavailable(a));
    const lead = this.selected && ready.includes(this.selected) ? this.selected : ready[0];
    const origin = this.g.land[lead?.at ?? this.g.countries[this.g.player].capital];
    const [opponents, secure] = this.destinations;
    const nearest = [...opponents, ...secure]
      .filter((p) => p !== origin && origin.links.includes(p.name))
      .sort(
        (a, b) =>
          Number(a.owner === this.g.player) - Number(b.owner === this.g.player) ||
          km(origin, a) - km(origin, b),
      )[0];
    this.draft = {
      target:
        lead?.order?.path.at(-1) ??
        nearest?.name ??
        opponents[0]?.name ??
        secure.find((p) => p !== origin)?.name ??
        '',
      preparation: 0,
      columns: [],
    };
    this.editing = true;
    if (lead) this.toggle(lead);
    else this.refresh();
  }
  assignment(a: Army) {
    return this.draft.columns.find((c) => c.id === a.id);
  }
  toggle(a: Army) {
    if (this.assignment(a)) this.draft.columns = this.draft.columns.filter((c) => c.id !== a.id);
    else
      this.draft.columns.push({
        id: a.id,
        mode: a.armor ? 'Motorized' : 'March',
        release: 'Timed',
      });
    this.refresh();
  }
  objective(key: string) {
    this.draft.target = key;
    this.draft.columns = this.draft.columns.filter(
      (c) => this.forces.find((a) => a.id === c.id)?.at !== key,
    );
    if (!this.hostile)
      for (const c of this.draft.columns) if (c.release === 'Secured') c.release = 'Contact';
    this.refresh();
  }
  refresh() {
    const timed = this.timed;
    if (!this.hostile || timed.length < 2) this.draft.waitForAll = undefined;
    if (!this.hostile || !timed.some((a) => a.id === this.draft.barrage))
      this.draft.barrage = undefined;
    const result = timetable(this.g, this.draft);
    this.schedule = typeof result === 'string' ? undefined : result;
    this.error = typeof result === 'string' ? result : '';
  }
  issue() {
    const error = issueDirective(this.g, this.draft);
    if (error) {
      this.error = error;
      return;
    }
    this.editing = false;
    this.changed.emit('');
  }
  cancel(a: Army) {
    cancelDirective(this.g, a.order!.schedule!.group);
    this.changed.emit('');
    if (!this.groups.length) this.create();
  }
  show(a: Army) {
    this.locate.emit({
      key: a.order!.path.at(-1)!,
      layer: 'Political',
      group: a.order!.schedule!.group,
    });
  }
}
