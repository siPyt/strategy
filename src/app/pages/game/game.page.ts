import { Component, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { IonApp } from '@ionic/angular/standalone';
import { MapComponent } from '../../components/map/map.component';
import { Icon } from '../../components/icon.component';
import { Atlas, Game, Army, Province, now } from '../../models/game.types';
import { campaign, tick } from '../../services/game-engine.service';
import { assign } from '../../services/logistics.service';

@Component({
  selector: 'battle-game',
  imports: [IonApp, MapComponent, Icon],
  templateUrl: './game.page.html',
  styleUrl: './game.page.scss',
})
export class GamePage implements OnInit, OnDestroy {
  @ViewChild(MapComponent) map?: MapComponent;
  atlas!: Atlas;
  g!: Game;
  army?: Army;
  speed = 0;
  speeds = [0, 1, 2, 5];
  timer = 0;
  revision = 0;
  error = '';
  get date() {
    return now(this.g).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone: 'UTC',
    });
  }
  async ngOnInit() {
    try {
      this.atlas = await (await fetch('assets/theater.json')).json();
      this.g = campaign(this.atlas);
      this.army = this.g.armies[0];
      this.timer = window.setInterval(() => {
        if (this.speed) {
          tick(this.g, this.speed);
          this.revision++;
        }
      }, 125);
    } catch {
      this.error = 'Unable to load the campaign. Refresh to retry.';
    }
  }
  ngOnDestroy() {
    clearInterval(this.timer);
  }
  pick({ province, army }: { province: Province; army?: Army }) {
    if (army?.nation === this.g.player) this.army = army;
    else if (this.army) {
      this.error = assign(this.g, this.army, province.name, 'March');
      this.revision++;
    }
  }
}
