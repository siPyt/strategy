import { Army, Battle, BattleSample, Game, Stance, inAssault, report } from '../models/game.types';
import { attackShare, deployment, directions, incomingFire } from './battle.service';
import { maritime } from './logistics.service';
import { useStores } from './operations.service';

// Older saves have a balance history but no archived morale or weather.
// Never fill a gap in the historical record with the army's present condition.
export function battleSamples(b: Battle): BattleSample[] {
  if (b.history.length) return b.history;
  const losses = (attack: boolean) =>
    b.forces.reduce((n, f) => n + (f.attacking === attack ? f.losses : 0), 0);
  return [
    {
      hour: b.last,
      share: attackShare(b),
      attackers: losses(true),
      defenders: losses(false),
      fronts: b.fronts,
    },
  ];
}

export function battleParticipants(g: Game, b: Battle) {
  if (b.result !== 'Engaged' || b.last !== g.hour || !g.ops.battles.includes(b)) return [];
  const active = new Set(b.forces.filter((f) => f.present).map((f) => f.id));
  return g.armies
    .filter(
      (a) =>
        active.has(a.id) &&
        a.fighting &&
        (inAssault(a.order) ? a.order!.path[0] : a.at) === b.place,
    )
    .sort((a, b) => a.id.localeCompare(b.id));
}

export type FieldDecision = Stance | 'shells' | 'bridges' | 'halt';
const stances: Stance[] = ['Cautious', 'Balanced', 'Assault'];

function options(g: Game, a: Army, b: Battle) {
  const canFire = !!a.supply && a.supportUntil <= g.hour && g.ops.stores.shells > 0;
  const crossing = b.attacking && g.land[a.at].crossings[b.place];
  const canBridge =
    !!crossing &&
    !!a.supply &&
    a.trait !== 'Sappers' &&
    a.bridgeUntil <= g.hour &&
    g.ops.stores.bridges > 0;
  const canHalt = b.attacking && !!a.order && !maritime(a.order.mode);
  return { canFire, canBridge, canHalt };
}

// One exchange with fixed weather, stocks and units. Preserve the other
// formations' orders, frontage, armor mix and the cost of a river crossing.
export function fieldForecast(g: Game, b: Battle, id?: string) {
  const active = battleParticipants(g, b);
  const own = active.filter((a) => a.nation === g.player);
  const selected = own.find((a) => a.id === id) ?? own[0];
  if (!selected) return;
  const target = g.land[b.place];
  const next = { ...g, hour: g.hour + 1 };
  const project = (changes: Partial<Army>) => {
    const units = active.map((a) => (a === selected ? { ...a, ...changes } : a));
    const attackers = units.filter((a) => inAssault(a.order));
    const defenders = units.filter((a) => !inAssault(a.order));
    const fronts = directions(attackers);
    const attack = deployment(next, attackers, target, true, fronts, defenders);
    const defense = deployment(next, defenders, target, false, fronts, attackers);
    const [ours, theirs] = b.attacking ? [attack, defense] : [defense, attack];
    const losses = (side: typeof attack, other: typeof attack) =>
      side.line.reduce(
        (n, t) => n + incomingFire(next, t, side.committed, other.power, 0.5).loss,
        0,
      );
    return {
      share: Math.round((100 * ours.power) / Math.max(1, ours.power + theirs.power)),
      ownLosses: losses(ours, theirs),
      enemyLosses: losses(theirs, ours),
    };
  };
  const { canFire, canBridge, canHalt } = options(g, selected, b);
  const choices = stances.map((stance) => ({ stance, ...project({ stance }) }));
  return {
    own,
    selected,
    choices,
    canHalt,
    current: choices.find((c) => c.stance === selected.stance)!,
    barrage: canFire ? project({ supportUntil: g.hour + 72 }) : undefined,
    bridge: canBridge ? project({ bridgeUntil: g.hour + 240 }) : undefined,
  };
}

export function fieldDecision(g: Game, b: Battle, id: string, order: FieldDecision) {
  const a = battleParticipants(g, b).find((u) => u.id === id && u.nation === g.player);
  if (!a) return 'Command no longer in this battle.';
  const { canFire, canBridge, canHalt } = options(g, a, b);
  if ((order === 'shells' && canFire) || (order === 'bridges' && canBridge))
    return useStores(g, a, order);
  if (order === 'halt' && canHalt) {
    a.auto = false;
    a.order = undefined;
    a.field = undefined;
    a.watch = undefined;
    a.intent = undefined;
    a.post = undefined;
    a.dug = 0;
    report(g, a.name + ' broke off the attack on ' + b.place + ' and halted at ' + a.at + '.');
    return '';
  }
  if (order !== 'halt' && order !== 'shells' && order !== 'bridges' && stances.includes(order)) {
    a.stance = order;
    report(g, a.name + ' adopted a ' + order.toLowerCase() + ' stance at ' + b.place + '.');
    return '';
  }
  return 'Order unavailable. Review the current position and supplies.';
}

// Slow down at the first sign of a collapse, not on every subsequent hour.
export function battleWatch(g: Game, b: Battle) {
  const line = battleParticipants(g, b);
  const danger = line.filter((a) => a.nation === g.player && a.morale <= 30);
  return {
    signature: line.map((a) => a.id).join(',') + '|' + danger.map((a) => a.id).join(','),
    message: danger.length
      ? danger[0].name +
        ' is at ' +
        Math.round(danger[0].morale) +
        '% morale. Formations break below 15%.'
      : 'Forces in contact have changed.',
  };
}
