import { Component, OnInit, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { EventService } from '../../features/public/events/services/event.service';
import { Event } from '../../features/public/events/models/event.model';
import {
  formatEventTime,
  getTodayDateString,
  isPublicEventStatus
} from '../../features/public/events/utils/event-time.util';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [
    RouterLink,
    DatePipe,
    MatButtonModule,
    MatCardModule,
    MatChipsModule,
    MatDividerModule,
    MatIconModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './home.html',
  styleUrl: './home.css'
})
export class HomeComponent implements OnInit {
  readonly currentYear = new Date().getFullYear();

  private eventService = inject(EventService);

  events = signal<Event[]>([]);
  isLoading = signal<boolean>(true);
  errorMessage = signal<string>('');

  ngOnInit(): void {
    this.loadUpcomingEvents();
  }

  loadUpcomingEvents(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.eventService.getUpcomingEvents().subscribe({
      next: (response: Event[]) => {
        console.log('Upcoming Events API response:', response);
        const today = getTodayDateString();

        const upcomingEvents = response
          .filter((event) => this.isApprovedUpcoming(event, today))
          .sort((a, b) => a.eventDate.localeCompare(b.eventDate));

        this.events.set(upcomingEvents);
        this.isLoading.set(false);
      },
      error: (error) => {
        console.error('Error loading upcoming events:', error);
        this.errorMessage.set(
          'Unable to load upcoming events. Please try again later.'
        );
        this.isLoading.set(false);
      }
    });
  }

  formatTime(value: string | null | undefined): string {
    return formatEventTime(value);
  }

  private isApprovedUpcoming(event: Event, today: string): boolean {
    const eventDay = event.eventDate?.substring(0, 10) ?? '';
    const statusOk = !event.status || isPublicEventStatus(event.status);
    return statusOk && eventDay >= today;
  }
}
