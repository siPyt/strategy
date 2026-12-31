import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';
import { Army, Game } from '../../models/game.types';
import { guardChoices } from '../../services/rear-guard.service';
import { Subunit } from '../../services/formations.service';

@Component({
  selector: 'rear-guard',
  templateUrl: './rear-guard.component.html',
  styleUrl: './rear-guard.component.scss',
})
export class RearGuardComponent implements OnChanges {
  @Input({ required: true }) g!: Game;
  @Input({ required: true }) army!: Army;
  @Input() code?: string;
  @Output() choose = new EventEmitter<string>();
  choices: Subunit[] = [];
  selected?: Subunit;

  ngOnChanges() {
    this.choices = guardChoices(this.g, this.army);
    this.selected = this.choices.find((s) => s.unit.code === this.code);
  }

  readonly count = (n: number) => n.toLocaleString('en-US');
}
