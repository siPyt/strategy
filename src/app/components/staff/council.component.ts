import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { Army, Armament, Game, Priority, armyOf, atWar } from '../../models/game.types';
import {
  canTransfer,
  exchangeCommand,
  armaments,
  priorities,
  commandProfile,
  weaponName,
} from '../../services/command.service';
import {
  deployHQ,
  withdrawHQ,
  rearm,
  rearmQuote,
  headquartersError,
  headquartersSupply,
  nextCouncil,
  week,
  review,
  snapshot,
} from '../../services/council.service';
import { available, deliveryStatus, resources } from '../../services/economy.service';
import { observedEnemies, supplyRisks, analyzeRing } from '../../services/encirclement.service';
import { checkRoute, rationTime } from '../../services/logistics.service';
import { estimate, Estimate } from '../../services/estimate.service';
import {
  setReserve,
  roadOutlook,
  clearReserve,
  roadPlan,
  openRoad,
  closeRoad,
  localForces,
  demand,
  capacity,
  cargo,
} from '../../services/supply-road.service';
import { directives } from '../../services/operations.service';
import { Icon } from '../icon.component';
import { observation } from '../../services/recon.service';
import {
  cancelMuster,
  mobilize,
  trainingSites,
  sizes,
  echelon,
  trainingDelay,
  musterQuote,
} from '../../services/economy.service';
import type { Muster } from '../../models/game.types';
import type { Desk, Locate } from './staff.component';

