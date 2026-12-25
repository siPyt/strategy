import { provideZoneChangeDetection } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { GamePage } from './app/pages/game/game.page';

bootstrapApplication(GamePage, {
  providers: [provideZoneChangeDetection(), provideIonicAngular({ mode: 'md' })],
}).catch((error) => console.error('Could not start Battleground', error));
