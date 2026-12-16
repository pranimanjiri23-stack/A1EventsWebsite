import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of, switchMap } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDividerModule } from '@angular/material/divider';

import { Event as EventItem } from '../../../features/public/events/models/event.model';
import { EventService } from '../../../features/public/events/services/event.service';
import {
  getTodayDateString,
  isEventExpired,
  isPublicEventStatus
} from '../../../features/public/events/utils/event-time.util';
import {
  Category,
  Vendor,
  VendorApplicationItem
} from '../../../features/public/vendors/models/vendor.model';
import { VendorService } from '../../../features/public/vendors/services/vendor.service';
import {
  isVendorPublished,
  normalizeApplicationStatus
} from '../../../features/public/vendors/utils/vendor-format.util';
import { AdminSearchService } from '../services/admin-search.service';

interface KpiCard {
  id: 'events' | 'vendors' | 'pending' | 'published';
  label: string;
  value: number;
  subtext: string;
  tone: 'purple' | 'indigo' | 'red' | 'green';
}

interface MonthlyEventsStat {
  month: string;
  completed: number;
  ongoing: number;
  upcoming: number;
}

interface CategoryShare {
  name: string;
  count: number;
  color: string;
}

interface DonutSegment extends CategoryShare {
  dashArray: string;
  dashOffset: number;
}

interface RecentApplicationRow {
  id: number;
  vendorId: number;
  eventId: number;
  businessName: string;
  eventName: string;
  category: string;
  appliedAt?: string;
  status: string;
  isPublished: boolean;
}

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec'
];

const CATEGORY_COLORS = [
  '#7c3aed',
  '#3b82f6',
  '#2dd4bf',
  '#f59e0b',
  '#fb923c',
  '#94a3b8'
];

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [
    RouterLink,
    DatePipe,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
    MatDividerModule
  ],
  templateUrl: './admin-dashboard.html',
  styleUrl: './admin-dashboard.scss'
})
export class AdminDashboardComponent implements OnInit {
  private eventService = inject(EventService);
  private vendorService = inject(VendorService);
  private adminSearch = inject(AdminSearchService);

  readonly events = signal<EventItem[]>([]);
  readonly upcomingEventsFromApi = signal<EventItem[] | null>(null);
  readonly vendors = signal<Vendor[]>([]);
  readonly applications = signal<VendorApplicationItem[]>([]);
  readonly categories = signal<Category[]>([]);

  readonly isLoading = signal(true);
  readonly errorMessage = signal('');
  readonly actionNotice = signal('');
  readonly reviewingAppId = signal<number | null>(null);

  readonly totalVendors = computed(() => this.vendors().length);

  readonly upcomingEvents = computed(() => {
    const today = getTodayDateString();
    const apiUpcoming = this.upcomingEventsFromApi();
    const source =
      apiUpcoming !== null
        ? apiUpcoming.filter(
            (ev) => (!ev.status || isPublicEventStatus(ev.status)) && !isEventExpired(ev.eventDate, today)
          )
        : this.events().filter(
            (ev) => isPublicEventStatus(ev.status) && !isEventExpired(ev.eventDate, today)
          );

    return [...source].sort((a, b) => a.eventDate.localeCompare(b.eventDate));
  });

  readonly kpiCards = computed<KpiCard[]>(() => {
    const allEvents = this.events();
    const allVendors = this.vendors();
    const allApps = this.applications();

    const upcomingCount = this.upcomingEvents().length;
    const pendingCount = allApps.filter(
      (app) => normalizeApplicationStatus(app.status).toLowerCase() === 'pending'
    ).length;
    const publishedCount = allVendors.filter((v) => isVendorPublished(v.isPublished)).length;
    const publishedPct =
      allVendors.length > 0 ? Math.round((publishedCount / allVendors.length) * 100) : 0;

    return [
      {
        id: 'events',
        label: 'Total Events',
        value: allEvents.length,
        subtext: `${upcomingCount} upcoming`,
        tone: 'purple'
      },
      {
        id: 'vendors',
        label: 'Total Vendors',
        value: allVendors.length,
        subtext: `${this.categories().length} active categories`,
        tone: 'indigo'
      },
      {
        id: 'pending',
        label: 'Pending Applications',
        value: pendingCount,
        subtext: `${allApps.length} total applications`,
        tone: 'red'
      },
      {
        id: 'published',
        label: 'Published Vendors',
        value: publishedCount,
        subtext: `${publishedPct}% registered vendors`,
        tone: 'green'
      }
    ];
  });

