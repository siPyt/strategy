import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  Output,
  ViewChild,
} from '@angular/core';
import { films } from './films';
import { Icon } from '../icon.component';

const bookmark = 'battleground.training.video.v1';

@Component({
  selector: 'film-player',
  imports: [Icon],
  templateUrl: './film-player.component.html',
  styleUrl: './film-player.component.scss',
})
export class FilmPlayerComponent implements OnDestroy {
  readonly catalog = films;
  film = films[0];
  index = 0;
  practice = false;
  playing = false;
  ready = false;
  error = false;
  speed = 1;
  private stopAt = Infinity;
  @ViewChild('screen') screen?: ElementRef<HTMLVideoElement>;
  @Output() back = new EventEmitter<void>();
  @Input() set initial(id: string) {
    // A topic shortcut always opens the requested lesson. The library resumes
    // at the last step so the player can close it to try an order on the map.
    if (id === 'library') {
      try {
        const saved = JSON.parse(sessionStorage.getItem(bookmark) ?? 'null');
        if (saved && this.catalog.some((f) => f.id === saved.id)) {
          this.select(saved.id);
          if (Number.isInteger(saved.step) && this.film.chapters[saved.step])
            this.index = saved.step;
          this.practice = saved.practice === true;
          return;
        }
      } catch {
        // The full library also works with session storage disabled.
      }
    }
    this.select(id);
  }

  select(id: string) {
    // An unchanged source will not emit another loadedmetadata event.
    if (this.film.id === id) return;
    this.screen?.nativeElement.pause();
    this.film = films.find((f) => f.id === id) ?? films[0];
    this.index = 0;
    this.error = this.ready = this.playing = false;
    this.stopAt = Infinity;
  }
  get url() {
    return 'assets/lessons/' + this.film.id + '.mp4';
  }
  get step() {
    return this.film.chapters[this.index];
  }
  time(seconds: number) {
    return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds) % 60).padStart(2, '0');
  }
  loaded(v: HTMLVideoElement) {
    this.ready = true;
    v.playbackRate = this.speed;
    if (this.index) this.jump(v, this.index);
  }
  private chapterAt(seconds: number) {
    const chapters = this.film.chapters;
    let i = 0;
    while (chapters[i + 1]?.at <= seconds + 0.001) i++;
    return i;
  }
  arm(v: HTMLVideoElement) {
    const i = this.chapterAt(v.currentTime);
    this.stopAt = this.practice ? (this.film.chapters[i + 1]?.at ?? Infinity) : Infinity;
  }
  progress(v: HTMLVideoElement) {
    if (!this.ready || v.seeking) return;
    if (!v.paused && this.practice && v.currentTime >= this.stopAt) {
      const end = this.stopAt;
      this.stopAt = Infinity;
      v.pause();
      v.currentTime = end;
    }
    this.index = this.chapterAt(v.currentTime);
  }
  jump(v: HTMLVideoElement, i: number) {
    if (!this.ready || !this.film.chapters[i]) return;
    this.index = i;
    v.currentTime = this.step.at;
    this.arm(v);
    v.scrollIntoView({ block: 'nearest' });
  }
  toggle(v: HTMLVideoElement) {
    if (!v.paused) {
      v.pause();
      return;
    }
    if (v.ended) this.jump(v, 0);
    void v.play().catch(() => {
      if (v.error) this.error = true;
    });
  }
  ngOnDestroy() {
    this.screen?.nativeElement.pause();
    try {
      sessionStorage.setItem(
        bookmark,
        JSON.stringify({ id: this.film.id, step: this.index, practice: this.practice }),
      );
    } catch {
      // Saving a position is optional.
    }
  }
}
