import { Component, EventEmitter, Input, Output } from '@angular/core';
import { Army, Battle, Game, Kit, Layer, armyOf, atWar, report } from '../../models/game.types';
import { directives, decisions, enact, kits, equipment } from '../../services/operations.service';
import {
  available,
  capacity,
  equipmentCapacity,
  commission,
  cancelBatch,
  resources,
  buildings,
} from '../../services/economy.service';
import { posture } from '../../services/planning.service';
import { observedLogistics } from '../../services/recon.service';
import { canInvade, occupationLeft, supplyBase } from '../../services/campaign-rules';
import { THEATERS, primaryTheater } from '../../services/theater-command.service';
import { attackShare } from '../../services/battle.service';
import { maritime, rationTime } from '../../services/logistics.service';
import { distanceText, supplyDistance } from '../../services/geography.service';
import { ObjectivesComponent, ObjectiveCommand } from './objectives.component';
import { Icon } from '../icon.component';
import { PlansComponent } from './plans.component';
import { EncirclementComponent } from './encirclement.component';
import type { RingView } from './encirclement.component';
import { GrandComponent, GrandView } from './grand.component';
import { CouncilComponent } from './council.component';
import { PowerComponent } from './power.component';
import type { GrandOperation } from '../../models/game.types';
import type { Directive } from '../../services/orders.service';

export type Desk =
  'Council' | 'Briefing' | 'Plans' | 'Battles' | 'Supply' | 'Production' | 'Intelligence';
export const desks: [Desk, string][] = [
  ['Briefing', 'BookOpen'],
  ['Plans', 'Compass'],
  ['Battles', 'Swords'],
  ['Supply', 'Route'],
  ['Production', 'Factory'],
  ['Intelligence', 'Binoculars'],
];
export interface Locate {
  key: string;
  layer: Layer;
  army?: Army;
  group?: string;
  ring?: RingView;
  grand?: GrandView;
  run?: GrandOperation;
  breakout?: 'March' | 'Breakout' | 'Motorized';
}

