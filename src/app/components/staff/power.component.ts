import { Component, Input } from '@angular/core';
import type { CombatBreakdown } from '../../models/game.types';

@Component({
  selector: 'combat-power',
  templateUrl: './power.component.html',
  styleUrl: './power.component.scss',
})
export class PowerComponent {
  @Input({ required: true }) data!: CombatBreakdown;
  readonly labels = [
    ['leadership', 'Command'],
    ['condition', 'Equipment condition'],
    ['weaponsEffect', 'Armament'],
    ['readiness', 'Readiness'],
    ['position', 'Ground & stance'],
    ['support', 'Fire support & HQ'],
    ['combined', 'Combined arms'],
    ['reserves', 'Reserve depth'],
  ] as const;
  modifier(n: number) {
    const value = Math.round((n - 1) * 100);
    return value > 0 ? '+' + value + '%' : value ? value + '%' : '—';
  }
}
