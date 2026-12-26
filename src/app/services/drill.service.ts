import { Atlas, CampaignRules, Game, friendly, report } from '../models/game.types';
import { DrillOrder, drills } from '../models/field-drills';
import { initialState, makeArmy } from './game-data.service';
import { war } from './diplomacy.service';
import { detach } from './formations.service';
import { refreshSupply } from './logistics.service';
import { economy } from './economy.service';
import { recordContacts } from './recon.service';

export type Medal = 'Gold' | 'Silver' | 'Bronze';
export interface DrillTarget {
  order: DrillOrder;
  done: boolean;
  metAt?: number;
  awaiting?: boolean;
}
export interface Exercise {
  id: string;
  title: string;
  drill: { nation: string };
}

export const duration = (hours: number) =>
  hours < 24
    ? hours + 'h'
    : Math.floor(hours / 24) + 'd' + (hours % 24 ? ' ' + (hours % 24) + 'h' : '');

export function medalFor(id: string, hour: number): Medal | undefined {
  const [gold, silver, bronze] = drills[id].days;
  if (hour <= gold * 24) return 'Gold';
  if (hour <= silver * 24) return 'Silver';
  if (hour <= bronze * 24) return 'Bronze';
  return undefined;
}

// Keep a completed raid on the record, but require a live garrison, patrol or base.
// Check the simulated effect, never a button click or a translated log message.
function achieved(g: Game, { order, done }: DrillTarget) {
  const { place, kind } = order;
  if ('mode' in order) {
    return (
      friendly(g, g.player, g.land[place].owner) &&
      g.armies.some(
        (a) =>
          a.nation === g.player &&
          a.at === place &&
          a.troops > 0 &&
          a.supply > 0 &&
          !a.order &&
          !a.rout &&
          (kind === 'Secure' || a.dug >= 2),
      )
    );
  }
  return g.fleets.some((f) => {
    if (f.nation !== g.player) return false;
    if (kind === 'Strike') return done || f.lastStrike === place;
    if (kind === 'Bombard') return done || f.lastBombardment === place;
    if (!f.ships.length) return false;
    if (kind === 'Rebase') return f.base === place && friendly(g, g.player, g.land[place].owner);
    return f.mission === 'Patrol' && !f.target && f.at === place;
  });
}

/** Own a distinct simulation. The real campaign never receives exercise orders or time. */
export class FieldDrill {
  readonly game: Game;
  readonly plan = drills[this.battle.id];
  readonly targets: DrillTarget[] = this.plan.orders.map((order) => ({ order, done: false }));
  readonly deadline = this.plan.days[2] * 24;
  result?: Medal | 'Time expired' | 'Defeat';

  constructor(
    atlas: Atlas,
    readonly battle: Exercise,
    rules: CampaignRules,
  ) {
    const g = (this.game = initialState(atlas, battle.drill.nation, rules));
    const { enemy, control, deploy } = this.plan;
    if (enemy) {
      war(g.countries[g.player], g.countries[enemy]);
      g.countries[g.player].readiness = g.countries[enemy].readiness = 85;
    }
    for (const [owner, places] of Object.entries(control ?? {}))
      for (const place of places) g.land[place].owner = owner;
    for (const [place, size] of Object.entries(this.plan.garrison ?? {})) {
      const unit = makeArmy(
        g.land[place].owner,
        [place + ' garrison', 'Sector command', place, size, 'Local defense'],
        g.armies.length,
      );
      g.armies.push(unit);
    }
    if (battle.id === 'winter-war') {
      const corps = detach(
        g,
        g.armies.find((a) => a.id === 'FI0')!,
        'I',
      );
      if (typeof corps !== 'string') corps.at = 'Tampere';
    }
    for (const [id, place] of Object.entries(deploy ?? {})) {
      const fleet = g.fleets.find((f) => f.id === id);
      if (fleet) fleet.at = fleet.base = place;
      else g.armies.find((a) => a.id === id)!.at = place;
    }
    refreshSupply(g);
    economy(g, false);
    recordContacts(g);
    report(g, battle.title + ' · Select an objective to review its orders.');
  }

  // Evaluate each hour even when a whole day is requested, including the deadline.
  check() {
    if (this.result) return;
    const g = this.game;
    let prompt: string | undefined;
    for (const target of this.targets) {
      const { order } = target;
      const done = achieved(g, target);
      if (target.done !== done) {
        target.done = done;
        target.metAt = done ? g.hour : undefined;
        report(
          g,
          (done ? 'Objective met · ' : 'Objective lost · ') +
            target.order.kind +
            ' · ' +
            target.order.place,
        );
        if (done && order.kind === 'Rebase')
          prompt =
            'Rebased at ' + order.place + '. Select the strike objective to launch aircraft.';
      }
      if (order.kind === 'Dig in') {
        const ready = g.armies.some(
          (a) => a.id === order.unit && a.at === order.place && !a.order && !a.dug,
        );
        if (g.hour && ready && !target.awaiting)
          prompt = 'Select ' + order.place + ' and choose Dig in to secure the position.';
        target.awaiting = ready;
      }
    }
    if (g.outcome === 'Defeat') this.result = 'Defeat';
    else if (this.targets.every((t) => t.done)) this.result = medalFor(this.battle.id, g.hour);
    if (!this.result && g.hour >= this.deadline) this.result = 'Time expired';
    // A campaign victory does not waive the local objectives.
    if (g.outcome === 'Victory') g.outcome = '';
    return prompt;
  }
}
