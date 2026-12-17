import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, forkJoin, of, switchMap } from 'rxjs';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';

import { Event as EventItem } from '../../../features/public/events/models/event.model';
import { EventService } from '../../../features/public/events/services/event.service';
import {
  Category,
  UpdateVendorRequest,
  Vendor,
  VendorApplicationItem
} from '../../../features/public/vendors/models/vendor.model';
import { VendorService } from '../../../features/public/vendors/services/vendor.service';
import {
  getVendorInitials,
  isVendorPublished,
  normalizeApplicationStatus
} from '../../../features/public/vendors/utils/vendor-format.util';
import { AdminSearchService } from '../services/admin-search.service';

export interface VendorApplicationDetailRow {
  id: number;
  eventId: number;
  eventName: string;
  appliedAt?: string;
  status: string;
}

export interface AdminVendorRow extends Vendor {
  categoryName: string;
  published: boolean;
  totalApplications: number;
  approvedApplications: number;
  pendingApplications: number;
  applicationsList: VendorApplicationDetailRow[];
}

@Component({
  selector: 'app-admin-vendors',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    DatePipe,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
    MatDividerModule
  ],
  templateUrl: './admin-vendors.html',
  styleUrl: './admin-vendors.scss'
})
export class AdminVendorsComponent implements OnInit {
  private vendorService = inject(VendorService);
  private eventService = inject(EventService);
  private adminSearch = inject(AdminSearchService);
  private fb = inject(FormBuilder);

