import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnInit,
  Output,
} from '@angular/core';
import { Army, Game, FieldOrder, armyOf, atWar } from '../../models/game.types';
import {
  fieldSite,
  freeForOrders,
  standingOrder,
  orderText,
  projectedPosition,
  nextLeg,
  repairRate,
  thresholds,
  withdrawalRoute,
  setFieldOrder,
  cancelFieldOrder,
} from '../../services/field-orders.service';
import { observation } from '../../services/recon.service';

@Component({
  selector: 'field-orders',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './field-orders.component.html',
  styleUrl: './field-orders.component.scss',
})
export class FieldOrdersComponent implements OnInit {
  @Input({ required: true }) g!: Game;
  @Input({ required: true }) army!: Army;
  @Input() hour = 0;
  @Output() changed = new EventEmitter<void>();
  @Output() selectArmy = new EventEmitter<Army>();
  readonly orderText = orderText;
  readonly standing = standingOrder;
  readonly thresholds = thresholds;
  readonly repairRate = repairRate;
  readonly ceil = Math.ceil;
  readonly count = (n: number) => n.toLocaleString('en-US');
  to = '';
  rear = '';
  threshold: 25 | 40 | 55 = 40;
  minimum: 40 | 80 = 80;
  unguarded = false;
  message = '';
  get active() {
    return standingOrder(this.army);
  }
  get site() {
    return fieldSite(this.army);
  }
  get position() {
    return projectedPosition(this.g, this.army);
  }
  get error() {
    return freeForOrders(this.g, this.army);
  }
  get targets() {
    return this.g.land[this.site].links.filter((k) =>
      atWar(this.g, this.g.player, this.g.land[k].owner),
    );
  }
  get exits() {
    return this.g.land[this.site].links
      .map((k) => withdrawalRoute(this.g, this.army, k))
      .filter((r) => !!r);
  }
  get retreat() {
    return this.exits.find((r) => r.to === this.rear);
  }
  get partners() {
    return armyOf(this.g, this.g.player).filter(
      (b) => b !== this.army && fieldSite(b) === this.site,
    );
  }
  get leg() {
    return this.to ? nextLeg(this.g, this.army, this.to) : undefined;
  }
  get observed() {
    return observation(this.g, this.g.land[this.to]);
  }
  ngOnInit() {
    const active = this.active;
    this.to = active?.kind === 'advance' ? active.to : (this.targets[0] ?? '');
    if (active?.kind === 'advance') {
      this.minimum = active.minimum;
      this.unguarded = active.unguarded;
    }
    if (!this.army.order)
      this.rear = active?.kind === 'withdraw' ? active.to : (this.exits[0]?.to ?? '');
    if (active?.kind === 'withdraw') this.threshold = active.threshold;
  }
  issue(f: FieldOrder) {
    this.message = setFieldOrder(this.g, this.army, f);
    if (!this.message) this.changed.emit();
  }
  advance() {
    this.issue({
      kind: 'advance',
      site: this.site,
      to: this.to,
      enemy: this.g.land[this.to].owner,
      minimum: this.minimum,
      unguarded: this.unguarded,
    });
  }
  withdraw() {
    this.issue({ kind: 'withdraw', site: this.site, to: this.rear, threshold: this.threshold });
  }
  cancel() {
    cancelFieldOrder(this.g, this.army);
    this.message = '';
    this.changed.emit();
  }
}
