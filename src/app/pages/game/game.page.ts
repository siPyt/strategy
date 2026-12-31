import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  afterNextRender,
  inject,
  Injector,
  Component,
  EventEmitter,
  HostListener,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
} from '@angular/core';
import { IonApp } from '@ionic/angular/standalone';
import { MapComponent } from '../../components/map/map.component';
import { Icon } from '../../components/icon.component';
import { ManualComponent } from '../../components/manual/manual.component';
import { BeforeYouBeginComponent } from '../../components/manual/intro.component';
import { BattlegroundsComponent } from '../../components/battlegrounds/battlegrounds.component';
import { battlegrounds } from '../../components/battlegrounds/battlegrounds';
import { DrillComponent } from '../../components/battlegrounds/drill.component';
import { BattleRoomComponent } from '../../components/battle-room/battle-room.component';
import { battleWatch } from '../../services/battle-room.service';
import { BattleTrial, TrialPlace, TrialSide } from '../../services/battle-trial.service';
import { DrillOrder } from '../../models/field-drills';
import { Exercise, FieldDrill } from '../../services/drill.service';
import { recordDrill, suspendCampaign, takeSuspendedCampaign } from '../../services/drill-storage';
import type { Destination } from '../../components/manual/topics';
import {
  Action,
  Atlas,
  Battle,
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
  TheaterId,
  TheaterPosture,
  armyOf,
  inAssault,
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
import { plan, posture } from '../../services/planning.service';
import { Directive, flankDirective, reserveStatus } from '../../services/orders.service';
import {
  attachGeography,
  centerline,
  distanceText,
  supplyDistance,
} from '../../services/geography.service';
import { StaffComponent, Desk, desks, Locate } from '../../components/staff/staff.component';
import { PowerComponent } from '../../components/staff/power.component';
import { FieldOrdersComponent } from '../../components/staff/field-orders.component';
import { orderText, standingOrder } from '../../services/field-orders.service';
import { nextCouncil, week } from '../../services/council.service';
import {
  weaponName,
  commandProfile,
  fieldPriority,
  priorities,
} from '../../services/command.service';
import { airPlans, airGroup, hangars, raidPhase } from '../../services/carrier.service';
import { threatenedPocket } from '../../services/encirclement.service';
import type { RingView } from '../../components/staff/encirclement.component';
import type { GrandView } from '../../components/staff/grand.component';
import type { GrandOperation } from '../../models/game.types';
import { MarchPlan, previewMarch, issueMarch, roadMarch } from '../../services/rear-guard.service';
import { RearGuardComponent } from '../../components/staff/rear-guard.component';
import {
  directives,
  objectives,
  resolveObjectives,
  trackObjective,
} from '../../services/operations.service';
import type { ObjectiveCommand } from '../../components/staff/objectives.component';
import { recordContacts } from '../../services/recon.service';
import {
  FrontPlan,
  corpsCount,
  frontier,
  frontUnits,
  headquarters,
  holdFront,
  regroup,
  returnToParent,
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
  planNavy,
  shipSpecs,
} from '../../services/navy.service';
import { seaRoute } from '../../services/sea.service';
import {
  THEATERS,
  TheaterSummary,
  activeTheaters,
  armyPosture,
  convergeTheaterAttack,
  entrenchTheater,
  fleetDelegated,
  focusOnTheater,
  primaryTheater,
  priorityQueue,
  sectorTheater,
  setTheaterPosture,
} from '../../services/theater-command.service';
import {
  Maneuver,
  ManeuverAxis,
  StrikePreview,
  discoverManeuvers,
  executeManeuver,
  launchStrikeGroup,
  previewStrikeGroup,
} from '../../services/maneuvers.service';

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
  | 'Front'
  | 'Theaters'
  | 'Field orders'
  | 'Maneuvers';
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
  selector: 'battle-campaign',
  imports: [
    IonApp,
    MapComponent,
    Icon,
    StaffComponent,
    PowerComponent,
    RearGuardComponent,
    FieldOrdersComponent,
    ManualComponent,
    BeforeYouBeginComponent,
    BattlegroundsComponent,
    DrillComponent,
    BattleRoomComponent,
  ],
  templateUrl: './game.page.html',
  styleUrl: './game.page.scss',
})
export class GamePage implements OnInit, OnDestroy {
  @Output() logout = new EventEmitter<void>();
  signOutWarRoom() {
    this.speed = 0;
    this.dialog = undefined;
    this.logout.emit();
  }
  readonly desks = desks;
  readonly week = week;
  readonly airGroup = airGroup;
  readonly airPlans = airPlans;
  readonly hangars = hangars;
  readonly raidPhase = raidPhase;
  readonly weaponName = weaponName;
  readonly commandProfile = commandProfile;
  readonly fieldPriority = fieldPriority;
  readonly orderText = orderText;
  readonly standingOrder = standingOrder;
  fieldOrders(a: Army) {
    this.speed = 0;
    if (a !== this.army) this.chooseArmy(a, false);
    this.switchTab('Field orders');
  }
  readonly priorities = priorities;
  private readonly changeDetector = inject(ChangeDetectorRef);
  councilPage = 0;
  councilSite = '';
  council(page = 0, site = '') {
    if (this.drill || this.drafting || this.pickingFront || this.plan || this.surveying) return;
    this.speed = 0;
    this.runningPhase = undefined;
    this.councilPage = page;
    this.councilSite = site;
    this.showDesk('Council');
  }
  advanceWeek() {
    if (this.drill || this.desk !== 'Council') return;
    const end = nextCouncil(this.g);
    this.desk = undefined;
    // Retire the prior week's selections and intelligence before a new council opens.
    this.changeDetector.detectChanges();
    this.pausedByAlert = false;
    this.speed = 0;
    this.advanceTime(end - this.g.hour);
    if (this.g.hour === end && !this.g.outcome && !this.pausedByAlert) this.council(3);
  }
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
  @ViewChild(DrillComponent) drillPanel?: DrillComponent;
  private readonly injector = inject(Injector);
  private suspended?: { game: Game; army?: Army; fleet?: Fleet; panel: boolean };
  drill?: FieldDrill;
  drillRecord?: string;
  recoverable = false;

