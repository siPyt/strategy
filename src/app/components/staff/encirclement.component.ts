import { Component, Input, Output, EventEmitter, OnInit } from '@angular/core';
import { Army, Game, Encirclement, armyOf, friendly, atWar } from '../../models/game.types';
import {
  analyzeRing,
  observedEnemies,
  Ring,
  reliefSectors,
  supplyRisks,
  SupplyRisk,
} from '../../services/encirclement.service';
import { checkRoute, rationTime, rationHours } from '../../services/logistics.service';
import { estimate } from '../../services/estimate.service';
import { Wing, matchWings, pincer, unavailable } from '../../services/orders.service';
import { Icon } from '../icon.component';
import type { Locate } from './staff.component';

interface Objective extends Wing {
  choices: { army: Army; hours: number; mode: Wing['mode'] }[];
  committed: Army[];
  frontier: boolean;
}
interface Rescue {
  target: string;
  mode: 'March' | 'Breakout' | 'Motorized';
  army: Army;
  hours: number;
  margin: number;
}

export interface RingView extends Ring {
  wings: Wing[];
  paths: string[][];
}

@Component({
  selector: 'battle-encirclement',
  imports: [Icon],
  templateUrl: './encirclement.component.html',
  styleUrl: './encirclement.component.scss',
})
export class EncirclementComponent implements OnInit {
  @Input({ required: true }) g!: Game;
  @Input() focus?: RingView;
  @Output() locate = new EventEmitter<Locate>();
  @Output() changed = new EventEmitter<string>();
  enemies: Army[] = [];
  risks: SupplyRisk[] = [];
  isolated: Army[] = [];
  unit?: Army;
  ring?: Ring;
  rows: Objective[] = [];
  rescue: Rescue[] = [];
  breaches: string[] = [];
  readonly rationTime = rationTime;
  readonly rationHours = rationHours;
  result?: Exclude<ReturnType<typeof pincer>, string>;
  error = '';
  issued = '';
  count = (n: number) => n.toLocaleString('en-US');
  date = (hour: number) => new Date(Date.UTC(1939, 8, 1, 6 + hour)).toUTCString().slice(5, 22);

