import { Atlas, Battle, Game, armyOf } from '../models/game.types';
import { campaign, tick } from './game-engine.service';
import { assign } from './logistics.service';
import { remainingMarch } from './estimate.service';

export type TrialSide = 'DE' | 'PL';
export type TrialPlace = 'Katowice' | 'Poznań';

// A separate, short exercise. The main campaign never enters this simulation,
// including when the exercise crosses a weekly autosave boundary.
export class BattleTrial {
  readonly game: Game;
  readonly battle: Battle;
  readonly limit: number;
  readonly ceiling: number;
  private secondColumn?: string;
  best?: number;
  improvement?: number;
  private get key() {
    return (
      'battleground.' + (this.place === 'Katowice' ? 'katowice' : 'poznan') + '.v1.' + this.side
    );
  }
  constructor(
    atlas: Atlas,
    readonly side: TrialSide,
    readonly place: TrialPlace = 'Katowice',
  ) {
    const g = (this.game = campaign(atlas, side, { pace: 'Standard', difficulty: 'Hard' }));
    const armies = armyOf(g, 'DE');
    for (const a of armies) a.order = undefined;
    if (!g.countries.DE.invasions.includes('PL')) g.countries.DE.invasions.push('PL');
    const column = (from: string) => {
      const a = armies.find((army) => army.at === from)!;
      const error = assign(g, a, place, 'Motorized');
      if (error) throw new Error(error);
      return a.order!;
    };
    g.ops.stores.shells = 1;
    if (place === 'Poznań') {
      // Start at contact. In the defensive exercise a second enemy column
      // is already on the road. Both wings obey normal movement and combat.
      column('Küstrin').progress = 1;
      tick(g);
      if (side === 'PL') {
        column('Breslau').progress = 0.61;
        this.secondColumn = armies.find((a) => a.at === 'Breslau')!.id;
      }
      this.limit = side === 'DE' ? 72 : 54;
      this.ceiling = side === 'DE' ? 16000 : 23000;
    } else {
      column('Gleiwitz');
      for (let h = 0; h < 24 && !g.ops.battles.length; h++) tick(g);
      this.limit = side === 'DE' ? 48 : 100;
      this.ceiling = side === 'DE' ? 8000 : 18000;
    }
    this.battle = g.ops.battles.find((b) => b.place === place)!;
    try {
      const best = Number(localStorage.getItem(this.key));
      if (Number.isSafeInteger(best) && best > 0 && best < this.ceiling) this.best = best;
    } catch {
      /* Practice also works without storage. */
    }
  }
  get elapsed() {
    return this.battle.last - this.battle.start + 1;
  }
  // The exercise briefing identifies the southern column in advance.
  // Do not expose the orders of any other enemy, especially in a campaign.
  get warningHours() {
    if (!this.secondColumn) return;
    const unit = this.game.armies.find((a) => a.id === this.secondColumn);
    if (unit?.order?.path.at(-1) === this.place && unit.order.progress < 1)
      return remainingMarch(this.game, unit).hours;
    return;
  }
  get losses() {
    return this.battle.forces.reduce((n, f) => n + (f.nation === this.side ? f.losses : 0), 0);
  }
  get objective() {
    const goal = this.side === 'DE' ? 'Win the battle within ' : 'Hold the line for ';
    return (
      goal +
      this.limit +
      ' hours with fewer than ' +
      this.ceiling.toLocaleString('en-US') +
      ' casualties.'
    );
  }
  get result() {
    if (this.losses >= this.ceiling) return 'Loss limit reached';
    if (this.side === 'DE') {
      if (this.battle.result === 'Won') return 'Objective secured';
      if (this.battle.result !== 'Engaged') return 'Attack ended';
      if (this.elapsed >= this.limit) return 'Time expired';
    } else {
      if (this.battle.result === 'Lost') return 'Line broken';
      if (this.battle.result !== 'Engaged' || this.elapsed >= this.limit)
        return 'Objective secured';
    }
    return '';
  }
  advance(hours: number) {
    if (this.result) return;
    for (let i = 0; i < hours && !this.result; i++) tick(this.game);
    this.updateRecord();
  }
  private updateRecord() {
    if (
      this.result !== 'Objective secured' ||
      (this.best !== undefined && this.best <= this.losses)
    )
      return;
    if (this.best !== undefined) this.improvement = this.best - this.losses;
    this.best = this.losses;
    try {
      localStorage.setItem(this.key, String(this.best));
    } catch {
      /* The score is still available for this run. */
    }
  }
}
