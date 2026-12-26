import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  Output,
  ViewChild,
} from '@angular/core';
import { authenticate } from '../../services/auth.service';
import { Icon } from '../icon.component';

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'battle-login',
  imports: [Icon],
  template: `
    <main class="login-stage">
      <section class="login-card sheet" aria-labelledby="login-heading">
        <div class="dossier-banner">
          <img src="assets/images/command.svg" alt="" class="emblem" />
          <div>
            <small>Supreme Headquarters · 1939–1945</small>
            <h1 id="login-heading">BATTLEGROUND</h1>
            <p class="subtitle">World War 1939 · Strategic War Room</p>
          </div>
        </div>

        <form class="login-form" (submit)="submit($event)" novalidate>
          <div class="clearance">
            <ico name="Lock" />
            <span>Authorized command staff sign-in required</span>
          </div>

          <label for="war-room-user">
            <span>Username</span>
            <div class="field-box">
              <ico name="UserRound" />
              <input
                #userField
                id="war-room-user"
                name="username"
                type="text"
                autocomplete="username"
                autocapitalize="none"
                spellcheck="false"
                placeholder="Enter commander username"
                [value]="username"
                (input)="username = $any($event.target).value; error = ''"
              />
            </div>
          </label>

          <label for="war-room-pass">
            <span>Password</span>
            <div class="field-box">
              <ico name="Lock" />
              <input
                id="war-room-pass"
                name="password"
                [type]="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                placeholder="Enter war room password"
                [value]="password"
                (input)="password = $any($event.target).value; error = ''"
              />
              <button
                type="button"
                class="reveal-btn"
                [attr.aria-label]="showPassword ? 'Hide password' : 'Show password'"
                [title]="showPassword ? 'Hide password' : 'Show password'"
                (click)="showPassword = !showPassword"
              >
                <ico [name]="showPassword ? 'EyeOff' : 'Eye'" />
              </button>
            </div>
          </label>

          <label class="remember-row">
            <input
              type="checkbox"
              [checked]="remember"
              (change)="remember = $any($event.target).checked"
            />
            <span>Keep me signed in on this device</span>
          </label>

          @if (error) {
            <div class="error-banner" role="alert">
              <ico name="ShieldAlert" />
              <span>{{ error }}</span>
            </div>
          }

          <button type="submit" class="enter-btn">
            <span>Enter War Room</span>
            <ico name="ArrowRight" />
          </button>
        </form>

        <footer class="login-foot">
          <span>52 Nations · 580 Sectors · Land, Sea & Air Command</span>
        </footer>
      </section>
    </main>
  `,
  styles: `
    .login-stage {
      min-height: 100%;
      height: 100%;
      width: 100%;
      overflow-y: auto;
      display: grid;
      place-items: center;
      padding: 20px 14px;
      background:
        radial-gradient(circle at 50% 24%, #24384980, #0d151df2 72%),
        url('../../../assets/images/column.png') center / cover no-repeat;
    }
    .login-card {
      width: min(430px, 95vw);
      border: 1px solid #8c785388;
      box-shadow:
        0 18px 48px #000b,
        0 1px 0 #ffffff1a inset;
    }
    .dossier-banner {
      display: flex;
      align-items: center;
      gap: 15px;
      padding: 22px 24px 18px;
      border-bottom: 1px solid var(--line);
      background:
        linear-gradient(95deg, #13212ef5 28%, #162635cc 75%, #1a2c3d99),
        url('../../../assets/images/column.png') 80% 48% / cover;
    }
    .emblem {
      width: 54px;
      height: 54px;
      flex: none;
      filter: drop-shadow(0 2px 6px #0008);
    }
    small {
      display: block;
      color: var(--gold);
      font: 600 10.5px/1.4 var(--body);
      text-transform: uppercase;
      letter-spacing: 1.6px;
    }
    h1 {
      font: 700 34px/1 var(--display);
      letter-spacing: 1.4px;
      color: var(--cream);
      margin-top: 3px;
    }
    .subtitle {
      color: #c2cfd9;
      font-size: 13px;
      margin-top: 4px;
    }
    .login-form {
      padding: 20px 24px 22px;
      display: grid;
      gap: 15px;
    }
    .clearance {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 11px;
      border-radius: 4px;
      background: #0d1822b8;
      border: 1px solid #e4c18145;
      color: var(--gold);
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.3px;
    }
    .clearance ico {
      width: 15px;
      height: 15px;
    }
    label {
      display: grid;
      gap: 6px;
    }
    label > span {
      color: #d6e0e8;
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 1px;
    }
    .field-box {
      display: flex;
      align-items: center;
      gap: 10px;
      height: 44px;
      padding: 0 8px 0 12px;
      border-radius: 5px;
      border: 1px solid #ffffff33;
      background: #101c26;
      transition: border-color 0.14s;
    }
    .field-box:focus-within {
      border-color: var(--gold);
      box-shadow: 0 0 0 1px #e4c18144;
    }
    .field-box > ico {
      width: 17px;
      height: 17px;
      color: var(--gold);
    }
    .field-box input {
      flex: 1;
      min-width: 0;
      height: 100%;
      border: 0;
      outline: 0;
      background: transparent;
      color: var(--cream);
      font: 500 15px var(--body);
      -webkit-user-select: text;
      user-select: text;
    }
    .field-box input::placeholder {
      color: #8294a3;
      font-weight: 400;
    }
    .reveal-btn {
      width: 34px;
      height: 34px;
      border-radius: 4px;
      color: #b7c5d1;
      flex: none;
    }
    .reveal-btn ico {
      width: 17px;
      height: 17px;
    }
    .remember-row {
      display: flex;
      align-items: center;
      gap: 9px;
      cursor: pointer;
    }
    .remember-row input {
      width: 17px;
      height: 17px;
      accent-color: var(--gold);
      flex: none;
      margin: 0;
    }
    .remember-row span {
      font-size: 13px;
      font-weight: 400;
      text-transform: none;
      letter-spacing: 0;
      color: #c8d4dd;
    }
    .error-banner {
      display: flex;
      align-items: center;
      gap: 9px;
      padding: 9px 12px;
      border-radius: 4px;
      border: 1px solid #e06d5a99;
      background: #8f261b38;
      color: #ffb8ab;
      font-size: 13px;
      font-weight: 500;
    }
    .error-banner ico {
      width: 17px;
      height: 17px;
      color: #ff9583;
    }
    .enter-btn {
      height: 45px;
      border-radius: 5px;
      border: 1px solid #edce94;
      background: #e0bf7e linear-gradient(#ecd299, #d5ad6c);
      color: #162028;
      font: 700 15px var(--body);
      letter-spacing: 0.4px;
      gap: 8px;
      margin-top: 2px;
    }
    .enter-btn:hover {
      background: #f5d696 linear-gradient(#f9e0aa, #e0bb79);
      color: #101820;
    }
    .enter-btn ico {
      width: 17px;
      height: 17px;
    }
    .login-foot {
      padding: 11px 24px;
      border-top: 1px solid var(--line);
      background: #101b25cc;
      text-align: center;
      color: #9ab0bf;
      font-size: 11.5px;
      letter-spacing: 0.5px;
    }
    @media (max-width: 480px) {
      .dossier-banner {
        padding: 16px 16px 14px;
        gap: 12px;
      }
      .emblem {
        width: 44px;
        height: 44px;
      }
      h1 {
        font-size: 28px;
      }
      .login-form {
        padding: 16px;
        gap: 13px;
      }
      .login-foot {
        padding: 10px 16px;
      }
    }
  `,
})
export class LoginComponent implements AfterViewInit {
  @Output() signedIn = new EventEmitter<void>();
  @ViewChild('userField') userField?: ElementRef<HTMLInputElement>;

  username = '';
  password = '';
  remember = true;
  showPassword = false;
  error = '';

  ngAfterViewInit() {
    if (window.matchMedia('(pointer: fine)').matches) {
      this.userField?.nativeElement.focus();
    }
  }

  submit(event: Event) {
    event.preventDefault();
    const res = authenticate(this.username, this.password, this.remember);
    if (!res.ok) {
      this.error = res.error;
      return;
    }
    this.error = '';
    this.password = '';
    this.signedIn.emit();
  }
}