  readonly vendors = signal<Vendor[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly applications = signal<VendorApplicationItem[]>([]);
  readonly events = signal<EventItem[]>([]);

  readonly isLoading = signal(true);
  readonly loadError = signal('');

  readonly searchTerm = signal('');
  readonly categoryFilter = signal<number>(0);
  readonly statusFilter = signal<'All' | 'Published' | 'Unpublished'>('All');

  readonly editingVendor = signal<AdminVendorRow | null>(null);
  readonly isSubmitting = signal(false);
  readonly formSubmitted = signal(false);
  readonly submitError = signal('');

  readonly inspectingVendor = signal<AdminVendorRow | null>(null);
  readonly updatingPublishId = signal<number | null>(null);

  readonly feedbackMessage = signal('');
  readonly feedbackTone = signal<'success' | 'error'>('success');

  readonly vendorForm = this.fb.nonNullable.group({
    businessName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(200)]],
    contactPerson: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
    phone: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(200)]],
    categoryId: [0, [Validators.required, Validators.min(1)]],
    description: ['', [Validators.maxLength(1000)]],
    logoUrl: ['', [Validators.maxLength(500), Validators.pattern(/^https?:\/\/.+/i)]],
    websiteUrl: ['', [Validators.maxLength(500), Validators.pattern(/^https?:\/\/.+/i)]],
    instagramUrl: ['', [Validators.maxLength(500), Validators.pattern(/^https?:\/\/.+/i)]]
  });

  readonly vendorRows = computed<AdminVendorRow[]>(() => {
    const categoryMap = new Map(this.categories().map((c) => [c.id, c.name]));
    const eventMap = new Map(this.events().map((e) => [e.id, e.name]));

    const appsByVendor = new Map<number, VendorApplicationDetailRow[]>();
    for (const app of this.applications()) {
      const list = appsByVendor.get(app.vendorId) ?? [];
      list.push({
        id: app.id,
        eventId: app.eventId,
        eventName: eventMap.get(app.eventId) ?? `Event #${app.eventId}`,
        appliedAt: app.appliedAt,
        status: normalizeApplicationStatus(app.status)
      });
      appsByVendor.set(app.vendorId, list);
    }

    return this.vendors().map((vendor) => {
      const list = appsByVendor.get(vendor.id) ?? [];
      const approvedCount = list.filter((a) => a.status.toLowerCase() === 'approved').length;
      const pendingCount = list.filter((a) => a.status.toLowerCase() === 'pending').length;

      return {
        ...vendor,
        categoryName: categoryMap.get(vendor.categoryId) ?? 'General Vendor',
        published: isVendorPublished(vendor.isPublished),
        totalApplications: list.length,
        approvedApplications: approvedCount,
        pendingApplications: pendingCount,
        applicationsList: list
      };
    });
  });

  readonly filteredVendors = computed(() => {
    const query = (this.searchTerm() || this.adminSearch.query()).trim().toLowerCase();
    const catId = this.categoryFilter();
    const status = this.statusFilter();

    return this.vendorRows().filter((row) => {
      if (catId > 0 && row.categoryId !== catId) {
        return false;
      }
      if (status === 'Published' && !row.published) {
        return false;
      }
      if (status === 'Unpublished' && row.published) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        row.businessName.toLowerCase().includes(query) ||
        (row.contactPerson ?? '').toLowerCase().includes(query) ||
        (row.email ?? '').toLowerCase().includes(query) ||
        (row.phone ?? '').toLowerCase().includes(query) ||
        row.categoryName.toLowerCase().includes(query)
      );
    });
  });

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.isLoading.set(true);
    this.loadError.set('');

    forkJoin({
      vendors: this.vendorService.getVendors(),
      categories: this.vendorService
        .getCategories()
        .pipe(catchError(() => this.vendorService.getActiveCategories().pipe(catchError(() => of([] as Category[]))))),
      applications: this.vendorService
        .getAllVendorApplications()
        .pipe(catchError(() => of([] as VendorApplicationItem[]))),
      events: this.eventService.getEvents().pipe(catchError(() => of([] as EventItem[])))
    }).subscribe({
      next: ({ vendors, categories, applications, events }) => {
        this.vendors.set(vendors);
        this.categories.set(categories);
        this.applications.set(applications);
        this.events.set(events);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.isLoading.set(false);
        this.loadError.set(
          this.extractErrorMessage(err, 'Unable to load vendors right now. Please try again.')
        );
      }
    });
  }

  onSearchInput(event: globalThis.Event): void {
    const target = event.target as HTMLInputElement;
    this.searchTerm.set(target.value);
  }

  onPhoneInput(event: globalThis.Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 10);
    if (input.value !== digits) {
      input.value = digits;
    }
    this.vendorForm.controls.phone.setValue(digits, { emitEvent: true });
  }

  getInitials(name: string): string {
    return getVendorInitials(name);
  }

  openEditModal(row: AdminVendorRow): void {
    this.editingVendor.set(row);
    const cleanedPhone = (row.phone ?? '').replace(/\D/g, '').slice(0, 10);

    this.vendorForm.reset({
      businessName: row.businessName ?? '',
      contactPerson: row.contactPerson ?? '',
      phone: cleanedPhone,
      email: row.email ?? '',
      categoryId: row.categoryId ?? 0,
      description: row.description ?? '',
      logoUrl: row.logoUrl ?? '',
      websiteUrl: row.websiteUrl ?? '',
      instagramUrl: row.instagramUrl ?? ''
    });
    this.formSubmitted.set(false);
    this.submitError.set('');
  }

  closeEditModal(): void {
    if (this.isSubmitting()) {
      return;
    }
    this.editingVendor.set(null);
    this.submitError.set('');
  }

  openApplicationsModal(row: AdminVendorRow): void {
    this.inspectingVendor.set(row);
  }

  closeApplicationsModal(): void {
    this.inspectingVendor.set(null);
  }

  hasFieldError(
    field:
      | 'businessName'
      | 'contactPerson'
      | 'phone'
      | 'email'
      | 'categoryId'
      | 'description'
      | 'logoUrl'
      | 'websiteUrl'
      | 'instagramUrl'
  ): boolean {
    const control = this.vendorForm.controls[field];
    return control.invalid && (control.touched || this.formSubmitted());
  }

  submitVendorForm(): void {
    const target = this.editingVendor();
    if (!target) {
      return;
    }

    this.formSubmitted.set(true);
    this.vendorForm.markAllAsTouched();
    this.submitError.set('');

    if (this.vendorForm.invalid) {
      this.submitError.set('Please fix the highlighted fields before saving.');
      return;
    }

    const raw = this.vendorForm.getRawValue();
    const payload: UpdateVendorRequest = {
      businessName: raw.businessName.trim(),
      contactPerson: raw.contactPerson.trim(),
      phone: raw.phone.trim(),
      email: raw.email.trim(),
      categoryId: Number(raw.categoryId),
      description: raw.description.trim() || null,
      logoUrl: raw.logoUrl.trim() || null,
      websiteUrl: raw.websiteUrl.trim() || null,
      instagramUrl: raw.instagramUrl.trim() || null
    };

    this.isSubmitting.set(true);
    this.vendorService.updateVendor(target.id, payload).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.editingVendor.set(null);
        this.showFeedback(`Vendor "${payload.businessName}" updated successfully.`, 'success');
        this.loadData();
      },
      error: (err: unknown) => {
        this.isSubmitting.set(false);
        this.submitError.set(
          this.extractErrorMessage(err, 'Unable to update vendor details. Please try again.')
        );
      }
    });
  }

  publishVendor(row: AdminVendorRow): void {
    if (this.updatingPublishId() !== null || row.published) {
      return;
    }

    this.updatingPublishId.set(row.id);
    this.vendorService.publishVendor(row.id).subscribe({
      next: () => {
        this.updatingPublishId.set(null);
        this.showFeedback(`Published "${row.businessName}".`, 'success');
        this.loadData();
      },
      error: (err: unknown) => {
        this.updatingPublishId.set(null);
        this.showFeedback(
          this.extractErrorMessage(err, `Unable to publish "${row.businessName}".`),
          'error'
        );
      }
    });
  }

  unpublishVendor(row: AdminVendorRow): void {
    if (this.updatingPublishId() !== null || !row.published) {
      return;
    }

    this.updatingPublishId.set(row.id);

    this.vendorService
      .unpublishVendor(row.id)
      .pipe(
        switchMap(() =>
          this.vendorService
            .getAllVendorApplications()
            .pipe(catchError(() => of(this.applications())))
        ),
        switchMap((latestApps) => {
          const appsToUnpublish = latestApps.filter(
            (app) =>
              app.vendorId === row.id &&
              normalizeApplicationStatus(app.status).toLowerCase() !== 'rejected'
          );

          if (appsToUnpublish.length === 0) {
            return of([]);
          }

          return forkJoin(
            appsToUnpublish.map((app) =>
              this.vendorService
                .rejectVendorApplication(app.id, 'Vendor unpublished by admin')
                .pipe(catchError(() => of(null)))
            )
          );
        })
      )
      .subscribe({
        next: () => {
          this.updatingPublishId.set(null);
          this.showFeedback(
            `Unpublished "${row.businessName}" and unpublished all associated vendor applications.`,
            'success'
          );
          this.loadData();
        },
        error: (err: unknown) => {
          this.updatingPublishId.set(null);
          this.showFeedback(
            this.extractErrorMessage(err, `Unable to unpublish "${row.businessName}".`),
            'error'
          );
        }
      });
  }

  getApplicationStatusClass(status: string): string {
    return status.toLowerCase();
  }

  dismissFeedback(): void {
    this.feedbackMessage.set('');
  }

  private showFeedback(message: string, tone: 'success' | 'error'): void {
    this.feedbackMessage.set(message);
    this.feedbackTone.set(tone);
  }

  private extractErrorMessage(err: unknown, fallback: string): string {
    if (!(err instanceof HttpErrorResponse)) {
      return fallback;
    }
    const payload = err.error;
    if (typeof payload === 'string' && payload.trim()) {
      return payload.trim();
    }
    if (payload && typeof payload === 'object') {
      const record = payload as {
        message?: string;
        title?: string;
        errors?: Record<string, string[]>;
      };
      if (record.message) {
        return record.message;
      }
      if (record.errors) {
        const firstList = Object.values(record.errors).find(
          (arr) => Array.isArray(arr) && arr.length > 0
        );
        if (firstList) {
          return firstList[0];
        }
      }
      if (record.title) {
        return record.title;
      }
    }
    return fallback;
  }
}
