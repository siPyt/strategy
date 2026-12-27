import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  Input,
  OnDestroy,
  OnInit,
  Output,
  ViewChild,
} from '@angular/core';
import { Game } from '../../models/game.types';
import { recruitment } from '../../services/economy.service';
import { startingForces } from '../../services/game-data.service';
import { navalForces, shipSpecs } from '../../services/navy.service';
import { Icon } from '../icon.component';
import { ManualDemoComponent } from './demo.component';
import { FilmPlayerComponent } from './film-player.component';
import { films } from './films';
import { Destination, Topic, number, sections, topics, lessons } from './topics';
import { searchManual } from './search';

@Component({
  selector: 'field-manual',
  imports: [Icon, ManualDemoComponent, FilmPlayerComponent],
  templateUrl: './manual.component.html',
  styleUrl: './manual.component.scss',
})
export class ManualComponent implements OnInit, AfterViewInit, OnDestroy {
  @Input({ required: true }) g!: Game;
  @Input() initial = '';
  @Output() dismiss = new EventEmitter<void>();
  @Output() bookmark = new EventEmitter<string>();
  @Output() openIntro = new EventEmitter<void>();
  readonly lessons = lessons;
  get lesson() {
    return this.selected ? lessons.indexOf(this.selected) : -1;
  }
  @Output() navigate = new EventEmitter<{ open: Destination; country?: string }>();
  @ViewChild('modal') modal!: ElementRef<HTMLDialogElement>;
  @ViewChild('query') query!: ElementRef<HTMLInputElement>;
  @ViewChild('list') list!: ElementRef<HTMLElement>;
  @ViewChild('page') page?: ElementRef<HTMLElement>;
  readonly sections = sections;
  readonly starts = startingForces;
  readonly navies = navalForces;
  readonly shipSpecs = shipSpecs;
  readonly number = number;
  section = '';
  term = '';
  matches = topics;
  selected?: Topic;
  details = false;
  film = '';
  readonly films = films;
  get relatedFilm() {
    const id = this.selected?.id;
    return id && this.films.find((f) => f.topics.includes(id));
  }
  check!: ReturnType<typeof recruitment>;
  ngOnInit() {
    this.check = recruitment(this.g);
    this.selected = topics.find((t) => t.id === this.initial) ?? topics[0];
    this.film = this.initial === 'videos' ? 'library' : '';
    this.details = !!this.initial && !this.film;
  }
  ngAfterViewInit() {
    this.modal.nativeElement.showModal();
    if (!this.initial && window.matchMedia('(pointer:fine)').matches)
      this.query.nativeElement.focus();
  }
  ngOnDestroy() {
    this.modal.nativeElement.close();
  }
  filter(term: string, section = '') {
    this.term = term;
    this.section = section;
    this.matches = searchManual(term, section);
    this.selected = this.matches[0];
    this.details = false;
    this.list.nativeElement.scrollTop = 0;
    this.page?.nativeElement.scrollTo(0, 0);
  }
  reset() {
    this.filter('');
    this.query.nativeElement.focus();
  }
  read(topic?: Topic) {
    if (!topic) return;
    this.bookmark.emit(lessons.includes(topic) ? topic.id : '');
    this.selected = topic;
    this.details = true;
    this.query.nativeElement.blur();
    this.page?.nativeElement.scrollTo(0, 0);
    requestAnimationFrame(() => this.page?.nativeElement.focus({ preventScroll: true }));
  }
}