  readonly monthlyStats = computed<MonthlyEventsStat[]>(() => {
    const today = getTodayDateString();
    const buckets: MonthlyEventsStat[] = MONTH_LABELS.map((month) => ({
      month,
      completed: 0,
      ongoing: 0,
      upcoming: 0
    }));

    for (const ev of this.events()) {
      const dateStr = ev.eventDate?.substring(0, 10) ?? '';
      const monthIndex = Number(dateStr.substring(5, 7)) - 1;
      if (!Number.isInteger(monthIndex) || monthIndex < 0 || monthIndex > 11) {
        continue;
      }

      const status = (ev.status ?? '').trim().toLowerCase();
      if (status === 'cancelled' || status === 'rejected' || isEventExpired(ev.eventDate, today)) {
        buckets[monthIndex].completed += 1;
      } else if (dateStr === today) {
        buckets[monthIndex].ongoing += 1;
      } else {
        buckets[monthIndex].upcoming += 1;
      }
    }

    return buckets;
  });

  readonly chartMax = computed(() => {
    const highest = Math.max(
      ...this.monthlyStats().map((m) => m.completed + m.ongoing + m.upcoming),
      0
    );
    if (highest <= 4) {
      return 4;
    }
    return Math.ceil(highest / 4) * 4;
  });

  readonly yAxisTicks = computed(() => {
    const max = this.chartMax();
    return [max, Math.round(max * 0.75), Math.round(max * 0.5), Math.round(max * 0.25), 0];
  });

  readonly categoryShares = computed<CategoryShare[]>(() => {
    const categoryMap = new Map(this.categories().map((c) => [c.id, c.name]));
    const counts = new Map<string, number>();

    for (const vendor of this.vendors()) {
      const name = categoryMap.get(vendor.categoryId) ?? 'Other';
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }

    const sorted = Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    if (sorted.length <= 6) {
      return sorted.map((item, idx) => ({
        ...item,
        color: CATEGORY_COLORS[idx % CATEGORY_COLORS.length]
      }));
    }

    const topFive = sorted.slice(0, 5);
    const othersCount = sorted.slice(5).reduce((sum, item) => sum + item.count, 0);

    return [
      ...topFive.map((item, idx) => ({
        ...item,
        color: CATEGORY_COLORS[idx]
      })),
      { name: 'Others', count: othersCount, color: CATEGORY_COLORS[5] }
    ];
  });

  readonly donutSegments = computed<DonutSegment[]>(() => {
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    const total = this.totalVendors();
    if (total === 0) {
      return [];
    }

    let accumulatedLength = 0;
    return this.categoryShares().map((item) => {
      const segmentLength = (item.count / total) * circumference;
      const gap = this.categoryShares().length > 1 ? 2.5 : 0;
      const visibleLength = Math.max(segmentLength - gap, 0);
      const segment: DonutSegment = {
        ...item,
        dashArray: `${visibleLength} ${circumference - visibleLength}`,
        dashOffset: -accumulatedLength
      };
      accumulatedLength += segmentLength;
      return segment;
    });
  });

