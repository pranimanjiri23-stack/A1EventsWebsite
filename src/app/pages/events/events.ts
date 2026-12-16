import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { Event as EventItem } from '../../features/public/events/models/event.model';
import { EventService } from '../../features/public/events/services/event.service';
import {
  formatEventTime,
  getTodayDateString,
  isEventExpired,
  isPublicEventStatus
} from '../../features/public/events/utils/event-time.util';

type EventsFilterMode = 'all' | 'upcoming' | 'expired';

@Component({
  selector: 'app-events-page',
  standalone: true,
  imports: [
    RouterLink,
    DatePipe,
    MatButtonModule,
    MatCardModule,
    MatChipsModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './events.html',
  styleUrl: './events.scss'
})
export class EventsPageComponent implements OnInit {
  private eventService = inject(EventService);

  readonly allPublicEvents = signal<EventItem[]>([]);
  readonly upcomingFromApi = signal<EventItem[] | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal('');

  readonly searchTerm = signal('');
  readonly filterMode = signal<EventsFilterMode>('all');

  private matchesSearch(ev: EventItem): boolean {
    const query = this.searchTerm().trim().toLowerCase();
    if (!query) {
      return true;
    }
    return (
      ev.name.toLowerCase().includes(query) ||
      ev.location.toLowerCase().includes(query) ||
      ev.description.toLowerCase().includes(query)
    );
  }

  readonly upcomingEvents = computed(() => {
    const today = getTodayDateString();
    const apiUpcoming = this.upcomingFromApi();
    const source =
      apiUpcoming !== null
        ? apiUpcoming.filter(
            (ev) => (!ev.status || isPublicEventStatus(ev.status)) && !isEventExpired(ev.eventDate, today)
          )
        : this.allPublicEvents().filter((ev) => !isEventExpired(ev.eventDate, today));

    return source
      .filter((ev) => this.matchesSearch(ev))
      .sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  });

  readonly expiredEvents = computed(() => {
    const today = getTodayDateString();
    return this.allPublicEvents()
      .filter((ev) => isEventExpired(ev.eventDate, today) && this.matchesSearch(ev))
      .sort((a, b) => b.eventDate.localeCompare(a.eventDate));
  });

  ngOnInit(): void {
    this.loadEvents();
  }

  loadEvents(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    forkJoin({
      upcoming: this.eventService.getUpcomingEvents().pipe(catchError(() => of(null))),
      events: this.eventService.getEvents()
    }).subscribe({
      next: ({ upcoming, events }) => {
        const publicEvents = events.filter((ev) => isPublicEventStatus(ev.status));
        this.upcomingFromApi.set(upcoming);
        this.allPublicEvents.set(publicEvents);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.errorMessage.set('Unable to load events right now. Please try again later.');
      }
    });
  }

  onSearchInput(event: globalThis.Event): void {
    const input = event.target as HTMLInputElement;
    this.searchTerm.set(input.value);
  }

  setFilter(mode: EventsFilterMode): void {
    this.filterMode.set(mode);
  }

  formatTime(value: string | null | undefined): string {
    return formatEventTime(value);
  }
}
