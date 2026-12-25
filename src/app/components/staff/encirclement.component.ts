import { Component, Input, Output, EventEmitter, OnInit } from '@angular/core';
import { Army, Game, armyOf, friendly } from '../../models/game.types';
import { analyzeRing, observedEnemies, Ring } from '../../services/encirclement.service';
import { checkRoute } from '../../services/logistics.service';
import { estimate } from '../../services/estimate.service';
import { Wing, matchWings, pincer, unavailable } from '../../services/orders.service';
import { Icon } from '../icon.component';
import type { Locate } from './staff.component';

interface Objective extends Wing {
  choices: { army: Army; hours: number; mode: Wing['mode'] }[];
  committed: Army[];
  frontier: boolean;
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
  isolated: Army[] = [];
  unit?: Army;
  ring?: Ring;
  rows: Objective[] = [];
  result?: Exclude<ReturnType<typeof pincer>, string>;
  error = '';
  issued = '';
  count = (n: number) => n.toLocaleString('en-US');
  date = (hour: number) => new Date(Date.UTC(1939, 8, 1, 6 + hour)).toUTCString().slice(5, 22);

  ngOnInit() {
    this.isolated = armyOf(this.g, this.g.player).filter((a) => !a.supply);
    this.enemies = observedEnemies(this.g);
    const units = [...this.isolated, ...this.enemies];
    const first =
      units.find((a) => a.id === this.focus?.armyId) ??
      this.isolated[0] ??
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
  breakout(key: string) {
    if (this.unit) this.locate.emit({ key, layer: 'Supply', army: this.unit, breakout: true });
  }
}