@Component({
  selector: 'battle-staff',
  imports: [
    Icon,
    ObjectivesComponent,
    PlansComponent,
    EncirclementComponent,
    GrandComponent,
    CouncilComponent,
    PowerComponent,
  ],
  templateUrl: './staff.component.html',
  styleUrl: './staff.component.scss',
})
export class StaffComponent {
  readonly observedLogistics = observedLogistics;
  @Input({ required: true }) g!: Game;
  @Input({ required: true }) active!: Desk;
  @Input() selectedArmy?: Army;
  @Input() councilPage = 0;
  @Input() councilSite = '';
  @Output() advance = new EventEmitter<void>();
  @Input() ringFocus?: RingView;
  @Input() grandFocus?: GrandView;
  @Input() objectiveFocus = '';
  @Input() revision = 0;
  @Output() objective = new EventEmitter<ObjectiveCommand>();
  @Input() planFocus?: Directive;
  strategic?: boolean;
  get grandOpen() {
    return (
      this.strategic ?? (!this.planFocus && (!!this.grandFocus || !!this.g.ops.operations?.length))
    );
  }
  @Output() dismiss = new EventEmitter<void>();
  @Output() viewBattle = new EventEmitter<Battle>();
  @Output() practiceBattle = new EventEmitter<void>();
  @Output() locate = new EventEmitter<Locate>();
  @Output() changed = new EventEmitter<string>();
  @Output() switch = new EventEmitter<Desk>();
  readonly desks = desks;
  readonly rationTime = rationTime;
  readonly canInvade = canInvade;
  readonly occupationLeft = occupationLeft;
  readonly supplyBase = supplyBase;
  readonly distanceText = distanceText;
  readonly supplyDistance = supplyDistance;
  readonly kits = kits;
  readonly gear = equipment;
  readonly buildings = buildings;
  readonly round = Math.round;
  readonly max = Math.max;
  readonly count = (n: number) => Math.round(n).toLocaleString('en-US');
  readonly resources = Object.entries(resources);
  readonly date = (h: number) => new Date(Date.UTC(1939, 8, 1, 6 + h)).toUTCString().slice(5, 22);
  @Input() selected = 0;
  hostileOnly = false;
  get ops() {
    return this.g.ops;
  }
  get c() {
    return this.g.countries[this.g.player];
  }
  get orders() {
    return directives[this.g.player];
  }
  get theaterStamp() {
    const ft = this.g.ops.focusTheater;
    return ft ? THEATERS[ft].short : THEATERS[primaryTheater(this.g)].short;
  }
  get plan() {
    return posture(this.g, this.c);
  }
  get pending() {
    return decisions(this.g);
  }
  get forces() {
    return armyOf(this.g, this.c.id).sort((a, b) => a.supply - b.supply);
  }
  get men() {
    return this.forces.reduce((s, a) => s + a.troops, 0);
  }
  get fighting() {
    return this.ops.battles.filter((b) => b.result === 'Engaged').length;
  }
  get current() {
    return this.ops.battles[this.selected];
  }
  get remaining() {
    return available(this.g, this.c);
  }
  get slots() {
    return Math.floor(equipmentCapacity(this.g, this.c) / 8);
  }
  get total() {
    return capacity(this.g, this.c);
  }
  get works() {
    return Object.values(this.g.land).filter((p) => p.works && p.owner === this.c.id);
  }
  get contacts() {
    return Object.values(this.ops.contacts)
      .filter((c) => !this.hostileOnly || this.enemy(c.nation))
      .sort((a, b) => b.hour - a.hour);
  }
  get recon() {
    return Object.entries(this.g.sightings).filter(([_, t]) => t > this.g.hour);
  }
  get commitments() {
    return Object.values(this.g.countries).filter((c) => this.c.wars.includes(c.id));
  }
  enemy(id: string) {
    return atWar(this.g, this.g.player, id);
  }
  go(key: string, layer: Layer = 'Political', army?: Army) {
    this.locate.emit({ key, layer, army });
  }
  flow(a: Army) {
    if (!a.chain.length) return 'Isolated';
    return a.chain.some((name, i) => i > 0 && !this.g.land[name].links.includes(a.chain[i - 1]))
      ? 'Convoy'
      : 'Overland';
  }
  choose(id: string, left: boolean) {
    this.changed.emit(enact(this.g, id, left));
  }
  make(k: Kit) {
    this.changed.emit(commission(this.g, k));
  }
  cancel(i: number) {
    cancelBatch(this.g, i);
    this.changed.emit('');
  }
  clearOrders() {
    let count = 0;
    for (const a of this.forces)
      if (a.order && !maritime(a.order.mode) && !a.fighting) {
        a.order = undefined;
        a.post = undefined;
        count++;
      }
    report(this.g, count + ' unengaged formations ordered to hold position.');
    this.changed.emit('');
  }
  get marching() {
    return this.forces.some((a) => a.order && !maritime(a.order.mode) && !a.fighting);
  }
  readonly share = attackShare;
  recent(b: Battle) {
    const latest = b.history.at(-1),
      previous = b.history.at(-2);
    return latest && previous
      ? {
          hours: latest.hour - previous.hour,
          attack: latest.attackers - previous.attackers,
          defense: latest.defenders - previous.defenders,
        }
      : undefined;
  }
  readonly sides = [true, false];
  participants(b: Battle, attacking: boolean) {
    return b.forces.filter((f) => f.attacking === attacking);
  }
  committed(b: Battle, attacking: boolean) {
    return this.participants(b, attacking).reduce((s, f) => s + f.committed, 0);
  }
  balanceLine(b: Battle) {
    const hours = Math.max(1, b.last - b.start);
    return b.history
      .map(
        (p) =>
          (((p.hour - b.start) * 300) / hours).toFixed(1) + ',' + (60 - 0.6 * p.share).toFixed(1),
      )
      .join(' ');
  }
  balance(key: string) {
    const k = key as keyof typeof this.c.stock;
    const v = this.c.daily[k],
      stock = this.c.stock[k];
    return (
      this.count(stock) +
      '  (' +
      (v > 0 ? '+' : '') +
      v.toFixed(1) +
      ')' +
      (v < 0 ? ' · ' + Math.ceil(stock / -v) + 'd' : '')
    );
  }
}
