import { Atlas, Battle, Game, armyOf } from '../models/game.types';
import { campaign, tick } from './game-engine.service';
import { assign } from './logistics.service';

export type TrialSide = 'DE' | 'PL';

// A separate, short exercise. The main campaign never enters this simulation,
// including when the exercise crosses a weekly autosave boundary.
export class BattleTrial {
  readonly game: Game;
  readonly battle: Battle;
  readonly limit: number;
  readonly ceiling: number;
  best?: number;
  improvement?: number;
  private get key() {
    return 'battleground.katowice.v1.' + this.side;
  }
  constructor(
    atlas: Atlas,
    readonly side: TrialSide,
  ) {
    const g = (this.game = campaign(atlas, side, { pace: 'Standard', difficulty: 'Hard' }));
    const armies = armyOf(g, 'DE');
    for (const a of armies) a.order = undefined;
    if (!g.countries.DE.invasions.includes('PL')) g.countries.DE.invasions.push('PL');
    const column = armies.find((a) => a.at === 'Gleiwitz')!;
    const error = assign(g, column, 'Katowice', 'Motorized');
    if (error) throw new Error(error);
    g.ops.stores.shells = 1;
    for (let h = 0; h < 24 && !g.ops.battles.length; h++) tick(g);
    this.battle = g.ops.battles.find((b) => b.place === 'Katowice')!;
    this.limit = side === 'DE' ? 48 : 100;
    this.ceiling = side === 'DE' ? 8000 : 18000;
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
  get losses() {
    return this.battle.forces.reduce((n, f) => n + (f.nation === this.side ? f.losses : 0), 0);
  }
  get objective() {
    return this.side === 'DE'
      ? 'Win the battle within 48 hours with fewer than 8,000 casualties.'
      : 'Hold the line for 100 hours with fewer than 18,000 casualties.';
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
