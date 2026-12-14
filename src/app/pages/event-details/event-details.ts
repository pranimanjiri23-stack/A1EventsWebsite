import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTabsModule } from '@angular/material/tabs';
import { catchError, forkJoin, of } from 'rxjs';

import { Event as EventItem } from '../../features/public/events/models/event.model';
import { EventService } from '../../features/public/events/services/event.service';
import {
  formatEventTime,
  isEventExpired
} from '../../features/public/events/utils/event-time.util';
import {
  Category,
  ParticipatingVendor
} from '../../features/public/vendors/models/vendor.model';
import { VendorService } from '../../features/public/vendors/services/vendor.service';
import {
  getVendorInitials,
  isApplicationApproved,
  isVendorPublished,
  normalizeApplicationStatus
} from '../../features/public/vendors/utils/vendor-format.util';

type EventDetailsTab = 'about' | 'details' | 'vendors' | 'gallery';
const TAB_ORDER: EventDetailsTab[] = ['about', 'details', 'vendors', 'gallery'];

@Component({
  selector: 'app-event-details',
  standalone: true,
  imports: [
    RouterLink,
    DatePipe,
    MatButtonModule,
    MatCardModule,
    MatDividerModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTabsModule
  ],
  templateUrl: './event-details.html',
  styleUrl: './event-details.scss'
})
export class EventDetailsComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private eventService = inject(EventService);
  private vendorService = inject(VendorService);
  private destroyRef = inject(DestroyRef);

  readonly event = signal<EventItem | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal('');
  readonly activeTab = signal<EventDetailsTab>('about');
  readonly selectedTabIndex = computed(() => TAB_ORDER.indexOf(this.activeTab()));

  readonly participatingVendors = signal<ParticipatingVendor[]>([]);
  readonly isLoadingVendors = signal(false);
  readonly vendorsError = signal('');

  private currentEventId: number | null = null;

  ngOnInit(): void {
    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const idParam = params.get('id');
        const parsedId = Number(idParam);

        if (!idParam || !Number.isInteger(parsedId) || parsedId <= 0) {
          this.currentEventId = null;
          this.event.set(null);
          this.isLoading.set(false);
          this.errorMessage.set('Invalid event ID.');
          return;
        }

        this.currentEventId = parsedId;
        this.loadEventDetails(parsedId);
        this.loadParticipatingVendors(parsedId);
      });
  }

  loadEventDetails(id: number): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.eventService.getEventById(id).subscribe({
      next: (data) => {
        this.event.set(data);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.event.set(null);
        this.isLoading.set(false);
        this.errorMessage.set(this.extractErrorMessage(err));
      }
    });
  }

  loadParticipatingVendors(eventId: number): void {
    this.isLoadingVendors.set(true);
    this.vendorsError.set('');

    forkJoin({
      publishedVendors: this.vendorService.getPublishedVendors(),
      categories: this.vendorService
        .getActiveCategories()
        .pipe(catchError(() => of([] as Category[]))),
      applications: this.vendorService.getVendorApplicationsByEvent(eventId)
    }).subscribe({
      next: ({ publishedVendors, categories, applications }) => {
        const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
        const publishedById = new Map(publishedVendors.map((v) => [v.id, v]));

        const seenVendorIds = new Set<number>();
        const mapped: ParticipatingVendor[] = [];

        for (const app of applications) {
          if (app.eventId != null && app.eventId !== eventId) {
            continue;
          }
          if (!isApplicationApproved(app.status)) {
            continue;
          }

          const publishedMatch = publishedById.get(app.vendorId);
          const embeddedVendor =
            app.vendor && isVendorPublished(app.vendor.isPublished)
              ? app.vendor
              : undefined;
          const matchedVendor = publishedMatch ?? embeddedVendor;

          if (matchedVendor && !seenVendorIds.has(matchedVendor.id)) {
            seenVendorIds.add(matchedVendor.id);
            mapped.push({
              ...matchedVendor,
              categoryName:
                categoryMap.get(matchedVendor.categoryId) ?? 'General Vendor',
              applicationStatus: normalizeApplicationStatus(app.status)
            });
          }
        }

        this.participatingVendors.set(mapped);
        this.isLoadingVendors.set(false);
      },
      error: () => {
        this.isLoadingVendors.set(false);
        this.vendorsError.set('Unable to load participating vendors right now.');
      }
    });
  }

  retry(): void {
    if (this.currentEventId !== null) {
      this.loadEventDetails(this.currentEventId);
      this.loadParticipatingVendors(this.currentEventId);
    }
  }

  selectTab(tab: EventDetailsTab): void {
    this.activeTab.set(tab);
  }

  onTabIndexChange(index: number): void {
    const tab = TAB_ORDER[index];
    if (tab) {
      this.activeTab.set(tab);
    }
  }

  formatTime(value: string | null | undefined): string {
    return formatEventTime(value);
  }

  isExpired(eventDate: string | null | undefined): boolean {
    return isEventExpired(eventDate);
  }

  getVendorInitials(name: string): string {
    return getVendorInitials(name);
  }

  openVendorProfile(vendorId: number, eventId: number, domEvent: globalThis.Event): void {
    const target = domEvent.target as HTMLElement | null;
    if (target?.closest('a, button')) {
      return;
    }
    this.router.navigate(['/vendors', vendorId], {
      queryParams: { eventId }
    });
  }

  getStatusClass(status: string | null | undefined): string {
    const normalized = (status ?? '').trim().toLowerCase();
    if (normalized === 'published' || normalized === 'approved') {
      return 'approved';
    }
    if (normalized === 'cancelled' || normalized === 'rejected') {
      return 'rejected';
    }
    return 'pending';
  }

  private extractErrorMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 404) {
        return 'Event not found. It may have been removed or is no longer available.';
      }
      const payload = err.error;
      if (payload && typeof payload === 'object' && 'message' in payload && typeof payload.message === 'string') {
        return payload.message;
      }
      if (err.status === 0) {
        return 'Unable to reach the server. Please check your connection and try again.';
      }
    }
    return 'Unable to load event details. Please try again later.';
  }
}
