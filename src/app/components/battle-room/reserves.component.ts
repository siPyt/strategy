import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { Battle, Game } from '../../models/game.types';
import {
  ReserveMode,
  firstBreak,
  reserveOptions,
  reservePreview,
  sendReserve,
} from '../../services/battle-reserves.service';
import { Icon } from '../icon.component';
import { reserveMap } from './reserve-map';

@Component({
  selector: 'battle-reserves',
  templateUrl: './reserves.component.html',
  styleUrl: './reserves.component.scss',
  imports: [Icon],
})
export class ReservesComponent implements OnInit {
  @Input({ required: true }) g!: Game;
  @Input({ required: true }) battle!: Battle;
  @Input() remaining = Infinity;
  @Input() warningHours?: number;
  @Output() closePanel = new EventEmitter<boolean>();
  choices: ReturnType<typeof reserveOptions> = [];
  choice?: (typeof this.choices)[number];
  mode: ReserveMode = 'Motorized';
  guard = '';
  preview?: ReturnType<typeof reservePreview>;
  map?: ReturnType<typeof reserveMap>;
  risk?: ReturnType<typeof firstBreak>;
  error = '';
  readonly count = (n: number) => Math.round(n).toLocaleString('en-US');
  ngOnInit() {
    this.choices = reserveOptions(this.g, this.battle, this.remaining);
    if (!this.warningHours && this.choices.length) this.risk = firstBreak(this.g, this.battle);
    if (this.choices.length) this.choose(0);
  }
  choose(i: number) {
    this.choice = this.choices[i];
    this.guard = '';
    this.mode = this.choice.routes[0].mode;
    this.update();
  }
  update() {
    if (!this.choice) return;
    this.error = '';
    this.preview = reservePreview(
      this.g,
      this.battle,
      this.choice.army.id,
      this.mode,
      this.guard,
      this.remaining,
    );
    if (this.preview)
      this.map = reserveMap(this.g, [this.choice.army.at, ...this.preview.plan.path]);
  }
  send() {
    if (!this.choice || !this.preview) return;
    this.error = sendReserve(
      this.g,
      this.battle,
      this.choice.army.id,
      this.mode,
      this.guard,
      this.remaining,
    );
    if (!this.error) this.closePanel.emit(true);
  }
}