  quickDrill() {
    this.drillBattle(
      battlegrounds.find((b) => b.drill.nation === this.g.player) ?? battlegrounds[0],
    );
  }

  drillBattle(battle: Exercise) {
    this.series = undefined;
    if (!this.suspended) {
      this.suspended = { game: this.g, army: this.army, fleet: this.fleet, panel: this.panel };
      this.recoverable = suspendCampaign(this.g);
    }
    const run = new FieldDrill(this.atlas, battle, this.suspended.game);
    this.drill = run;
    this.drillRecord = undefined;
    this.begin(run.game);
    const units = [...this.armies, ...this.fleets];
    const first = run.plan.orders[0].unit;
    const army = this.armies.find((a) => a.id === first);
    if (army) this.chooseArmy(army, false);
    else {
      this.chooseFleet(first, false);
      this.switchTab('Navy');
    }
    const frame = run.plan.orders.flatMap((o) => [
      this.g.land[o.place],
      this.g.land[units.find((u) => u.id === o.unit)!.at],
    ]);
    afterNextRender(
      () => {
        if (this.drill !== run) return;
        this.map?.fit(frame, false, 3.85);
        this.drillPanel?.open();
      },
      { injector: this.injector },
    );
  }

  leaveDrill() {
    if (!this.suspended) return;
    const { game, army, fleet, panel } = this.suspended;
    this.drill = undefined;
    this.suspended = undefined;
    takeSuspendedCampaign(this.atlas);
    this.begin(game);
    if (army) this.chooseArmy(army, false);
    if (fleet) this.chooseFleet(fleet.id, false);
    this.panel = panel;
    this.toast('Campaign restored · Clock paused.');
  }

  reviewOrder(order: DrillOrder) {
    this.speed = 0;
    if (this.surveying) this.map?.closeSurvey();
    this.notice = '';
    const { unit, place, kind } = order;
    if ('mode' in order) {
      const army = this.armies.find((a) => a.id === unit);
      if (!army) return this.toast('Command unavailable. Choose another formation.');
      this.chooseArmy(army, false);
      if (army.at !== place && !army.order && !this.drill?.result) {
        this.propose(place, order.mode);
        return;
      }
      if (kind === 'Dig in' && army.at === place && !army.dug) {
        this.toast('Select Dig in, then hold until entrenchment reaches level 2.');
      }
    } else {
      const fleet = this.fleets.find((f) => f.id === unit);
      if (!fleet) return this.toast('Fleet unavailable. Choose another task force.');
      this.chooseFleet(unit, false);
      this.switchTab('Navy');
      if (!fleet.target && !this.drill?.result && this.canNavalMission(order.kind)) {
        this.chooseNavalMission(order.kind);
        if (this.navalDestinations.some((p) => p.name === place)) this.navalPort = place;
        else {
          this.navalPort = '';
          this.toast('Target unavailable. Check your base, range and control of the port.');
        }
      } else if (fleet.target && fleet.target !== place) {
        this.toast('Wait for arrival at ' + fleet.target + ' before changing orders.');
      }
    }
    this.map?.focus(place);
    afterNextRender(
      () => {
        const selector = kind === 'Dig in' ? '.dig' : '.dispatch';
        document.querySelector('.panel ' + selector)?.scrollIntoView({ block: 'center' });
      },
      { injector: this.injector },
    );
  }