  ngOnInit() {
    this.risks = supplyRisks(this.g, armyOf(this.g, this.g.player));
    this.isolated = armyOf(this.g, this.g.player).filter((a) => !a.supply);
    this.enemies = observedEnemies(this.g);
    const units = [...this.isolated, ...this.enemies];
    const first =
      units.find((a) => a.id === this.focus?.armyId) ??
      this.isolated[0] ??
      this.enemies.find((a) => a.id === this.g.ops.rings?.[0]?.armyId) ??
      this.enemies.find((a) => {
        const r = analyzeRing(this.g, a);
        return r.objectives.length && r.objectives.every((k) => this.onFront(k));
      }) ??
      units[0];
    if (first) this.select(first.id, this.focus);
  }
  private onFront(key: string) {
    return this.g.land[key].links.some((k) =>
      friendly(this.g, this.g.player, this.g.land[k].owner),
    );
  }
  select(id: string, saved?: RingView) {
    this.issued = '';
    this.unit = [...this.isolated, ...this.enemies].find((a) => a.id === id)!;
    this.ring = analyzeRing(this.g, this.unit);
    const armies = armyOf(this.g, this.g.player);
    this.rows = [];
    this.breaches = [];
    this.rescue = [];
    if (this.ring.own) {
      const candidates: Army[] = [
        this.unit,
        ...armies.filter((a) => !a.order && !unavailable(a) && a.morale >= 15),
      ];
      for (const target of this.ring.objectives) {
        const choices: Rescue[] = [];
        for (const army of candidates) {
          if (army.fighting || army.order) continue;
          const modes: Rescue['mode'][] =
            army === this.unit ? ['March', 'Breakout'] : ['March', 'Motorized'];
          for (const mode of modes) {
            const e = estimate(this.g, army, target, mode);
            if (typeof e === 'string') continue;
            const option = {
              target,
              army,
              mode,
              hours: e.hours,
              margin: rationHours(this.g, this.unit) - e.hours,
            };
            if (army === this.unit) this.rescue.push(option);
            else choices.push(option);
          }
        }
        const fastest = choices.sort((a, b) => a.hours - b.hours)[0];
        if (fastest) this.rescue.push(fastest);
      }
    } else if (this.ring.status === 'Isolated') {
      const c = this.g.countries[this.unit.nation];
      const fueled = {
        ...this.g,
        countries: { ...this.g.countries, [c.id]: { ...c, stock: { ...c.stock, oil: 1 } } },
      };
      this.breaches = reliefSectors(fueled, this.unit)
        .filter((p) => p.owner === this.g.player)
        .map((p) => p.name);
    }
    if (!this.ring.own) {
      const idle = armies.filter((a) => !a.order && !unavailable(a) && a.morale >= 15);
      for (const target of this.ring.objectives) {
        const choices: Objective['choices'] = [];
        for (const army of idle) {
          const mode =
            army.armor && typeof checkRoute(this.g, army, target, 'Motorized') !== 'string'
              ? 'Motorized'
              : 'March';
          const route = estimate(this.g, army, target, mode);
          if (typeof route !== 'string') choices.push({ army, hours: route.hours, mode });
        }
        choices.sort((a, b) => a.hours - b.hours);
        const committed = armies.filter((a) => a.order?.path.at(-1) === target);
        this.rows.push({
          id: '',
          target,
          mode: 'March',
          choices,
          committed,
          frontier: this.onFront(target),
        });
      }
      const picks =
        saved?.armyId === id
          ? saved.wings
          : matchWings(
              this.rows
                .filter((r) => !r.committed.length)
                .flatMap((r) =>
                  r.choices.map((c) => ({
                    target: r.target,
                    id: c.army.id,
                    hours: c.hours,
                    mode: c.mode,
                  })),
                ),
            );
      for (const w of picks) {
        const row = this.rows.find((r) => r.target === w.target);
        if (row?.choices.some((c) => c.army.id === w.id)) {
          row.id = w.id;
          row.mode = w.mode;
        }
      }
    }
    this.preview();
  }
  choose(row: Objective, id: string) {
    if (id) for (const other of this.rows) if (other.id === id) other.id = '';
    row.id = id;
    row.mode = row.choices.find((c) => c.army.id === id)?.mode ?? 'March';
    this.preview();
  }
  preview(issue = false) {
    this.issued = '';
    this.result = undefined;
    this.error = '';
    const wings = this.rows.filter((r) => r.id);
    if (!wings.length || !this.unit) return;
    const result = pincer(this.g, this.unit.id, wings, issue);
    if (typeof result === 'string') {
      this.error = result;
      return;
    }
    if (!issue) {
      this.result = result;
      return;
    }
    this.select(this.unit.id);
    this.issued = this.g.log[0].message;
    this.changed.emit(this.issued);
  }
  column(key: string) {
    return this.result?.plans.find((p) => p.columns[0].route.target === key)?.columns[0];
  }
  map() {
    if (!this.ring) return;
    const wings = this.rows
      .filter((r) => r.id)
      .map(({ target, id, mode }) => ({ target, id, mode }));
    const paths =
      this.result?.plans.map((p) => [p.columns[0].army.at, ...p.columns[0].route.path]) ?? [];
    for (const row of this.rows)
      for (const a of row.committed) paths.push([a.at, ...a.order!.path]);
    this.locate.emit({
      key: this.ring.target,
      layer: 'Supply',
      ring: { ...this.ring, wings, paths },
    });
  }
  breakout(r: Rescue) {
    this.locate.emit({ key: r.target, layer: 'Supply', army: r.army, breakout: r.mode });
  }
  operation(r: Encirclement) {
    if (r.prisoners !== undefined) return this.count(r.prisoners) + ' prisoners';
    if (!atWar(this.g, this.g.player, r.enemy)) return 'Hostilities ended';
    const enemy = this.enemies.find((a) => a.id === r.armyId);
    if (!enemy) return 'Contact lost · Send recon';
    if (enemy.at !== r.target) return 'Target moved to ' + enemy.at;
    if (!enemy.supply)
      return (
        'Isolated' + (r.closedAt === undefined ? '' : ' for ' + (this.g.hour - r.closedAt) + ' h')
      );
    if (r.reopenedAt !== undefined) return 'Supply restored · ' + this.date(r.reopenedAt);
    return 'Supply open';
  }
  guard(key: string) {
    const ours = armyOf(this.g, this.g.player);
    const p = this.g.land[key];
    const local = ours.filter((a) => a.at === key && !a.order).reduce((n, a) => n + a.troops, 0);
    const coming = ours.filter((a) => a.order?.path.at(-1) === key);
    if (friendly(this.g, this.g.player, p.owner)) {
      if (local) return 'Held · ' + this.count(local) + ' troops';
      if (coming.length) return 'Held · Reinforcements en route';
      return 'Held · No stationary guard';
    }
    if (coming.some((a) => a.fighting)) return 'In combat';
    if (coming.length)
      return coming.some((a) => !a.order?.schedule?.waiting) ? 'Advancing' : 'Scheduled';
    return 'Open';
  }
  dismiss(r: Encirclement) {
    this.g.ops.rings = this.g.ops.rings?.filter((item) => item !== r);
    this.changed.emit('Tracking removed. Field orders unchanged.');
  }
}