@Component({
  selector: 'war-council',
  imports: [Icon],
  templateUrl: './council.component.html',
  styleUrl: './council.component.scss',
})
export class CouncilComponent implements OnInit {
  @Input({ required: true }) g!: Game;
  @Input() selected?: Army;
  @Input() site = '';
  @Input() page = 0;
  @Output() locate = new EventEmitter<Locate>();
  @Output() changed = new EventEmitter<string>();
  @Output() switch = new EventEmitter<Desk>();
  @Output() advance = new EventEmitter<void>();
  readonly tabs = [
    'Front priorities',
    'Army & equipment',
    'Raise forces',
    'Weekly report',
    'Supply roads',
  ];
  readonly capacity = capacity;
  get outlook() {
    const road = this.c.express ?? this.transport;
    return road ? roadOutlook(this.g, this.c, road) : undefined;
  }
  readonly cargo = cargo;
  readonly demand = demand;
  readonly localForces = localForces;
  terminal = '';
  guard = '';
  reserve?: Army;
  mode: 'March' | 'Motorized' = 'Motorized';
  counter = false;
  march?: Estimate;
  marchError = '';
  transport?: Exclude<ReturnType<typeof roadPlan>, string>;
  transportError = '';
  get ready() {
    return this.forces.filter(
      (a) =>
        !a.order &&
        !a.assembling &&
        !a.watch &&
        !a.field &&
        !a.front &&
        !a.post &&
        !a.fighting &&
        a.supply >= 40 &&
        a.morale >= 35,
    );
  }
  roadPreview() {
    const q = roadPlan(this.g, this.c, this.terminal);
    this.transport = typeof q === 'string' ? undefined : q;
    this.transportError = typeof q === 'string' ? q : q.error;
  }
  road(open: boolean) {
    if (open) this.done(openRoad(this.g, this.terminal));
    else {
      closeRoad(this.g);
      this.done('');
    }
    this.roadPreview();
  }
  chooseReserve(id = '') {
    this.reserve =
      this.ready.find((a) => a.id === id) ??
      this.ready.find((a) => typeof checkRoute(this.g, a, this.guard, this.mode) !== 'string') ??
      this.ready[0];
    this.reaction();
  }
  reaction() {
    const q = this.reserve
      ? estimate(this.g, this.reserve, this.guard, this.mode)
      : 'No available reserve.';
    this.march = typeof q === 'string' ? undefined : q;
    this.marchError = typeof q === 'string' ? q : '';
  }
  standby() {
    if (!this.reserve) return;
    this.done(
      setReserve(this.g, this.reserve, {
        sector: this.guard,
        mode: this.mode,
        counter: this.counter,
      }),
    );
    this.chooseReserve();
  }
  release(a: Army) {
    clearReserve(this.g, a);
    this.done('');
    this.chooseReserve(a.id);
  }
  show(i: number) {
    this.page = i;
    this.notice = '';
    if (i === 4) {
      this.terminal = this.c.express?.path.at(-1) ?? this.site;
      this.guard = this.terminal;
      this.roadPreview();
      this.chooseReserve();
    }
  }
  readonly sizes = sizes;
  readonly echelon = echelon;
  readonly trainingDelay = trainingDelay;
  camp = '';
  size = 50000;
  armor = false;
  get camps() {
    return trainingSites(this.g);
  }
  get muster() {
    return musterQuote(this.g, this.camp, this.size, this.armor);
  }
  train() {
    this.done(mobilize(this.g, this.camp, this.size, this.armor));
  }
  cancel(q: Muster) {
    cancelMuster(this.g, q);
    this.done('');
  }
  readonly armaments = armaments;
  readonly kits = Object.keys(armaments) as Armament[];
  readonly priorities = priorities;
  readonly strategies = Object.keys(priorities) as Priority[];
  readonly commandProfile = commandProfile;
  readonly weaponName = weaponName;
  readonly rationTime = rationTime;
  readonly week = week;
  readonly nextCouncil = nextCouncil;
  readonly round = Math.round;
  readonly floor = Math.floor;
  readonly materials = ['oil', 'steel', 'coal', 'grain'] as const;
  readonly resources = resources;
  readonly count = (n: number) => Math.round(n).toLocaleString('en-US');
  readonly delta = (n: number) => (Math.round(n) > 0 ? '+' : '') + this.count(n);
  readonly date = (hour: number) =>
    new Date(Date.UTC(1939, 8, 1, 6 + hour)).toUTCString().slice(5, 16);
  priority: Priority = 'offensive';
  kit: Armament = 'guns';
  relief?: Army;
  forces: Army[] = [];
  risks: ReturnType<typeof supplyRisks> = [];
  pockets: { a: Army; objectives: string[] }[] = [];
  places: string[] = [];
  notice = '';
  get c() {
    return this.g.countries[this.g.player];
  }
  get directive() {
    return directives[this.g.player];
  }
  get free() {
    return available(this.g, this.c);
  }
  get supply() {
    return this.site ? headquartersSupply(this.g, this.c.id, this.site) : 0;
  }
  get blocked() {
    return headquartersError(this.g, this.c, this.site, this.priority);
  }
  get covered() {
    return this.forces.filter(
      (a) => a.at === this.site || this.g.land[this.site]?.links.includes(a.at),
    );
  }
  get quote() {
    return rearmQuote(this.g, this.c, this.selected!, this.kit);
  }
  get report() {
    const log = this.g.ops.council!;
    return log.last ?? review(log.opening, snapshot(this.g));
  }
  get delivery() {
    const a = this.forces.find((u) => u.id === this.c.program?.army);
    return a ? a.name + ' · ' + deliveryStatus(this.g, this.c, a) : 'Command lost';
  }
  get candidates() {
    return this.forces.filter((a) => a !== this.selected && canTransfer(a));
  }
  readonly transferable = canTransfer;
  ngOnInit() {
    const c = this.c;
    this.forces = armyOf(this.g, c.id);
    this.camp = this.camps.find((p) => p.name === c.capital)?.name ?? this.camps[0]?.name ?? '';
    this.places = Object.keys(this.g.land)
      .filter((k) => this.g.land[k].owner === c.id)
      .sort();
    if (!this.places.includes(this.site))
      this.site =
        c.headquarters?.at ??
        (this.selected && this.places.includes(this.selected.at)
          ? this.selected.at
          : (this.places[0] ?? ''));
    this.priority = c.headquarters?.priority ?? (c.wars.length ? 'offensive' : 'defense');
    this.risks = supplyRisks(this.g, this.forces).slice(0, 4);
    this.pockets = observedEnemies(this.g)
      .map((a) => ({ a, objectives: analyzeRing(this.g, a).objectives }))
      .filter(({ a, objectives }) => !a.supply || (objectives.length > 0 && objectives.length <= 3))
      .sort((a, b) => a.objectives.length - b.objectives.length || b.a.troops - a.a.troops)
      .slice(0, 5);
    this.choose(this.selected?.attachment?.parent ?? this.selected?.id ?? '');
    if (this.page === 4) this.show(4);
  }
  choose(id: string) {
    this.selected = this.forces.find((u) => u.id === id) ?? this.forces.find((u) => !u.attachment);
    this.relief = this.candidates[0];
    this.kit = this.selected?.armament === 'guns' ? 'antitank' : 'guns';
    this.notice = '';
  }
  compare(id: string) {
    this.relief = this.candidates.find((a) => a.id === id);
  }
  get enemyHQ() {
    return Object.values(this.g.countries).filter(
      (c) =>
        c.headquarters &&
        atWar(this.g, this.g.player, c.id) &&
        observation(this.g, this.g.land[c.headquarters.at]),
    );
  }
  go(key: string) {
    this.locate.emit({ key, layer: 'Supply' });
  }
  done(error: string) {
    this.notice = error || this.g.log[0].message;
    if (!error) this.changed.emit('');
  }
  deploy() {
    this.done(deployHQ(this.g, this.site, this.priority));
  }
  withdraw() {
    this.done(withdrawHQ(this.g));
  }
  order() {
    this.done(rearm(this.g, this.selected!, this.kit));
  }
  exchange() {
    this.done(exchangeCommand(this.g, this.selected!, this.relief!));
  }
}
