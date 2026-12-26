import { ChangeDetectionStrategy, Component } from '@angular/core';
import { LoginComponent } from './components/login/login.component';
import { GamePage } from './pages/game/game.page';
import { isAuthenticated, signOut } from './services/auth.service';

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'battle-game',
  imports: [LoginComponent, GamePage],
  template: `
    @if (authorized) {
      <battle-campaign (logout)="lockWarRoom()" />
    } @else {
      <battle-login (signedIn)="authorized = true" />
    }
  `,
})
export class AppComponent {
  authorized = isAuthenticated();

  lockWarRoom() {
    signOut();
    this.authorized = false;
  }
}
