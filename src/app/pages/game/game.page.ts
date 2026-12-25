import {
  ChangeDetectionStrategy,
  Component,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { IonApp } from '@ionic/angular/standalone';
import { MapComponent } from '../../components/map/map.component';
import { Icon } from '../../components/icon.component';
import { ManualComponent } from '../../components/manual/manual.component';
import { BeforeYouBeginComponent } from '../../components/manual/intro.component';
import { BattlegroundsComponent } from '../../components/battlegrounds/battlegrounds.component';
import type { Destination } from '../../components/manual/topics';
import {
  Action,
  Atlas,
  Game,
  Army,
  Fleet,
  Hull,
  NavalMission,
  Country,
  CampaignRules,
  difficulties,
  paces,
  Province,
  Installation,
  Mode,
  Stance,
  Echelon,
  Kit,
  Formation,
  Mission,
  Resource,
  armyOf,
  fleetsOf,
  hulls,
  navalMissions,
  atWar,
  dateCode,
  friendly,
  km,
  now,
  report,
  tech,
  wolf,
} from '../../models/game.types';
import { campaign, tick } from '../../services/game-engine.service';
import { attackShare, frontage } from '../../services/battle.service';
import {
  TacticalAdvice,
  applyTacticalSupport,
  assessActiveBattle,
  assessAttack,
} from '../../services/combat-advisor.service';
import { startingForces } from '../../services/game-data.service';
import {
  defaults,
  occupationLeft,
  retaliationWarning,
  setRules,
  supplyBase,
} from '../../services/campaign-rules';
import {
  assign,
  checkRoute,
  maritime,
  refreshSupply,
  recoveryHours,
  rationTime,
  hoursLeft,
  congestion,
} from '../../services/logistics.service';
import {
  available,
  build,
  buildings,
  economy,
  majorOilfields,
  quote,
  recruit,
  reinforce,
  resources,
} from '../../services/economy.service';
import { climateZone } from '../../services/weather.service';
import { negotiate } from '../../services/diplomacy.service';
import {
  isRocket,
  missions,
  radius,
  sortie,
  unlocked,
  observation,
  visible,
} from '../../services/recon.service';
import {
  saveCampaign,
  loadCampaign,
  serializeCampaign,
  importCampaign,
} from '../../services/campaign-storage';
import {
  levels,
  zoomLevel,
  elements,
  organization,
  detach,
  reunite,
} from '../../services/formations.service';
import { branch } from '../../components/map/subcommands';
import { equipment, kits, useStores } from '../../services/operations.service';
import { posture } from '../../services/planning.service';
import { reserveStatus } from '../../services/orders.service';
import {
  attachGeography,
  centerline,
  distanceText,
  supplyDistance,
} from '../../services/geography.service';
import { StaffComponent, Desk, desks, Locate } from '../../components/staff/staff.component';
import type { RingView } from '../../components/staff/encirclement.component';
import type { GrandView } from '../../components/staff/grand.component';
import type { GrandOperation } from '../../models/game.types';
import { Estimate, estimate } from '../../services/estimate.service';
import { resolveObjectives } from '../../services/operations.service';
import { recordContacts } from '../../services/recon.service';
import {
  FrontPlan,
  corpsCount,
  frontier,
  frontUnits,
  headquarters,
  holdFront,
  regroup,
  standDown,
  stretches,
} from '../../services/front.service';
import {
  buildShip,
  countHull,
  fleetFuel,
  fleetHealth,
  fleetPort,
  fleetSummary,
  navalRadius,
  orderFleet,
  shipSpecs,
} from '../../services/navy.service';
import { seaRoute } from '../../services/sea.service';

type Tab =
  | 'Army'
  | 'Navy'
  | 'Industry'
  | 'Diplomacy'
  | 'Air ops'
  | 'Province'
  | 'Orders'
  | 'Roster'
  | 'Command'
  | 'Front';
type Dialog =
  | 'Campaign'
  | 'Choose nation'
  | 'War log'
  | 'Technology'
  | 'National report'
  | 'Confirm war'
  | 'Campaign result';
const fmtDate = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const fmtNumber = new Intl.NumberFormat('en-US');

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'battle-game',
  imports: [
    IonApp,
    MapComponent,
    Icon,
    StaffComponent,
    ManualComponent,
    BeforeYouBeginComponent,
    BattlegroundsComponent,
  ],
  templateUrl: './game.page.html',
  styleUrl: './game.page.scss',
})
export class GamePage implements OnInit, OnDestroy {
  readonly desks = desks;
  manual?: string;
  intro = false;
  introSkipped =
    typeof localStorage !== 'undefined' &&
    localStorage.getItem('battleground.intro.skip.v1') === '1';
  watchIntro() {
    this.speed = 0;
    this.manual = undefined;
    this.dialog = undefined;
    this.desk = undefined;
    this.intro = true;
  }
  skipIntro() {
    this.intro = false;
    this.introSkipped = true;
    try {
      localStorage.setItem('battleground.intro.skip.v1', '1');
    } catch {
      // Ignore private browsing storage limits.
    }
  }
  openManualFromIntro(topicId: string) {
    this.intro = false;
    this.manual = topicId;
  }
  // The Battleground Series overlay. An empty string opens the first campaign.
  series?: string;
  openSeries(id = '') {
    this.speed = 0;
    this.series = id;
  }
  // A drill restarts the campaign as the battle's nation and frames the battlefield.
  drillBattle({ nation, focus }: { nation: string; focus: string[] }) {
    this.series = undefined;
    this.choice = nation;
    this.begin(campaign(this.atlas, nation, { ...this.rules }));
    const places = focus.map((k) => this.g.land[k]).filter((p) => !!p);
    // Select the command nearest the battlefield and frame both.
    const center = places[Math.floor(places.length / 2)];
    const nearest = center
      ? [...this.armies].sort(
          (a, b) => km(this.g.land[a.at], center) - km(this.g.land[b.at], center),
        )[0]
      : undefined;
    if (nearest) this.chooseArmy(nearest, false);
    const frame = nearest ? [...places, this.g.land[nearest.at]] : places;
    setTimeout(() => this.map?.fit(frame, true, 6), 80);
    this.toast('Drill · ' + this.nation.name + '. Follow the steps from the Battleground Series.');
  }
  lesson = '';
  fromManual({ open, country }: { open: Destination; country?: string }) {
    this.manual = undefined;
    this.speed = 0;
    if (open === 'Battlegrounds') return this.openSeries(country ?? '');
    if (this.surveying) this.map?.closeSurvey();
    this.dialog = undefined;
    this.desk = undefined;
    this.resetTarget();
    switch (open) {
      case 'Campaign':
      case 'National report':
      case 'Technology':
      case 'Choose nation':
        this.show(open);
        if (country) this.choice = country;
        break;
      case 'Scale':
        this.map?.openSurvey();
        break;
      case 'Army':
      case 'Navy':
      case 'Industry':
      case 'Air ops':
      case 'Diplomacy':
        this.switchTab(open);
        document.querySelector('.panel .scroll')?.scrollTo(0, 0);
        break;
      default:
        this.showDesk(open);
    }
  }
  readonly reserveStatus = reserveStatus;
  readonly emptyPath: string[] = [];
  frontier: Province[] = [];
  ends: string[] = [];
  firstPost = '';
  lastPost = '';
  pickingFront?: 'first' | 'last';
  deployment?: FrontPlan;
  frontError = '';
  get frontHQ() {
    return this.army && headquarters(this.g, this.army);
  }
  get lineUnits() {
    const hq = this.frontHQ;
    return hq ? frontUnits(this.g, hq) : [];
  }
  get drafting() {
    return this.tab === 'Front' && !!this.panel && !this.frontHQ?.front;
  }
  get lineView() {
    if (this.tab !== 'Front' || !(this.panel || this.pickingFront)) return undefined;
    if (this.pickingFront === 'first') return this.frontier.map((p) => p.name);
    if (this.pickingFront === 'last') return this.ends;
    return this.frontHQ?.front ?? this.deployment?.line;
  }
  guards(key: string) {
    return this.armies.filter(
      (a) => a.at === key && (!a.order || a.order.schedule?.waiting || a.fighting),
    );
  }
  openFront() {
    const a = this.frontHQ;
    if (!a) return;
    this.speed = 0;
    this.chooseArmy(a, false);
    this.switchTab('Front');
    this.frontError = '';
    this.deployment = undefined;
    this.frontier = frontier(this.g, a);
    if (a.front)
      this.map?.fit(
        a.front.map((k) => this.g.land[k]),
        false,
        9,
      );
    else this.selectFirst(this.frontier[0]?.name ?? '');
  }
  selectFirst(key: string) {
    this.firstPost = key;
    this.ends = [...stretches(this.frontier, key, corpsCount(this.army!)).keys()];
    this.selectLast(this.ends.at(-1) ?? '');
  }
  selectLast(key: string) {
    this.lastPost = key;
    const plan = holdFront(this.g, this.army!, this.firstPost, key);
    this.deployment = typeof plan === 'string' ? undefined : plan;
    this.frontError = typeof plan === 'string' ? plan : '';
    if (this.deployment)
      this.map?.fit(
        this.deployment.line.map((k) => this.g.land[k]),
        false,
        9,
      );
  }
  pickLine() {
    this.speed = 0;
    this.pickingFront = 'first';
    this.panel = false;
    this.map?.fit(this.frontier, true);
  }
  cancelPick() {
    this.pickingFront = undefined;
    this.panel = true;
    this.selectLast(this.lastPost);
  }
  issueFront() {
    const result = holdFront(
      this.g,
      this.army!,
      this.firstPost,
      this.lastPost,
      true,
      this.deployment?.line,
    );
    if (typeof result === 'string') return this.toast(result);
    this.deployment = undefined;
    this.refresh();
    this.notice = '';
    document.querySelector('.panel .scroll')?.scrollTo(0, 0);
  }
  releaseFront(recall: boolean) {
    const a = this.army!;
    if (recall) {
      const error = regroup(this.g, a);
      if (error) return this.toast(error);
    } else standDown(this.g, a);
    this.chooseArmy(a);
    this.refresh();
  }
  desk?: Desk;
  plan?: Estimate;
  pauseOnContact = true;
  operationGroup = '';
  ring?: RingView;
  grand?: GrandView;
  grandFocus?: GrandView;
  planFocus = '';
  runningPhase?: { op: GrandOperation; phase: number };
  ringFocus?: RingView;
  surveying = false;
  setSurvey(open: boolean) {
    this.surveying = open;
    if (open) {
      this.speed = 0;
      this.notice = '';
    }
  }
  get tracking() {
    return this.operationGroup
      ? this.armies.filter((a) => a.order?.schedule?.group === this.operationGroup)
      : [];
  }
  leaveOverview() {
    this.grand = undefined;
    this.ring = undefined;
    this.operationGroup = '';
    this.target = '';
    this.map?.home();
  }
  get activeBattles() {
    return this.g.ops.battles.filter((b) => b.result === 'Engaged').length;
  }
  get destinations() {
    return Object.values(this.g.land)
      .filter(
        (p) =>
          this.army?.at !== p.name &&
          (friendly(this.g, this.g.player, p.owner) || atWar(this.g, this.g.player, p.owner)) &&
          (!this.mode || !maritime(this.mode) || p.sites.port),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  get routeStatus() {
    const o = this.army?.order;
    return !o ? '' : o.path[0] + ' · ' + Math.round(o.progress * 100) + '%';
  }
  get approaches() {
    return this.destinations.filter(
      (p) => p.name !== this.plan?.target && friendly(this.g, this.g.player, p.owner),
    );
  }
  setApproach(select: HTMLSelectElement) {
    if (!this.plan) return;
    this.propose(this.plan.target, this.plan.mode, select.value);
    select.value = this.plan.via;
  }
  get nextHours() {
    const a = this.army,
      o = a?.order;
    if (!o || !a) return 0;
    return hoursLeft(o.duration, a.fatigue, congestion(this.g, a), a.supply, o.progress, o.elapsed);
  }
  profile(elevations: number[]) {
    const peak = Math.max(50, ...elevations);
    return elevations
      .map((h, i) =>
        [((240 * i) / (elevations.length - 1)).toFixed(1), (48 - (44 * h) / peak).toFixed(1)].join(
          ',',
        ),
      )
      .join(' ');
  }
  inspectLeg(i: number) {
    if (!this.army || !this.plan || !this.map) return;
    const path = [this.army.at, ...this.plan.path];
    this.map.fit(centerline(this.g.land[path[i]], this.g.land[path[i + 1]]));
  }
  showDesk(d: Desk, targetFocus = '') {
    this.resetTarget();
    this.planFocus = targetFocus;
    this.desk = d;
    this.dialog = undefined;
  }
  onStaffChange(message: string) {
    this.grandFocus = undefined;
    if (this.desk === 'Plans' || this.desk === 'Supply') this.speed = 0;
    this.refresh(message);
  }
  locate({ key, layer, army, group, ring, breakout, grand, run }: Locate) {
    this.desk = undefined;
    this.resetTarget();
    if (!this.map) return;
    this.map.layer = layer;
    if (run) {
      this.runningPhase = { op: run, phase: run.phase };
      this.speed = 24;
      this.panel = false;
      this.notice = '';
      this.map.fit(
        run.axes.flatMap((a) => a.path.map((k) => this.g.land[k])),
        true,
      );
      return;
    }
    if (grand) {
      this.grand = this.grandFocus = grand;
      this.speed = 0;
      this.panel = false;
      this.notice = '';
      this.map.fit(
        grand.op.axes.flatMap((a) => a.path.map((k) => this.g.land[k])),
        true,
      );
      return;
    }
    if (ring) {
      this.ring = ring;
      this.ringFocus = ring;
      this.speed = 0;
      this.panel = false;
      this.notice = '';
      this.map.fit(
        [...ring.inside, ...ring.objectives].map((k) => this.g.land[k]),
        true,
      );
      return;
    }
    if (army && breakout) {
      this.chooseArmy(army, false);
      this.propose(key, breakout);
      return;
    }
    if (group) {
      const units = this.armies.filter((a) => a.order?.schedule?.group === group);
      if (!units.length) return;
      this.chooseArmy(units[0], false);
      this.panel = false;
      this.notice = '';
      this.operationGroup = group;
      this.target = key;
      this.map.fit(
        units.flatMap((a) =>
          a.order!.path.flatMap((k, i) =>
            centerline(this.g.land[i ? a.order!.path[i - 1] : a.at], this.g.land[k]),
          ),
        ),
        true,
      );
      return;
    }
    if (army) this.chooseArmy(army, false);
    else {
      this.location = key;
      this.inspected = undefined;
      if (this.place.owner !== this.g.player) this.foreign = this.place.owner;
      this.switchTab('Province');
    }
    this.map.focus(key);
    if (this.isMobile) this.panel = false;
  }
  propose(target: string, mode: Mode, via = '') {
    if (!this.army || !target) return;
    const plan = estimate(this.g, this.army, target, mode, via);
    if (typeof plan === 'string') {
      this.toast(plan);
      return;
    }
    this.speed = 0;
    this.switchTab('Orders');
    this.plan = plan;
    this.target = target;
    if (this.map) {
      const path = [this.army.at, ...plan.path];
      this.map.fit(plan.path.flatMap((k, i) => centerline(this.g.land[path[i]], this.g.land[k])));
      document.querySelector('.panel .scroll')?.scrollTo(0, 0);
    }
  }
  advanceTime(n: number) {
    if (
      this.manual !== undefined ||
      this.intro ||
      this.dialog ||
      this.desk ||
      this.plan ||
      this.drafting ||
      this.pickingFront ||
      !this.g ||
      this.surveying
    )
      return;
    if (this.ring || this.grand) this.resetTarget();
    this.grandFocus = undefined;
    this.ringFocus = undefined;
    for (let i = 0; i < n; i++) {
      const start = this.g.hour;
      tick(this.g);
      if (this.g.hour !== start && !this.g.outcome && this.g.hour % 168 === 0) {
        if (saveCampaign(this.g, 'weekly')) this.weekly = this.slotLabel(this.g);
        else report(this.g, 'Weekly autosave failed. Check available browser storage.', true);
      }
      if (this.g.outcome) {
        this.speed = 0;
        this.dialog = 'Campaign result';
        break;
      }
      const running = this.runningPhase;
      const phaseEnded =
        running &&
        (running.op.phase !== running.phase ||
          running.op.state === 'Review' ||
          running.op.state === 'Awaiting orders' ||
          !this.g.ops.operations?.includes(running.op));
      const routed =
        this.g.log[0]?.hour > start && this.g.log.find((e) => e.hour > start && e.armyId);
      if (routed) {
        const unit = this.armies.find((a) => a.id === routed.armyId);
        if (unit?.rout) {
          for (const a of this.armies) if (a.rout?.hour === this.g.hour) this.map?.replayRetreat(a);
          if (this.army?.rout?.hour === this.g.hour && this.tab === 'Army')
            this.location = this.army.at;
          const pause = this.pauseOnContact || phaseEnded;
          if (pause) this.speed = 0;
          this.toast(
            (pause ? 'Clock paused · ' : '') +
              routed.message +
              ' Regrouping for ' +
              recoveryHours(this.g, unit) +
              'h.',
            unit,
          );
          if (pause) break;
        }
      }
      if (phaseEnded) {
        this.speed = 0;
        this.toast(
          running.op.name +
            ' · ' +
            (running.op.note || 'Phase complete. Review the next advance in Plans.'),
        );
        break;
      }
      if (this.pauseOnContact && this.g.log.some((e) => e.hour > start && e.urgent)) {
        this.speed = 0;
        this.pausedByAlert = true;
        this.toast('Clock paused · ' + this.g.log.find((e) => e.hour > start && e.urgent)!.message);
        break;
      }
    }
    if (!this.speed) this.runningPhase = undefined;
    if (this.operationGroup && !this.tracking.length) this.resetTarget();
    if (!this.army || !this.g.armies.includes(this.army)) {
      this.army = this.armies[0];
      this.code = 'HQ';
      if (this.tab === 'Front') this.tab = 'Army';
      this.resetTarget();
    }
    if (!this.fleet || !this.fleets.includes(this.fleet)) {
      this.fleet = this.fleets[0];
      this.navalPort = this.fleet?.at ?? '';
    }
    if (
      this.inspected &&
      (this.inspected.at !== this.location ||
        !this.g.armies.includes(this.inspected) ||
        !visible(this.g, this.inspected))
    )
      this.inspected = undefined;
  }
  @ViewChild(MapComponent) map?: MapComponent;
  atlas!: Atlas;
  g!: Game;
  army?: Army;
  fleet?: Fleet;
  navalMission: NavalMission = 'Patrol';
  navalPort = '';
  navalTarget = false;
  dockyard = '';
  readonly hulls = hulls;
  readonly activeNavalMissions: NavalMission[] = [
    'Patrol',
    'Raiding',
    'Strike',
    'Bombard',
    'Intercept',
    'Rebase',
  ];
  readonly shipSpecs = shipSpecs;
  readonly fleetSummary = fleetSummary;
  readonly fleetHealth = fleetHealth;
  readonly fleetFuel = fleetFuel;
  readonly countHull = countHull;
  get fleets() {
    return fleetsOf(this.g, this.g.player);
  }
  get dockyards() {
    return Object.values(this.g.land)
      .filter((p) => p.owner === this.g.player && fleetPort(p, this.g))
      .sort((a, b) => b.sites.port - a.sites.port || a.name.localeCompare(b.name));
  }
  get shipyardSlips() {
    return (this.g.shipyard ?? []).filter((s) => s.nation === this.g.player);
  }
  get navalActions() {
    return (this.g.ops.navalActions ?? []).slice(0, 6);
  }
  get fleetRange() {
    return this.fleet ? navalRadius(this.g, this.fleet, this.navalMission) : 0;
  }
  canNavalMission(m: NavalMission) {
    const f = this.fleet;
    if (!f) return false;
    if (m === 'Strike') return countHull(f, 'Carrier') > 0;
    if (m === 'Bombard') return countHull(f, 'Battleship') > 0 || countHull(f, 'Cruiser') > 0;
    return true;
  }
  get navalDestinations() {
    const f = this.fleet;
    if (!f) return [];
    const limit = navalRadius(this.g, f, this.navalMission);
    return Object.values(this.g.land)
      .filter((p) => {
        if (!p.coast) return false;
        if (
          this.navalMission === 'Rebase' &&
          (!friendly(this.g, this.g.player, p.owner) || !fleetPort(p, this.g))
        )
          return false;
        if (
          (this.navalMission === 'Strike' || this.navalMission === 'Bombard') &&
          !atWar(this.g, this.g.player, p.owner)
        )
          return false;
        if (p.name === f.base) return this.navalMission === 'Patrol';
        const r = seaRoute(this.g, this.g.player, f.base, p.name);
        return !!r && r.distance <= limit;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }
  chooseFleet(id: string, focus = true) {
    const found = this.fleets.find((f) => f.id === id);
    if (!found) return;
    this.fleet = found;
    this.navalMission = found.mission === 'Repair' ? 'Patrol' : found.mission;
    if (!this.canNavalMission(this.navalMission)) this.navalMission = 'Patrol';
    this.navalPort = found.target ?? found.at;
    if (!this.navalDestinations.some((p) => p.name === this.navalPort))
      this.navalPort = this.navalDestinations[0]?.name ?? found.base;
    if (focus) this.map?.focus(found.at);
  }
  chooseNavalMission(m: NavalMission) {
    this.navalMission = m;
    this.navalTarget = false;
    if (!this.navalDestinations.some((p) => p.name === this.navalPort))
      this.navalPort = this.navalDestinations[0]?.name ?? '';
  }
  aimFleet() {
    if (!this.fleet) return;
    this.navalTarget = true;
    if (this.isMobile) this.panel = false;
    this.map?.focus(this.fleet.at);
  }
  dispatchFleet() {
    if (!this.fleet || !this.navalPort) return;
    const error = orderFleet(this.g, this.fleet, this.navalMission, this.navalPort);
    this.refresh(error);
  }
  repairFleet() {
    if (!this.fleet) return;
    const error = orderFleet(this.g, this.fleet, 'Repair');
    this.refresh(error);
  }
  layDownShip(hull: Hull) {
    const port = this.dockyard || this.dockyards[0]?.name || '';
    const error = buildShip(this.g, port, hull);
    this.refresh(error);
  }
  code = 'HQ';
  zoom = 2.85;
  readonly levels = levels;
  readonly kits = kits;
  readonly equipment = equipment;
  readonly stances: Stance[] = ['Cautious', 'Balanced', 'Assault'];
  readonly posture = posture;
  readonly observation = observation;
  readonly atWar = atWar;
  readonly friendly = friendly;
  get level() {
    return zoomLevel(this.zoom);
  }
  get selection() {
    return this.army ? branch(this.army, this.code, this.zoom) : undefined;
  }
  get siblings() {
    const current = this.selection;
    return current && this.army
      ? elements(this.army, this.level).filter((s) => s.parent === current.parent)
      : [];
  }
  get chain() {
    const target = this.selection?.unit;
    return !this.army || !target
      ? []
      : organization(this.army)
          .filter(
            (s) =>
              target === s.unit ||
              target.code.startsWith(s.unit.code + '.') ||
              s.unit === this.army?.formation,
          )
          .map((s) => s.unit);
  }
  viewLevel(level: Echelon, code = this.code) {
    this.code = code;
    this.switchTab(level === 'Army' ? 'Army' : 'Command');
    this.map?.detail(level, this.army);
  }
  zoomChanged(value: number) {
    const previous = this.level;
    this.zoom = value;
    if (
      this.level !== previous &&
      this.army &&
      ['Army', 'Command'].includes(this.tab) &&
      !this.banner
    ) {
      this.tab = this.level === 'Army' ? 'Army' : 'Command';
    }
  }
  focusSubunit(code: string) {
    this.code = code;
    if (!this.panel && this.army) this.map?.focusArmy(this.army, true);
    this.switchTab('Command');
  }
  separate(unit: Formation) {
    if (!this.army) return;
    const result = detach(this.g, this.army, unit.code);
    if (typeof result === 'string') return this.toast(result);
    this.chooseArmy(result);
    this.refresh();
  }
  rejoin() {
    if (!this.army) return;
    const result = reunite(this.g, this.army);
    if (typeof result === 'string') return this.toast(result);
    this.chooseArmy(result);
    this.refresh();
  }
  issueKit(k: Kit) {
    if (this.army) this.refresh(useStores(this.g, this.army, k));
  }
  remaining(k: Kit) {
    const a = this.army!;
    const until =
      k === 'shells'
        ? a.supportUntil
        : k === 'trucks'
          ? a.truckUntil
          : k === 'bridges'
            ? a.bridgeUntil
            : 0;
    return Math.max(0, until - this.g.hour);
  }
  inspected?: Army;
  tab: Tab = 'Army';
  dialog?: Dialog;
  panel = innerWidth > 720;
  location = '';
  foreign = '';
  base = '';
  mission: Mission = 'Recon';
  mode?: Mode;
  airTarget = false;
  choice = 'DE';
  readonly startingForces = startingForces;
  readonly difficulties = difficulties;
  readonly paces = paces;
  readonly difficultyHelp = {
    Easy: 'Opponents defend and reinforce. They never launch attacks, even to retake lost ground.',
    Medium:
      'Only a country you attack can counterattack you. Orders and declarations alone do not count.',
    Hard: 'Countries at war can attack first on land or by sea. Neutral borders still hold.',
  };
  rules: CampaignRules = { ...defaults };
  openingOrders = false;
  readonly occupationLeft = occupationLeft;
  readonly supplyBase = supplyBase;
  readonly retaliationWarning = retaliationWarning;
  weekly = '';
  slotLabel(g: Game) {
    return g.countries[g.player].name + ' · ' + this.dateAt(g.hour);
  }
  changeRules(change: Partial<CampaignRules>) {
    this.rules = { ...this.rules, ...change };
    if (this.dialog !== 'Campaign') return;
    this.speed = 0;
    setRules(this.g, this.rules);
    refreshSupply(this.g);
    this.revision++;
  }
  target = '';
  revision = 0;
  speed = 0;
  previous = 1;
  speeds = [0, 1, 2, 5, 24];
  pausedByAlert = false;
  notice = '';
  retreatNotice?: Army;
  failure = '';
  hasSave = false;
  private timer = 0;
  private dismiss = 0;
  readonly tabs: [Tab, string][] = [
    ['Army', 'Swords'],
    ['Navy', 'Anchor'],
    ['Industry', 'Factory'],
    ['Diplomacy', 'Handshake'],
    ['Air ops', 'Plane'],
  ];
  readonly actions: [Action, string][] = [
    ['Influence', 'Influence'],
    ['Lend-lease', 'Lend-lease'],
    ['Invite', 'Alliance'],
    ['Pact', 'Pact'],
    ['Staging', 'Staging rights'],
    ['Trade', 'Trade'],
    ['Embargo', 'Embargo'],
  ];
  readonly modes: [Mode, string, string][] = [
    ['March', 'Footprints', '22 km/day · standard advance'],
    ['Motorized', 'Truck', '68 km/day · burns fuel'],
    ['Forced', 'ChevronsUp', '+45% speed · high fatigue'],
    ['Rail', 'TrainFront', '20 coal · 3 days to reassemble'],
    ['Transport', 'Anchor', '24 fuel · embark at a port'],
    ['Evacuate', 'Shield', 'Return by sea · lose 88% equipment'],
  ];
  readonly buildings = buildings;
  readonly majorOilfields = majorOilfields;
  readonly climateZone = climateZone;
  readonly sites = Object.keys(buildings) as Installation[];
  readonly resources = resources;
  readonly materials = Object.keys(resources) as Resource[];
  readonly missions = missions;
  readonly tech = tech;
  readonly menu: [Dialog, string][] = [
    ['National report', 'ChartNoAxesColumn'],
    ['Technology', 'Radar'],
  ];
  readonly round = Math.round;
  readonly floor = Math.floor;
  readonly distanceText = distanceText;
  readonly supplyDistance = supplyDistance;
  readonly ceil = Math.ceil;
  readonly quantity = (v: number) => fmtNumber.format(Math.round(v));
  readonly count = (v: number) =>
    v >= 1000000
      ? (v / 1000000).toFixed(1) + 'M'
      : v >= 1000
        ? (v / 1000).toFixed(0) + 'k'
        : String(Math.round(v));
  readonly divisions = (a: Army) => elements(a, 'Division').length;
  readonly dateAt = (hour: number) => fmtDate.format(new Date(Date.UTC(1939, 8, 1, 6 + hour)));
  readonly timeAt = (hour: number) => String((6 + hour) % 24).padStart(2, '0') + ':00';
  get nation() {
    return this.g.countries[this.g.player];
  }
  get other() {
    return this.g.countries[this.foreign];
  }
  get place() {
    return this.g.land[this.location];
  }
  get countries() {
    return Object.values(this.g.countries);
  }
  get diplomacyCountries() {
    return Object.values(this.g.countries)
      .filter((c) => c.id !== this.g.player)
      .sort((a, b) => {
        const aw = atWar(this.g, this.g.player, a.id) ? 0 : 1;
        const bw = atWar(this.g, this.g.player, b.id) ? 0 : 1;
        return aw - bw || a.name.localeCompare(b.name);
      });
  }
  get armies() {
    return armyOf(this.g, this.g.player);
  }
  get idleArmies() {
    return this.armies.filter((a) => !a.order && !a.fighting && !a.assembling && !a.post);
  }
  armyStatus(a: Army): string {
    const sup = !a.supply ? ' · ⚠ Cut off' : a.supply < 40 ? ' · Low supply' : '';
    if (a.fighting) return '⚔ In combat' + sup;
    if (a.rout) return 'Regrouping after retreat' + sup;
    if (a.assembling) return `Reassembling (${a.assembling}d)` + sup;
    if (a.order?.schedule?.waiting) return `Scheduled → ${a.order.path.at(-1)}` + sup;
    if (a.order) return `${a.order.mode} → ${a.order.path.at(-1)}` + sup;
    if (a.post) return `Holding front (${a.dug ? 'Dug in ' + a.dug : 'Post'})` + sup;
    if (a.dug) return `Dug in Lv. ${a.dug}` + sup;
    return 'Idle · Ready for orders' + sup;
  }
  nextIdle() {
    const idle = this.idleArmies;
    if (!idle.length) return this.toast('All field armies currently have orders or posts.');
    const idx = this.army ? idle.indexOf(this.army) : -1;
    this.chooseArmy(idle[(idx + 1) % idle.length]);
  }
  smartMode(a: Army, destination: string, preferred?: Mode): Mode {
    if (preferred && typeof checkRoute(this.g, a, destination, preferred) !== 'string')
      return preferred;
    const primary: Mode =
      a.armor && this.nation.stock.oil >= 5 && a.equipment >= 25 ? 'Motorized' : 'March';
    if (typeof checkRoute(this.g, a, destination, primary) !== 'string') return primary;
    if (primary === 'Motorized' && typeof checkRoute(this.g, a, destination, 'March') !== 'string')
      return 'March';
    if (typeof checkRoute(this.g, a, destination, 'Transport') !== 'string') return 'Transport';
    return preferred ?? primary;
  }
  get provinceReconBase(): string | undefined {
    const p = this.place;
    if (!p || observation(this.g, p) || this.nation.airReady > this.g.hour) return undefined;
    if (this.nation.stock.oil < 12 || this.nation.wing < 10) return undefined;
    return Object.values(this.g.land)
      .filter(
        (b) =>
          b.owner === this.g.player &&
          b.damage < 75 &&
          !['Fog', 'Storm', 'Blizzard'].includes(b.weather) &&
          (b.sites.airbase > 0 || b.name === this.nation.capital) &&
          km(b, p) <= radius(this.g, b, 'Recon'),
      )
      .sort((a, b) => km(a, p) - km(b, p))[0]?.name;
  }
  reconProvince() {
    const base = this.provinceReconBase;
    if (!base) return;
    const err = sortie(this.g, base, this.location, 'Recon');
    this.refresh(err);
  }
  declareOnProvinceOwner() {
    if (!this.place || this.place.owner === this.g.player) return;
    this.foreign = this.place.owner;
    this.show('Confirm war');
  }
  requestProvinceStaging() {
    if (!this.place || this.place.owner === this.g.player) return;
    this.foreign = this.place.owner;
    this.relations('Staging');
  }
  get industry() {
    return available(this.g, this.nation);
  }
  get enemies() {
    return this.nation.wars.map((k) => this.g.countries[k].name).join(', ') || 'None';
  }
  get controlled() {
    return Object.values(this.g.land).filter((p) => p.owner === this.g.player);
  }
  get bases() {
    return Object.values(this.g.land).filter(
      (p) => friendly(this.g, this.g.player, p.owner) && radius(this.g, p, this.mission) > 0,
    );
  }
  get range() {
    return this.g.land[this.base] ? radius(this.g, this.g.land[this.base], this.mission) : 0;
  }
  get currentTech() {
    return dateCode(this.g);
  }
  get isHQ() {
    return this.location === 'Rastenburg' && wolf(this.g);
  }
  get isWar() {
    return atWar(this.g, this.g.player, this.foreign);
  }
  get isMobile() {
    return window.innerWidth <= 720 || window.innerHeight <= 510;
  }
  get stats() {
    const a = this.army!;
    return [
      { name: 'Morale', icon: 'Shield', value: a.morale, color: '#85c392' },
      { name: 'Supply', icon: 'Package', value: a.supply, color: '#81b5d9' },
      { name: 'Fatigue', icon: 'Zap', value: a.fatigue, color: '#ddac6e' },
      { name: 'Equipment', icon: 'Wrench', value: a.equipment, color: '#b3bbc1' },
    ];
  }
  get attackAdvice(): TacticalAdvice | undefined {
    return this.army && this.plan ? assessAttack(this.g, this.army, this.plan) : undefined;
  }
  get activeCombat() {
    return this.army ? assessActiveBattle(this.g, this.army) : undefined;
  }
  get placeFrontage() {
    return this.place ? frontage(this.place, 1) : 0;
  }
  get placeDefenders() {
    return this.g.armies
      .filter(
        (a) =>
          a.at === this.location && atWar(this.g, this.g.player, a.nation) && visible(this.g, a),
      )
      .reduce((sum, a) => sum + a.troops, 0);
  }
  supportPreview(
    action:
      | { kind: 'shells' | 'bridges' | 'trucks' }
      | { kind: 'recon' | 'bomb' | 'cover'; base: string; target: string }
      | { kind: 'bombard'; fleet: Fleet; target: string },
  ) {
    if (!this.army) return;
    const error = applyTacticalSupport(this.g, this.army, action);
    this.refresh(error);
    if (!error && this.plan) {
      this.propose(this.plan.target, this.plan.mode, this.plan.via);
    }
  }
  coordinateFlank(target: string) {
    this.speed = 0;
    this.showDesk('Plans', target);
  }
  sendFlanker(flanker: Army, target: string) {
    const mode = flanker.armor && this.nation.stock.oil > 15 ? 'Motorized' : 'March';
    const error = assign(this.g, flanker, target, mode);
    if (error) return this.toast(error);
    report(this.g, `${flanker.name} advancing on ${target} to open a second front.`);
    this.refresh();
  }
  get status() {
    const a = this.army;
    if (!a) return '';
    if (!a.supply) return 'Encircled · ' + rationTime(this.g, a) + ' of rations';
    if (a.rout) return 'Regrouping · Move in ' + recoveryHours(this.g, a) + 'h';
    if (a.assembling) return 'Refitting · Move in ' + recoveryHours(this.g, a) + 'h';
    if (a.fighting) {
      const c = this.activeCombat;
      const place = a.order?.progress === 1 ? a.order.path[0] : a.at;
      return c ? `Fighting ${c.enemy} at ${place}` : 'In combat at ' + place;
    }
    if (a.order?.schedule?.waiting) return reserveStatus(a.order, this.g.hour);
    if (a.order?.resting) return 'Resting en route to ' + a.order.path.at(-1);
    if (a.order?.deployment) return a.order.deployment + ' · March to ' + a.order.path.at(-1);
    if (a.post === a.at) return 'Dug in · Hold Front at ' + a.at;
    if (a.order) return a.order.mode + ' to ' + a.order.path.at(-1);
    return a.dug ? 'Dug in at ' + a.at : 'Holding at ' + a.at;
  }
  get banner() {
    if (this.pickingFront) return 'Hold Front · Select ' + this.pickingFront + ' sector';
    if (this.mode) return this.mode + ' · Select destination';
    if (this.airTarget) return this.mission + ' · Select target';
    if (this.navalTarget) return this.navalMission + ' · Select coastal harbor';
    return '';
  }
  async ngOnInit() {
    try {
      const [res, detail, fronts] = await Promise.all([
        fetch('assets/theater.json'),
        fetch('assets/atlas-detail.json'),
        fetch('assets/frontiers.json'),
      ]);
      if (!res.ok || !detail.ok || !fronts.ok) throw new Error();
      this.atlas = await res.json();
      const boundaries = await fronts.json();
      for (const [name, p] of Object.entries(this.atlas.provinces)) p.boundaries = boundaries[name];
      attachGeography(this.atlas, await detail.json());
      this.hasSave = !!loadCampaign(this.atlas);
      const weekly = loadCampaign(this.atlas, 'weekly');
      if (weekly) this.weekly = this.slotLabel(weekly);
      this.begin(campaign(this.atlas));
      this.timer = window.setInterval(() => {
        if (this.speed && !document.hidden) this.advanceTime(this.speed);
      }, 500);
    } catch {
      this.failure = 'Could not load the theater. Reload the page to retry.';
    }
  }
  ngOnDestroy() {
    clearInterval(this.timer);
    clearTimeout(this.dismiss);
  }
  startNew() {
    this.begin(
      campaign(this.atlas, this.choice, { ...this.rules, openingOrders: this.openingOrders }),
    );
  }
  begin(g: Game) {
    this.grandFocus = undefined;
    this.planFocus = '';
    this.runningPhase = undefined;
    this.ringFocus = undefined;
    this.surveying = false;
    this.desk = undefined;
    recordContacts(g);
    this.code = 'HQ';
    this.zoom = 2.85;
    this.g = g;
    this.speed = 0;
    this.previous = 1;
    this.choice = g.player;
    this.army = this.armies[0];
    this.fleet = this.fleets[0];
    this.navalMission = 'Patrol';
    this.navalPort = this.fleet?.at ?? '';
    this.dockyard = this.dockyards[0]?.name ?? '';
    this.location = this.army?.at ?? this.nation.capital;
    this.foreign = g.player === 'DE' ? 'PL' : 'DE';
    this.tab = 'Army';
    this.dialog = g.outcome ? 'Campaign result' : undefined;
    this.mission = 'Recon';
    this.base = this.nation.capital;
    this.inspected = undefined;
    this.panel = !this.isMobile;
    this.resetTarget();
    this.notice = '';
    this.revision++;
  }
  speedTo(n: number, fromUi = false) {
    if (
      this.dialog ||
      this.desk ||
      this.plan ||
      this.surveying ||
      this.drafting ||
      this.pickingFront
    ) {
      if (fromUi && n > 0) {
        if (this.plan) this.toast('Issue or cancel the route preview first to advance time.');
        else if (this.desk) this.toast('Close Headquarters first to advance time.');
        else if (this.dialog) this.toast('Close the open menu first to advance time.');
      }
      return;
    }
    this.runningPhase = undefined;
    this.pausedByAlert = false;
    this.speed = n;
    if (n) this.previous = n;
  }
  stepClock(hours: number) {
    if (this.plan) return this.toast('Issue or cancel the route preview first to advance time.');
    if (this.desk) return this.toast('Close Headquarters first to advance time.');
    if (this.dialog) return this.toast('Close the open menu first to advance time.');
    this.pausedByAlert = false;
    this.speed = 0;
    this.advanceTime(hours);
  }
  resumeAfterAlert() {
    this.notice = '';
    this.pausedByAlert = false;
    this.speedTo(this.previous || 1, true);
  }
  findArmy(id: string) {
    const unit = this.armies.find((a) => a.id === id);
    if (!unit) return this.toast('This formation is no longer a separate field command.');
    this.speed = 0;
    this.dialog = undefined;
    this.desk = undefined;
    this.notice = '';
    if (this.surveying) this.map?.closeSurvey();
    this.chooseArmy(unit, false);
    if (unit.rout) {
      this.panel = !this.isMobile;
      this.map?.replayRetreat(unit, this.panel ? 'panel' : 'overview');
      this.tab = 'Army';
    } else this.map?.focusArmy(unit, true);
  }
  toast(message: string, retreat?: Army) {
    this.notice = message;
    this.retreatNotice = retreat;
    clearTimeout(this.dismiss);
    this.dismiss = window.setTimeout(() => (this.notice = ''), retreat ? 12000 : 3600);
  }
  refresh(message?: string) {
    this.revision++;
    recordContacts(this.g);
    resolveObjectives(this.g);
    refreshSupply(this.g);
    economy(this.g, false);
    this.toast(message || this.g.log[0].message);
  }
  save() {
    if (saveCampaign(this.g)) {
      this.hasSave = true;
      this.dialog = undefined;
      this.toast('Campaign saved on this device.');
    } else this.toast('Storage unavailable. Campaign was not saved.');
  }
  load(slot: 'weekly' | 'manual' = 'manual') {
    const g = loadCampaign(this.atlas, slot);
    if (g) this.begin(g);
    else this.toast('No compatible save found.');
  }
  exportSave() {
    const blob = new Blob([serializeCampaign(this.g)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `battleground-${this.g.player.toLowerCase()}-day-${1 + Math.floor(this.g.hour / 24)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    this.toast('Downloaded campaign save file (.json).');
  }
  async importSave(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const raw = await file.text();
    const g = importCampaign(this.atlas, raw);
    if (g) {
      this.hasSave = true;
      this.begin(g);
      this.toast('Imported campaign save file.');
    } else this.toast('Invalid or incompatible save file.');
  }
  show(name: Dialog) {
    if (this.surveying) this.map?.closeSurvey();
    this.dialog = name;
    this.openingOrders = false;
    this.rules = { difficulty: this.g.difficulty, pace: this.g.pace };
    this.choice = this.g.player;
  }
  close() {
    if (this.dialog === 'Campaign result' && this.g.outcome === 'Defeat') {
      this.dialog = 'Campaign';
      return;
    }
    this.dialog = undefined;
  }
  togglePanel() {
    if (this.tab === 'Front') {
      const line = this.lineView;
      this.switchTab('Army');
      this.panel = false;
      if (line?.length)
        this.map?.fit(
          line.map((k) => this.g.land[k]),
          true,
          7,
        );
      this.tab = 'Army';
      return;
    }
    this.panel = !this.panel;
    this.resetTarget();
    if (this.panel && this.isMobile && this.army) this.map?.focusArmy(this.army, true);
  }
  resetTarget() {
    this.pickingFront = undefined;
    this.operationGroup = '';
    this.grand = undefined;
    this.ring = undefined;
    this.plan = undefined;
    this.mode = undefined;
    this.airTarget = false;
    this.navalTarget = false;
    this.target = '';
  }
  switchTab(tab: Tab) {
    if (this.tab !== tab) document.querySelector('.panel .scroll')?.scrollTo(0, 0);
    this.tab = tab;
    this.panel = true;
    this.resetTarget();
    if (tab === 'Army') this.location = this.army?.at ?? this.nation.capital;
    if (tab === 'Navy') {
      if (!this.fleet || !this.fleets.includes(this.fleet)) this.fleet = this.fleets[0];
      if (!this.dockyards.some((p) => p.name === this.dockyard))
        this.dockyard = this.dockyards[0]?.name ?? '';
      if (this.fleet && !this.navalDestinations.some((p) => p.name === this.navalPort))
        this.navalPort = this.navalDestinations[0]?.name ?? this.fleet.at;
    }
    if (tab === 'Industry' && this.place.owner !== this.g.player)
      this.location = this.nation.capital;
    if (tab === 'Air ops') this.chooseMission(this.mission);
  }
  chooseArmy(a: Army, focus = true) {
    this.army = a;
    this.code = a.formation.code;
    this.switchTab('Army');
    if (focus || (this.isMobile && this.level !== 'Army')) this.map?.focusArmy(a, true);
  }
  cycle(direction: number) {
    const list = this.armies;
    if (!list.length) return;
    this.chooseArmy(list[(list.indexOf(this.army!) + direction + list.length) % list.length]);
  }
  pick({
    province: p,
    army,
    fleet,
    battle,
    quick,
  }: {
    province: Province;
    army?: Army;
    fleet?: Fleet;
    battle?: string;
    quick: boolean;
  }) {
    if (this.dialog) return;
    if (
      battle &&
      !this.pickingFront &&
      !this.airTarget &&
      !this.navalTarget &&
      !this.mode &&
      !quick
    ) {
      this.showDesk('Battles');
      return;
    }
    if (this.pickingFront) {
      if (this.pickingFront === 'first') {
        if (!this.frontier.includes(p))
          return this.toast('Choose a highlighted friendly frontier sector.');
        this.selectFirst(p.name);
        this.pickingFront = 'last';
        this.map?.fit(
          this.ends.map((k) => this.g.land[k]),
          true,
        );
      } else {
        if (!this.ends.includes(p.name))
          return this.toast('Choose a highlighted sector within reach.');
        this.pickingFront = undefined;
        this.panel = true;
        this.selectLast(p.name);
      }
      return;
    }
    if (this.grand) {
      this.showDesk('Plans');
      return;
    }
    if (this.ring) {
      this.showDesk('Supply');
      return;
    }
    if (this.airTarget) {
      this.target = p.name;
      this.airTarget = false;
      this.panel = true;
      return;
    }
    if (this.navalTarget) {
      if (!p.coast) return this.toast('Select a coastal harbor or sea approach.');
      this.navalPort = p.name;
      this.navalTarget = false;
      this.panel = true;
      return;
    }
    if ((this.tab === 'Orders' || this.mode || this.plan || quick) && this.army) {
      if (
        !quick &&
        !this.mode &&
        !this.plan &&
        army?.nation === this.g.player &&
        army !== this.army
      ) {
        this.chooseArmy(army, false);
        return;
      }
      if (p.name === this.army.at && !quick) return;
      const chosen = this.smartMode(this.army, p.name, this.mode ?? this.plan?.mode);
      if (quick && !maritime(chosen)) this.order(p.name, chosen);
      else this.propose(p.name, chosen);
      return;
    }
    if (this.tab === 'Navy' && this.panel) {
      if (fleet?.nation === this.g.player) this.chooseFleet(fleet.id, false);
      else if (p.coast) this.navalPort = p.name;
      return;
    }
    if (fleet?.nation === this.g.player && !army) {
      this.switchTab('Navy');
      this.chooseFleet(fleet.id, false);
      return;
    }
    if (this.tab === 'Industry' && this.panel && p.owner === this.g.player) {
      this.location = p.name;
      return;
    }
    if (this.tab === 'Diplomacy' && this.panel && p.owner !== this.g.player) {
      this.foreign = p.owner;
      return;
    }
    if (this.tab === 'Air ops' && this.panel) {
      if (this.bases.some((b) => b.name === p.name)) this.base = p.name;
      else this.target = p.name;
      return;
    }
    if (army?.nation === this.g.player) {
      this.chooseArmy(army, false);
      return;
    }
    this.location = p.name;
    this.inspected = army;
    if (p.owner !== this.g.player) this.foreign = p.owner;
    this.switchTab('Province');
  }
  arm(mode: Mode) {
    this.plan = undefined;
    this.target = '';
    this.mode = mode;
    this.airTarget = false;
    if (this.isMobile) this.panel = false;
  }
  order(name: string, mode: Mode, via = '') {
    if (!this.army) return;
    const error = assign(this.g, this.army, name, mode, via);
    if (error) {
      this.toast(error);
      return;
    }
    report(
      this.g,
      this.army.name + ' · ' + mode + ' to ' + name + (via ? ' via ' + via : '') + '.',
    );
    this.switchTab('Army');
    if (this.isMobile) this.panel = false;
    this.refresh();
  }
  stop(dig = false) {
    const a = this.army;
    if (!a) return;
    if (a.order && maritime(a.order.mode)) return this.toast('Embarkation is already under way.');
    a.order = undefined;
    if (!dig || a.post !== a.at) a.post = undefined;
    a.dug = dig ? Math.max(1, a.dug) : 0;
    report(this.g, a.name + (dig ? ' is entrenching at ' : ' halted at ') + a.at + '.');
    this.refresh();
  }
  resupply() {
    if (this.army) this.refresh(reinforce(this.g, this.army));
  }
  raise() {
    const error = recruit(this.g);
    if (!error) this.chooseArmy(this.armies.at(-1)!);
    this.refresh(error);
  }
  cost(k: Installation) {
    return quote(this.g, this.place, k);
  }
  construct(k: Installation) {
    this.refresh(build(this.g, this.place, k));
  }
  inspect(key: string) {
    this.location = key;
    this.map?.focus(key);
  }
  relations(action: Action) {
    if (action === 'Declare war' && this.dialog !== 'Confirm war') {
      this.show('Confirm war');
      return;
    }
    this.dialog = undefined;
    this.refresh(negotiate(this.g, this.foreign, action));
  }
  actionTitle(action: Action, label: string) {
    const existing =
      action === 'Embargo'
        ? this.nation.embargo
        : action === 'Trade'
          ? this.nation.trade
          : action === 'Pact'
            ? this.nation.pact
            : action === 'Staging'
              ? this.nation.access
              : [];
    if (action === 'Invite')
      return this.nation.side === 'Neutral' ? 'Join coalition' : 'Invite to alliance';
    return (existing.includes(this.foreign) ? 'End ' : '') + label;
  }
  chooseMission(m: Mission) {
    this.resetTarget();
    this.mission = m;
    if (!this.bases.some((p) => p.name === this.base)) this.base = this.bases[0]?.name ?? '';
  }
  canUse(m: Mission) {
    return unlocked(this.g, m);
  }
  get airCost() {
    return (
      '12 fuel' +
      (isRocket(this.mission)
        ? ' · 8 rare metals'
        : this.mission === 'Atomic'
          ? ' · 40 uranium'
          : '')
    );
  }
  get distance() {
    return this.target && this.base
      ? Math.round(km(this.g.land[this.target], this.g.land[this.base]))
      : 0;
  }
  aim() {
    this.airTarget = true;
    this.target = '';
    if (this.isMobile) this.panel = false;
    this.map?.focus(this.base);
  }
  launch() {
    const error = sortie(this.g, this.base, this.target, this.mission);
    if (!error) this.target = '';
    this.refresh(error);
  }
  @HostListener('window:keydown', ['$event']) keys(e: KeyboardEvent) {
    if (this.manual !== undefined || this.series !== undefined || this.intro) return;
    if (this.g && (e.key === '?' || e.key === 'F1') && !(e.target instanceof HTMLInputElement)) {
      e.preventDefault();
      this.manual = this.lesson;
      return;
    }
    if (
      (e.key !== 'Escape' &&
        (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement)) ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey
    )
      return;
    if (e.key === 'Escape') {
      if (this.desk) this.desk = undefined;
      else if (this.plan) this.switchTab('Orders');
      else if (this.dialog) this.close();
      else if (this.pickingFront) this.cancelPick();
      else if (this.tab === 'Front') this.switchTab('Army');
      else if (this.surveying) this.map?.closeSurvey();
      else if (this.operationGroup || this.ring || this.grand) this.leaveOverview();
      else if (this.mode || this.airTarget || this.navalTarget) {
        this.resetTarget();
        this.panel = true;
      } else if (this.map?.layersOpen) this.map.layersOpen = false;
      else this.togglePanel();
      return;
    }
    if (this.dialog || this.desk || !this.g || this.plan) return;
    if (e.key.toLowerCase() === 'b' && !this.banner) {
      this.openSeries();
      return;
    }
    if (e.key.toLowerCase() === 'r' && !this.banner && !this.operationGroup) {
      if (this.surveying) this.map?.closeSurvey();
      else this.map?.openSurvey();
      return;
    }
    if (e.key === '.' || e.key === '>') {
      this.speed = 0;
      this.advanceTime(e.shiftKey ? 24 : 1);
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) this.speedTo(this.speed ? 0 : this.previous);
    }
    if (['1', '2', '5'].includes(e.key)) this.speedTo(+e.key);
    if (e.key === '4') this.speedTo(24);
    if (e.key === '+' || e.key === '=') this.map?.zoomBy(1.25);
    if (e.key === '-') this.map?.zoomBy(0.8);
    if (e.key === 'ArrowRight') this.map?.pan(65, 0);
    if (e.key === 'ArrowLeft') this.map?.pan(-65, 0);
    if (e.key === 'ArrowDown') this.map?.pan(0, 65);
    if (e.key === 'ArrowUp') this.map?.pan(0, -65);
  }
}