  private checkDrill() {
    if (!this.drill || this.drill.result) return;
    const prompt = this.drill.check();
    if (this.drill.result) {
      this.drillRecord = recordDrill(this.drill);
      this.speed = 0;
      this.drillPanel?.open();
    } else if (prompt) {
      this.speed = 0;
      this.toast('Clock paused · ' + prompt);
      return true;
    }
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
      case 'Theaters':
      case 'Maneuvers':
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
    if (this.army) this.army.auto = false;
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
  plan?: MarchPlan;
  readonly roadMarch = roadMarch;
  pauseOnContact = true;
  operationGroup = '';
  ring?: RingView;
  grand?: GrandView;
  grandFocus?: GrandView;
  planFocus?: Directive;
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
  room?: Battle;
  trial?: BattleTrial;
  startTrial(side: TrialSide = 'DE', place: TrialPlace = 'Katowice') {
    this.trial = new BattleTrial(this.atlas, side, place);
    this.openBattle(this.trial.battle);
  }
  roomAlert = '';
  reportIndex = 0;
  get newContact() {
    return this.pausedByAlert && !this.speed && !this.desk && !this.dialog && !this.plan
      ? this.g.ops.battles.find(
          (b) =>
            b.start === this.g.hour &&
            b.result === 'Engaged' &&
            this.notice.includes(' at ' + b.place + '.'),
        )
      : undefined;
  }
  openBattle(source: Battle | string) {
    const battle =
      typeof source === 'string'
        ? this.g.ops.battles.find((b) => b.place === source && b.result === 'Engaged')
        : source;
    if (!battle) return;
    this.speed = 0;
    this.desk = undefined;
    this.notice = this.roomAlert = '';
    this.pausedByAlert = false;
    this.room = battle;
  }
  closeBattle(destination: 'map' | 'report' | 'close') {
    const battle = this.room;
    this.room = undefined;
    this.trial = undefined;
    if (!battle) return;
    if (destination === 'report') {
      this.showDesk('Battles');
      this.reportIndex = Math.max(0, this.g.ops.battles.indexOf(battle));
    } else if (destination === 'map') this.locate({ key: battle.place, layer: 'Political' });
  }
  advanceBattle(hours: number) {
    if (this.trial) {
      this.roomAlert = '';
      for (let i = 0; i < hours && !this.trial.result; i++) {
        this.trial.advance(1);
        if (this.trial.battle.history.at(-1)?.joined?.length) break;
      }
      return;
    }
    const battle = this.room;
    if (!battle || battle.result !== 'Engaged') return;
    this.roomAlert = '';
    const before = battleWatch(this.g, battle);
    for (let i = 0; i < hours && battle.result === 'Engaged'; i++) {
      const hour = this.g.hour;
      this.notice = '';
      this.stepClock(1);
      if (this.dialog || this.drill?.result) {
        this.room = undefined;
        break;
      }
      const after = battleWatch(this.g, battle);
      if (this.g.hour === hour || this.notice || after.signature !== before.signature) {
        this.roomAlert = this.notice || (battle.result === 'Engaged' ? after.message : '');
        break;
      }
    }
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
    this.propose(this.plan.target, this.plan.mode, select.value, this.plan.guard?.formation.code);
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
    this.map.fitRoute(centerline(this.g.land[path[i]], this.g.land[path[i + 1]]));
  }
  showDesk(d: Desk, targetFocus?: Directive) {
    this.reportIndex = 0;
    this.objectiveFocus = '';
    if (d === 'Briefing') this.speed = 0;
    if (d === 'Council') {
      if (this.drill) return;
      this.speed = 0;
    }
    this.resetTarget();
    this.planFocus = targetFocus;
    this.desk = d;
    this.dialog = undefined;
  }
  objectiveFocus = '';
  readonly directives = directives;
  private readonly currentObjective = this.forCurrentState((id: string) =>
    objectives(this.g).find((o) => o.id === id),
  );
  get trackedObjective() {
    const tracked = this.g.ops.tracked;
    return !this.drill && tracked ? this.currentObjective(tracked.id) : undefined;
  }
  reviewObjective(place = '') {
    this.showDesk('Briefing');
    this.objectiveFocus = place;
  }
  objectiveCommand(command: ObjectiveCommand) {
    if (this.drill) return;
    this.speed = 0;
    this.desk = undefined;
    this.notice = '';
    this.resetTarget();
    if (command.kind === 'track') {
      trackObjective(this.g, command.goal);
      this.revision++;
      if (command.goal?.sectors.length) {
        this.panel = false;
        this.switchToObjectiveMap(command.goal.sectors.map((s) => s.place));
      }
      return;
    }
    if (command.kind === 'plan') return this.showDesk('Plans', command.draft);
    if (command.kind === 'preview') {
      this.clearStrikeGroup();
      this.chooseArmy(command.approach.army, false);
      this.propose(command.place, command.approach.mode);
      return;
    }
    const { place, destination } = command;
    if (destination === 'Production' || destination === 'Battles' || destination === 'Supply') {
      return this.showDesk(destination);
    }
    if (place) {
      this.location = place;
      this.inspected = undefined;
      if (this.place.owner !== this.g.player) this.foreign = this.place.owner;
    }
    if (destination === 'Air ops') this.mission = 'Recon';
    this.switchTab(destination);
    if (place && (destination === 'Province' || destination === 'Industry'))
      this.map?.focus(place, true);
  }
  private switchToObjectiveMap(places: string[]) {
    if (!this.map) return;
    this.map.layer = 'Political';
    this.map.fitObjectives(places);
  }
  switchDesk(d: Desk) {
    if (d !== 'Plans') this.planFocus = undefined;
    if (d === 'Briefing') this.speed = 0;
    if (d === 'Council') this.council();
    else this.desk = d;
  }
  onStaffChange(message: string) {
    this.grandFocus = undefined;
    this.planFocus = undefined;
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
  propose(target: string, mode: Mode, via = '', guard?: string) {
    if (!this.army || !target) return;
    const plan = previewMarch(this.g, this.army, target, mode, via, guard);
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
      this.map.fitRoute(
        plan.path.flatMap((k, i) => centerline(this.g.land[path[i]], this.g.land[k])),
      );
      document.querySelector('.panel .scroll')?.scrollTo(0, 0);
    }
  }
  advanceTime(n: number) {
    if (
      this.drillPanel?.opened ||
      this.drill?.result ||
      this.series !== undefined ||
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
      if (this.drill) {
        if (this.checkDrill() || this.drill.result) break;
      } else if (this.g.hour !== start && !this.g.outcome && this.g.hour % 168 === 0) {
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
          const inFocus =
            !this.g.ops.focusTheater ||
            sectorTheater(this.g.land[unit.at]) === this.g.ops.focusTheater;
          if (inFocus) {
            for (const a of this.armies)
              if (a.rout?.hour === this.g.hour) this.map?.replayRetreat(a);
          }
          if (this.army?.rout?.hour === this.g.hour && this.tab === 'Army')
            this.location = this.army.at;
          const pause = (this.pauseOnContact && inFocus) || phaseEnded;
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
      const urgentEntry = this.g.log.find((e) => e.hour > start && e.urgent);
      if (this.pauseOnContact && urgentEntry) {
        const focus = this.g.ops.focusTheater;
        const critical =
          !focus ||
          /capitulates|has fallen|Cabinet crisis|48 hours of rations|commissioned|^Objective /i.test(
            urgentEntry.message,
          ) ||
          this.theaters
            .find((t) => t.id === focus)
            ?.focusPoints.some((p) => urgentEntry.message.includes(p.name));
        if (critical) {
          this.speed = 0;
          this.pausedByAlert = true;
          this.toast('Clock paused · ' + urgentEntry.message);
          break;
        } else {
          this.toast(urgentEntry.message);
        }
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
  private readonly portsForMission = this.forCurrentState((f: Fleet, mission: NavalMission) => {
    const limit = navalRadius(this.g, f, mission);
    return Object.values(this.g.land)
      .filter((p) => {
        if (!p.coast) return false;
        if (
          mission === 'Rebase' &&
          (!friendly(this.g, this.g.player, p.owner) || !fleetPort(p, this.g))
        )
          return false;
        if (
          (mission === 'Strike' || mission === 'Bombard') &&
          !atWar(this.g, this.g.player, p.owner)
        )
          return false;
        if (p.name === f.base) return mission === 'Patrol';
        const r = seaRoute(this.g, this.g.player, f.base, p.name);
        return !!r && r.distance <= limit;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  });
  get navalDestinations() {
    return this.fleet ? this.portsForMission(this.fleet, this.navalMission) : [];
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
    this.fleet.auto = false;
    const error = orderFleet(this.g, this.fleet, this.navalMission, this.navalPort);
    this.refresh(error);
  }
  repairFleet() {
    if (!this.fleet) return;
    this.fleet.auto = false;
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
  returnMarch() {
    if (!this.army || !this.plan) return;
    const { target, mode, via } = this.plan;
    const reason = returnToParent(this.g, this.army, target, mode, via);
    if (reason) return this.toast(reason);
    this.switchTab('Army');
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
  startFocusOnly = false;
  theaterTargets: Partial<Record<TheaterId, string>> = {};
  maneuverTheaterOnly = true;
  previewedManeuver?: Maneuver;
  strikeIds: string[] = [];
  strikePreview?: StrikePreview;
  readonly THEATERS = THEATERS;
  readonly sectorTheater = sectorTheater;
  readonly armyPosture = armyPosture;
  readonly fleetDelegated = fleetDelegated;
  // Pointer movement and menu changes trigger Angular checks while time stands
  // still. Reuse only the last query, invalidating on ticks and paused orders.
  private forCurrentState<Args extends unknown[], Value>(calculate: (...args: Args) => Value) {
    let last: { hour: number; revision: number; args: Args; value: Value } | undefined;
    return (...args: Args) => {
      const hour = this.g.hour;
      if (
        !last ||
        last.hour !== hour ||
        last.revision !== this.revision ||
        args.some((arg, i) => arg !== last!.args[i])
      ) {
        last = { hour, revision: this.revision, args, value: calculate(...args) };
      }
      return last.value;
    };
  }
  private readonly suggestions = this.forCurrentState((filter: TheaterId | undefined) => {
    const scoped = discoverManeuvers(this.g, filter);
    return scoped.length || !filter ? scoped : discoverManeuvers(this.g);
  });
  get maneuvers(): Maneuver[] {
    return this.suggestions(this.maneuverTheaterOnly ? this.currentTheater : undefined);
  }
  get activeManeuverAxes(): ManeuverAxis[] {
    if (this.strikePreview) return this.strikePreview.axes;
    if (this.previewedManeuver && !this.previewedManeuver.ring) return this.previewedManeuver.axes;
    return this.emptyAxes;
  }
  readonly emptyAxes: ManeuverAxis[] = [];
  get strikeArmies(): Army[] {
    return this.strikeIds
      .map((id) => this.armies.find((a) => a.id === id))
      .filter((a): a is Army => !!a);
  }
  inStrikeGroup(a: Army): boolean {
    return this.strikeIds.includes(a.id);
  }
  toggleStrikeArmy(a: Army) {
    if (this.strikeIds.includes(a.id)) {
      this.strikeIds = this.strikeIds.filter((id) => id !== a.id);
    } else {
      const seed =
        !this.strikeIds.length && this.army && this.army.id !== a.id ? [this.army.id] : [];
      this.strikeIds = [...new Set([...this.strikeIds, ...seed, a.id])];
    }
    this.strikePreview = undefined;
    if (this.strikeIds.length >= 2) {
      this.toast(
        `Strike Group · ${this.strikeIds.length} armies selected. Click any sector on the map to converge!`,
      );
    }
  }
  clearStrikeGroup() {
    this.strikeIds = [];
    this.strikePreview = undefined;
  }
  proposeStrike(target: string) {
    const res = previewStrikeGroup(this.g, this.strikeIds, target);
    if (typeof res === 'string') return this.toast(res);
    this.speed = 0;
    this.switchTab('Orders');
    this.strikePreview = res;
    this.target = target;
    const pts = res.axes.flatMap((ax) => ax.path.map((k) => this.g.land[k]).filter((p) => !!p));
    if (pts.length > 1) this.map?.fit(pts, true, 4.8);
  }
  commitStrikeGroup(sync: boolean) {
    if (!this.strikePreview) return;
    const target = this.strikePreview.target;
    const err = launchStrikeGroup(this.g, this.strikeIds, target, sync);
    if (err) return this.toast(err);
    this.strikePreview = undefined;
    this.strikeIds = [];
    this.switchTab('Army');
    if (this.isMobile) this.panel = false;
    this.refresh();
  }
  openManeuvers() {
    this.speed = 0;
    this.switchTab('Maneuvers');
    const first = this.maneuvers[0];
    if (first) this.previewManeuver(first, false);
  }
  previewManeuver(m: Maneuver, pan = true) {
    this.previewedManeuver = m;
    this.ring = m.ring;
    this.target = m.target;
    if (pan) {
      const pts = [
        ...m.axes.flatMap((ax) => ax.path.map((k) => this.g.land[k]).filter((p) => !!p)),
        ...(m.ring ? [...m.ring.inside, ...m.ring.objectives].map((k) => this.g.land[k]) : []),
      ].filter((p) => !!p);
      if (pts.length > 1) this.map?.fit(pts, true, 5);
      else if (this.g.land[m.target]) this.map?.focus(m.target);
    }
  }
  runManeuver(m: Maneuver) {
    const err = executeManeuver(this.g, m);
    if (err) return this.toast(err);
    this.previewedManeuver = undefined;
    this.ring = undefined;
    const action = m.action;
    if (
      action.type === 'blitzkrieg' &&
      this.army?.id !== action.armyId &&
      this.army?.id !== action.infantryId
    ) {
      const lead = this.armies.find((a) => a.id === action.armyId);
      if (lead) this.chooseArmy(lead, false);
    }
    this.switchTab('Army');
    if (this.isMobile) this.panel = false;
    this.refresh();
  }
  private readonly summaries = this.forCurrentState(() => activeTheaters(this.g));
  get theaters(): TheaterSummary[] {
    return this.summaries();
  }
  get currentTheater(): TheaterId | undefined {
    if (this.tab === 'Navy' && this.fleet && this.g.land[this.fleet.at])
      return sectorTheater(this.g.land[this.fleet.at]);
    return this.army ? sectorTheater(this.g.land[this.army.at]) : undefined;
  }
  get priorityArmies(): Army[] {
    return priorityQueue(this.g);
  }
  get delegatedTheaterCount(): number {
    return this.theaters.filter((t) => t.posture !== 'manual').length;
  }
  jumpToTheater(t: TheaterSummary) {
    if (this.tab === 'Navy' && t.fleets.length) {
      this.chooseFleet(t.fleets[0].id, false);
    } else if (t.armies.length) {
      this.army = t.armies[0];
      this.code = this.army.formation.code;
      this.location = this.army.at;
      if (this.tab !== 'Theaters' && this.tab !== 'Roster' && this.tab !== 'Navy')
        this.tab = 'Army';
    }
    if (t.focusPoints.length > 1) this.map?.fit(t.focusPoints, true, 4.4);
    else if (t.focusPoints[0]) this.map?.focus(t.focusPoints[0].name);
  }
  cycleTheater() {
    const list = this.theaters;
    if (!list.length) return;
    const cur = list.findIndex((t) => t.id === this.currentTheater);
    const next = list[(cur + 1) % list.length];
    this.jumpToTheater(next);
    this.toast(`${next.name} · ${next.armies.length} armies, ${next.fleets.length} fleets`);
  }
  nextAction() {
    const list = this.priorityArmies;
    if (!list.length)
      return this.toast('All manually commanded armies have active orders or AI Staff control.');
    const cur = this.army ? list.indexOf(this.army) : -1;
    const next = list[(cur + 1) % list.length];
    this.chooseArmy(next);
    const reason = !next.supply
      ? 'Cut off · needs relief or breakout'
      : next.fighting
        ? `In combat · ${Math.round(next.morale)}% morale`
        : this.g.land[next.at].links.some((k) => atWar(this.g, this.g.player, this.g.land[k].owner))
          ? 'Ready on active frontier'
          : 'Idle · awaiting orders';
    this.toast(`${next.name} (${THEATERS[sectorTheater(this.g.land[next.at])].short}) · ${reason}`);
  }
  changeTheaterPosture(id: TheaterId, mode: TheaterPosture) {
    setTheaterPosture(this.g, id, mode);
    if (mode !== 'manual') {
      plan(this.g, this.nation);
      planNavy(this.g, this.nation);
    }
    this.refresh(
      `${THEATERS[id].name} · ${mode === 'manual' ? 'Manual command' : mode === 'defend' ? 'AI Staff (Hold & Defend)' : 'AI Staff (Advance)'}.`,
    );
  }
  applyTheaterFocus(id?: TheaterId) {
    focusOnTheater(this.g, id, 'defend');
    if (id) {
      plan(this.g, this.nation);
      planNavy(this.g, this.nation);
      const summary = this.theaters.find((t) => t.id === id);
      if (summary) this.jumpToTheater(summary);
    }
    this.refresh();
  }
  toggleArmyAI(a: Army) {
    a.auto = !a.auto;
    if (a.auto) plan(this.g, this.nation);
    else a.intent = undefined;
    this.refresh(
      a.auto
        ? `${a.name} delegated to AI Staff (${a.intent || 'Active'}).`
        : `${a.name} returned to manual command.`,
    );
  }
  toggleAdmiraltyAI() {
    this.g.ops.autoNavy = !this.g.ops.autoNavy;
    if (this.g.ops.autoNavy) planNavy(this.g, this.nation);
    this.refresh(
      this.g.ops.autoNavy
        ? 'Admiralty AI enabled · fleets auto-patrol, hunt raiders and repair.'
        : 'Admiralty AI disabled · fleets await manual missions.',
    );
  }
  toggleFleetAI(f: Fleet) {
    f.auto = !f.auto;
    if (f.auto) planNavy(this.g, this.nation);
    this.refresh(
      f.auto
        ? `${f.name} delegated to Admiralty AI.`
        : `${f.name} returned to manual naval command.`,
    );
  }
  toggleAutoReinforce() {
    this.g.ops.autoReinforce = !this.g.ops.autoReinforce;
    this.refresh(
      this.g.ops.autoReinforce
        ? 'Quartermaster AI enabled · resting armies auto-draw replacements.'
        : 'Quartermaster AI disabled · manual reinforcements only.',
    );
  }
  digInTheater(id: TheaterId) {
    const n = entrenchTheater(this.g, id);
    this.refresh(n ? undefined : `No idle unengaged armies in ${THEATERS[id].name}.`);
  }
  setTheaterTarget(id: TheaterId, target: string) {
    this.theaterTargets[id] = target;
  }
  pushTheater(t: TheaterSummary) {
    const target = this.theaterTargets[t.id] || t.hostileTargets[0]?.name;
    if (!target) return this.toast('No adjacent enemy sector at war in this theater.');
    const sent = convergeTheaterAttack(this.g, t.id, target, 3);
    if (!sent) return this.toast(`No ready supplied armies in ${t.name} can reach ${target}.`);
    this.map?.focus(target);
    this.refresh();
  }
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
    return this.armies.filter(
      (a) => !a.order && !a.fighting && !a.assembling && !a.post && !a.field && !a.watch,
    );
  }
  armyStatus(a: Army): string {
    const ai = armyPosture(this.g, a) !== 'manual' ? '🤖 AI · ' : '';
    const sup = !a.supply ? ' · ⚠ Cut off' : a.supply < 40 ? ' · Low supply' : '';
    if (a.fighting) return ai + '⚔ In combat' + sup;
    if (a.rout) return ai + 'Regrouping after retreat' + sup;
    if (a.assembling) return ai + `Reassembling (${a.assembling}d)` + sup;
    if (a.order?.schedule?.waiting) return ai + `Scheduled → ${a.order.path.at(-1)}` + sup;
    if (a.order) return ai + `${a.order.mode} → ${a.order.path.at(-1)}` + sup;
    if (a.post) return ai + `Holding front (${a.dug ? 'Dug in ' + a.dug : 'Post'})` + sup;
    if (a.dug) return ai + `Dug in Lv. ${a.dug}` + sup;
    return ai + 'Idle · Ready for orders' + sup;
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
    return this.army && this.plan ? assessAttack(this.g, this.plan.army, this.plan) : undefined;
  }
  readonly cutoff = this.forCurrentState((key: string) => threatenedPocket(this.g, key));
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
      this.propose(
        this.plan.target,
        this.plan.mode,
        this.plan.via,
        this.plan.guard?.formation.code,
      );
    }
  }
  coordinateFlank(target: string) {
    this.speed = 0;
    this.showDesk('Plans', flankDirective(this.g, target, this.army, this.plan));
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
      const place = inAssault(a.order) ? a.order!.path[0] : a.at;
      return c ? `Fighting ${c.enemy} at ${place}` : 'In combat at ' + place;
    }
    if (a.order?.schedule?.waiting) return reserveStatus(a.order, this.g.hour);
    if (a.order?.resting) return 'Resting en route to ' + a.order.path.at(-1);
    if (a.order?.deployment) return a.order.deployment + ' · March to ' + a.order.path.at(-1);
    if (a.post === a.at) return 'Dug in · Hold Front at ' + a.at;
    if (a.order) return a.order.mode + ' to ' + a.order.path.at(-1);
    if (a.watch) return 'In reserve for ' + a.watch.sector;
    if (a.field) return orderText(a.field);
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
      const restored = takeSuspendedCampaign(this.atlas);
      this.begin(restored ?? campaign(this.atlas));
      if (restored) this.toast('Practice ended · Campaign restored.');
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
    const next = campaign(this.atlas, this.choice, {
      ...this.rules,
      openingOrders: this.openingOrders,
    });
    if (this.startFocusOnly) {
      const main = primaryTheater(next, this.choice);
      focusOnTheater(next, main, 'defend');
      plan(next, next.countries[this.choice]);
      planNavy(next, next.countries[this.choice]);
    }
    this.begin(next);
  }
  begin(g: Game) {
    this.room = undefined;
    this.trial = undefined;
    this.pausedByAlert = false;
    this.rules = { difficulty: g.difficulty, pace: g.pace };
    this.grandFocus = undefined;
    this.planFocus = undefined;
    this.runningPhase = undefined;
    this.ringFocus = undefined;
    this.previewedManeuver = undefined;
    this.strikeIds = [];
    this.strikePreview = undefined;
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
    if (n && this.drill?.result) return this.drillPanel?.open();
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
    if (this.drill?.result) return this.drillPanel?.open();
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
    this.dismiss = window.setTimeout(
      () => (this.notice = ''),
      retreat || this.newContact ? 12000 : 3600,
    );
  }
  refresh(message?: string) {
    this.revision++;
    recordContacts(this.g);
    refreshSupply(this.g);
    resolveObjectives(this.g);
    economy(this.g, false);
    this.checkDrill();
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
    if (this.drill && (name === 'Campaign' || name === 'Choose nation'))
      return this.drillPanel?.open();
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
    this.previewedManeuver = undefined;
    this.strikePreview = undefined;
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
    shift,
  }: {
    province: Province;
    army?: Army;
    fleet?: Fleet;
    battle?: string;
    quick: boolean;
    shift?: boolean;
  }) {
    if (this.dialog) return;
    if (shift && army?.nation === this.g.player && !quick) {
      this.toggleStrikeArmy(army);
      return;
    }
    if (this.strikeIds.length >= 2 && !this.pickingFront && !this.airTarget && !this.navalTarget) {
      if (army?.nation === this.g.player && !quick && this.strikeIds.includes(army.id)) {
        this.chooseArmy(army, false);
        return;
      }
      if (quick) {
        const err = launchStrikeGroup(this.g, this.strikeIds, p.name, true);
        if (err) return this.toast(err);
        this.strikeIds = [];
        this.strikePreview = undefined;
        this.refresh();
        return;
      }
      this.proposeStrike(p.name);
      return;
    }
    if (
      battle &&
      !this.pickingFront &&
      !this.airTarget &&
      !this.navalTarget &&
      !this.mode &&
      !quick
    ) {
      this.openBattle(battle);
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
    if (this.ring && !this.previewedManeuver) {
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
  order(name: string, mode: Mode, via = '', guard?: string) {
    if (!this.army) return;
    const error = issueMarch(this.g, this.army, name, mode, via, guard);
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
    a.auto = false;
    a.field = undefined;
    a.watch = undefined;
    a.intent = undefined;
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
    if (this.room) return;
    if (
      this.manual !== undefined ||
      this.series !== undefined ||
      this.intro ||
      this.drillPanel?.opened
    )
      return;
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
    if (e.key.toLowerCase() === 'w' && !this.banner) return this.council();
    if (e.key.toLowerCase() === 'm' && !this.banner) {
      this.openManeuvers();
      return;
    }
    if (e.key.toLowerCase() === 'n' && !this.banner) {
      this.nextAction();
      return;
    }
    if (e.key.toLowerCase() === 't' && !this.banner) {
      this.cycleTheater();
      return;
    }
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
