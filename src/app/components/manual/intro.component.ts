import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  OnDestroy,
  Output,
  ViewChild,
} from '@angular/core';
import { Icon } from '../icon.component';
import { ManualDemoComponent } from './demo.component';
import { introChapters } from './demos';

@Component({
  changeDetection: ChangeDetectionStrategy.Eager,
  selector: 'before-you-begin',
  imports: [Icon, ManualDemoComponent],
  template: `
    <dialog
      #modal
      class="sheet intro-modal"
      aria-labelledby="intro-title"
      (cancel)="$event.preventDefault(); close.emit()"
      (click)="$event.target === modal && close.emit()"
    >
      <div class="intro-shell">
        <header class="intro-head">
          <div class="title-wrap">
            <small>Before you begin</small>
            <h2 id="intro-title">Everything You Can Do in Battleground</h2>
          </div>
          <div class="head-actions">
            <button
              type="button"
              class="skip-top"
              aria-label="Skip before you begin"
              (click)="skipNow()"
            >
              Skip · I already know it <ico name="ArrowRight" />
            </button>
            <button
              type="button"
              class="close-x"
              aria-label="Close overview"
              (click)="close.emit()"
            >
              <ico name="X" />
            </button>
          </div>
        </header>

        <nav class="chapter-strip" role="tablist" aria-label="Before you begin chapters">
          @for (c of chapters; track c.id; let i = $index) {
            <button
              type="button"
              role="tab"
              [class.active]="i === index"
              [attr.aria-selected]="i === index"
              (click)="selectChapter(i)"
            >
              <span>{{ c.short }}</span>
            </button>
          }
        </nav>

        <div class="intro-body">
          <div class="chapter-head">
            <h3>{{ current.title }}</h3>
            <span>Chapter {{ index + 1 }} of {{ chapters.length }}</span>
          </div>
          <p class="summary">{{ current.summary }}</p>

          <manual-demo
            #player
            [topicId]="current.topicId"
            [tall]="true"
            [loop]="false"
            (ended)="onChapterEnded()"
          />

          @if (stopped) {
            <p class="stopped-banner" role="status">
              Playback stopped. Pick any chapter above, press Play to resume, or click Start playing
              below.
            </p>
          }

          <ul class="takeaways" aria-label="Key actions in this chapter">
            @for (item of current.takeaways; track item) {
              <li>
                <ico name="Check" /><span>{{ item }}</span>
              </li>
            }
          </ul>
        </div>

        <footer class="intro-foot">
          <div class="left-controls">
            <button
              type="button"
              class="ctrl-primary"
              [attr.aria-label]="isPlaying ? 'Pause overview' : 'Play overview'"
              (click)="togglePlay()"
            >
              <ico [name]="isPlaying ? 'Pause' : 'Play'" />{{ isPlaying ? 'Pause' : 'Play' }}
            </button>
            <button
              type="button"
              class="ctrl-stop"
              aria-label="Stop overview"
              title="Stop video playback immediately"
              (click)="stopPlayback()"
            >
              <ico name="CircleStop" />Stop
            </button>
            <button
              type="button"
              aria-label="Previous chapter"
              [disabled]="index === 0"
              (click)="selectChapter(index - 1)"
            >
              <ico name="ChevronLeft" />Prev
            </button>
            <button
              type="button"
              aria-label="Next chapter"
              [disabled]="index === chapters.length - 1"
              (click)="selectChapter(index + 1)"
            >
              Next<ico name="ChevronRight" />
            </button>
          </div>
          <div class="right-controls">
            <button type="button" class="open-manual" (click)="openTopic.emit(current.topicId)">
              <ico name="BookOpen" />Read in Field manual
            </button>
            <button type="button" class="start-btn" (click)="skipNow()">
              Start playing <ico name="ArrowRight" />
            </button>
          </div>
        </footer>
      </div>
    </dialog>
  `,
  styles: `
    dialog.intro-modal {
      width: min(880px, 95vw);
      max-height: min(770px, 94dvh);
      padding: 0;
      margin: auto;
      color: var(--cream);
      font: 14px/1.5 var(--body);
    }
    dialog.intro-modal::backdrop {
      background: #08111bc9;
      backdrop-filter: blur(2px);
    }
    .intro-shell {
      display: flex;
      flex-direction: column;
      max-height: min(770px, 94dvh);
    }
    .intro-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 20px;
      background:
        linear-gradient(90deg, #12212e 20%, #132230eb 55%, #14253599),
        url('../../../assets/images/column.png') 80% 48% / cover;
      border-bottom: 1px solid var(--line);
    }
    .title-wrap {
      min-width: 0;
      flex: 1;
    }
    .title-wrap small {
      display: block;
      color: var(--gold);
      font: 600 11px/1.4 var(--body);
      text-transform: uppercase;
      letter-spacing: 1.2px;
    }
    .title-wrap h2 {
      font: 600 27px/1.1 var(--display);
      margin-top: 2px;
    }
    .head-actions {
      display: flex;
      align-items: center;
      gap: 8px;
      flex: none;
    }
    .skip-top {
      height: 36px;
      padding: 0 12px;
      border-radius: 4px;
      border: 1px solid #e4c18188;
      background: #142432e6;
      color: var(--gold);
      font-size: 12.5px;
      font-weight: 600;
      gap: 6px;
    }
    .close-x {
      width: 36px;
      height: 36px;
      border-radius: 4px;
      border: 1px solid var(--line);
      background: #11202ee0;
    }
    .chapter-strip {
      display: flex;
      gap: 5px;
      padding: 9px 16px;
      background: #101d28;
      border-bottom: 1px solid var(--line);
      overflow-x: auto;
      flex: none;
    }
    .chapter-strip button {
      flex: 1 0 auto;
      padding: 6px 10px;
      border-radius: 4px;
      border: 1px solid #ffffff21;
      background: #182836;
      color: #c2d1dc;
      font-size: 12px;
      font-weight: 600;
      white-space: nowrap;
    }
    .chapter-strip button.active {
      border-color: var(--gold);
      background: #e4c18124;
      color: #fff5de;
    }
    .intro-body {
      padding: 14px 20px 10px;
      overflow-y: auto;
      flex: 1;
      min-height: 0;
    }
    .chapter-head {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
    }
    .chapter-head h3 {
      font: 600 23px/1.15 var(--display);
    }
    .chapter-head span {
      color: var(--gold);
      font-size: 11.5px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.9px;
      white-space: nowrap;
    }
    .summary {
      color: #d4dfe7;
      font-size: 13.5px;
      margin: 4px 0 8px;
    }
    .stopped-banner {
      margin: 0 0 10px;
      padding: 7px 12px;
      border-radius: 4px;
      border: 1px solid #e4c18166;
      background: #e4c18117;
      color: #ffe9bc;
      font-size: 12.5px;
    }
    .takeaways {
      list-style: none;
      margin: 6px 0 4px;
      padding: 10px 14px;
      background: #0d192499;
      border: 1px solid var(--line);
      border-radius: 5px;
      display: grid;
      gap: 6px;
    }
    .takeaways li {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      font-size: 13px;
      color: #e6edf2;
      line-height: 1.45;
    }
    .takeaways ico {
      width: 15px;
      height: 15px;
      color: #8ad697;
      margin-top: 2px;
    }
    .intro-foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 10px;
      padding: 11px 20px;
      background: #101c27;
      border-top: 1px solid var(--line);
      flex: none;
    }
    .left-controls,
    .right-controls {
      display: flex;
      align-items: center;
      gap: 7px;
      flex-wrap: wrap;
    }
    .intro-foot button {
      height: 36px;
      padding: 0 12px;
      border-radius: 4px;
      border: 1px solid #ffffff29;
      background: #1b2c3b;
      font-size: 12.5px;
      font-weight: 600;
      gap: 5px;
    }
    .intro-foot button ico {
      width: 15px;
      height: 15px;
    }
    .intro-foot .ctrl-primary,
    .intro-foot .start-btn {
      background: #e0bf7e linear-gradient(#ecd299, #d5ad6c);
      border-color: #edce94;
      color: #172028;
    }
    .intro-foot .ctrl-primary:hover,
    .intro-foot .start-btn:hover {
      background: #f5d696 linear-gradient(#f9e0aa, #e0bb79);
      color: #111a22;
    }
    .intro-foot .ctrl-stop {
      border-color: #f0897877;
      color: #ffb8ab;
    }
    .intro-foot .open-manual {
      color: var(--gold);
    }
    @media (max-width: 720px) {
      dialog.intro-modal {
        width: 97vw;
        max-height: 95dvh;
      }
      .intro-head {
        padding: 10px 12px;
        gap: 8px;
      }
      .title-wrap small {
        font-size: 10px;
      }
      .title-wrap h2 {
        font-size: 17px;
      }
      .skip-top {
        height: 32px;
        padding: 0 8px;
        font-size: 11px;
        white-space: nowrap;
      }
      .close-x {
        width: 32px;
        height: 32px;
      }
      .intro-body {
        padding: 10px 14px;
      }
      .intro-foot {
        padding: 9px 14px;
      }
      .right-controls {
        width: 100%;
      }
      .right-controls button {
        flex: 1;
      }
    }
  `,
})
export class BeforeYouBeginComponent implements AfterViewInit, OnDestroy {
  @Output() close = new EventEmitter<void>();
  @Output() skip = new EventEmitter<void>();
  @Output() openTopic = new EventEmitter<string>();
  @ViewChild('modal') modal!: ElementRef<HTMLDialogElement>;
  @ViewChild('player') player?: ManualDemoComponent;

  readonly chapters = introChapters;
  index = 0;
  stopped = false;

  get current() {
    return this.chapters[this.index];
  }

  get isPlaying() {
    return !this.stopped && (this.player?.playing ?? true);
  }

  ngAfterViewInit() {
    this.modal.nativeElement.showModal();
  }

  ngOnDestroy() {
    this.modal.nativeElement.close();
  }

  selectChapter(idx: number) {
    if (idx < 0 || idx >= this.chapters.length) return;
    this.stopped = false;
    if (this.index === idx) {
      this.player?.replay();
    } else {
      this.index = idx;
    }
  }

  onChapterEnded() {
    if (this.stopped) return;
    if (this.index + 1 < this.chapters.length) {
      this.index++;
    } else {
      this.index = 0;
      queueMicrotask(() => this.player?.replay());
    }
  }

  togglePlay() {
    if (this.stopped) {
      this.stopped = false;
      this.player?.replay();
      return;
    }
    this.player?.toggle();
  }

  stopPlayback() {
    this.stopped = true;
    this.player?.stop();
  }

  skipNow() {
    this.player?.stop();
    this.skip.emit();
  }
}