  readonly recentApplications = computed<RecentApplicationRow[]>(() => {
    const vendorMap = new Map(this.vendors().map((v) => [v.id, v]));
    const categoryMap = new Map(this.categories().map((c) => [c.id, c.name]));
    const eventMap = new Map(this.events().map((e) => [e.id, e.name]));
    const query = this.adminSearch.query().trim().toLowerCase();

    return [...this.applications()]
      .sort((a, b) => {
        const timeA = a.appliedAt ?? '';
        const timeB = b.appliedAt ?? '';
        if (timeA !== timeB) {
          return timeB.localeCompare(timeA);
        }
        return (b.id ?? 0) - (a.id ?? 0);
      })
      .map((app) => {
        const vendor = app.vendor ?? vendorMap.get(app.vendorId);
        return {
          id: app.id,
          vendorId: app.vendorId,
          eventId: app.eventId,
          businessName: vendor?.businessName ?? `Vendor #${app.vendorId}`,
          eventName: eventMap.get(app.eventId) ?? `Event #${app.eventId}`,
          category: vendor
            ? (categoryMap.get(vendor.categoryId) ?? 'General')
            : 'General',
          appliedAt: app.appliedAt,
          status: normalizeApplicationStatus(app.status),
          isPublished: isVendorPublished(vendor?.isPublished)
        };
      })
      .filter((row) => {
        if (!query) {
          return true;
        }
        return (
          row.businessName.toLowerCase().includes(query) ||
          row.eventName.toLowerCase().includes(query) ||
          row.category.toLowerCase().includes(query) ||
          row.status.toLowerCase().includes(query)
        );
      })
      .slice(0, 5);
  });

  readonly topUpcomingEvents = computed(() => {
    const query = this.adminSearch.query().trim().toLowerCase();
    return this.upcomingEvents()
      .filter((ev) => {
        if (!query) {
          return true;
        }
        return (
          ev.name.toLowerCase().includes(query) ||
          ev.location.toLowerCase().includes(query) ||
          ev.description.toLowerCase().includes(query)
        );
      })
      .slice(0, 4);
  });

  ngOnInit(): void {
    this.loadDashboardData();
  }

  loadDashboardData(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    forkJoin({
      events: this.eventService.getEvents(),
      upcomingEvents: this.eventService
        .getUpcomingEvents()
        .pipe(catchError(() => of(null))),
      vendors: this.vendorService.getVendors(),
      applications: this.vendorService
        .getAllVendorApplications()
        .pipe(catchError(() => of([] as VendorApplicationItem[]))),
      categories: this.vendorService
        .getActiveCategories()
        .pipe(catchError(() => of([] as Category[])))
    }).subscribe({
      next: ({ events, upcomingEvents, vendors, applications, categories }) => {
        this.events.set(events);
        this.upcomingEventsFromApi.set(upcomingEvents);
        this.vendors.set(vendors);
        this.applications.set(applications);
        this.categories.set(categories);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.errorMessage.set('Unable to load dashboard metrics. Please try again.');
      }
    });
  }

  approveApplication(row: RecentApplicationRow): void {
    if (this.reviewingAppId() !== null) {
      return;
    }

    this.reviewingAppId.set(row.id);
    this.actionNotice.set('');

    this.vendorService
      .approveVendorApplication(row.id)
      .pipe(
        switchMap(() =>
          row.isPublished
            ? of(undefined)
            : this.vendorService.publishVendor(row.vendorId)
        )
      )
      .subscribe({
        next: () => {
          this.reviewingAppId.set(null);
          this.actionNotice.set(`Approved "${row.businessName}" for ${row.eventName}.`);
          this.loadDashboardData();
        },
        error: () => {
          this.reviewingAppId.set(null);
          this.errorMessage.set(`Unable to approve "${row.businessName}". Please try again.`);
        }
      });
  }

  rejectApplication(row: RecentApplicationRow): void {
    if (this.reviewingAppId() !== null) {
      return;
    }

    this.reviewingAppId.set(row.id);
    this.actionNotice.set('');

    this.vendorService.rejectVendorApplication(row.id).subscribe({
      next: () => {
        this.reviewingAppId.set(null);
        this.actionNotice.set(`Rejected "${row.businessName}" application.`);
        this.loadDashboardData();
      },
      error: () => {
        this.reviewingAppId.set(null);
        this.errorMessage.set(`Unable to reject "${row.businessName}". Please try again.`);
      }
    });
  }

  barSegmentPercent(count: number): number {
    const max = this.chartMax();
    return max > 0 ? (count / max) * 100 : 0;
  }

  getStatusClass(status: string): string {
    return status.toLowerCase();
  }
}
