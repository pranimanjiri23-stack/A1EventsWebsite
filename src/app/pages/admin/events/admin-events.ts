import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatDividerModule } from '@angular/material/divider';

import {
  CreateEventRequest,
  Event as EventItem
} from '../../../features/public/events/models/event.model';
import { EventService } from '../../../features/public/events/services/event.service';
import { formatEventTime } from '../../../features/public/events/utils/event-time.util';
import {
  MAX_COMPRESSED_IMAGE_BYTES,
  MAX_UPLOAD_INPUT_BYTES,
  compressEventImage,
  formatFileSizeKb,
  isAllowedImageFile
} from '../../../features/public/events/utils/image-compress.util';
import { Category } from '../../../features/public/vendors/models/vendor.model';
import { VendorService } from '../../../features/public/vendors/services/vendor.service';
import {
  isVendorPublished,
  normalizeApplicationStatus
} from '../../../features/public/vendors/utils/vendor-format.util';
import { AdminSearchService } from '../services/admin-search.service';

export interface EventVendorApplicationRow {
  id: number;
  vendorId: number;
  eventId: number;
  businessName: string;
  contactPerson: string;
  email: string;
  phone: string;
  categoryName: string;
  isPublished: boolean;
  status: string;
  appliedAt?: string;
}

@Component({
  selector: 'app-admin-events',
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
  templateUrl: './admin-events.html',
  styleUrl: './admin-events.scss'
})
export class AdminEventsComponent implements OnInit {
  private eventService = inject(EventService);
  private vendorService = inject(VendorService);
  private adminSearch = inject(AdminSearchService);
  private fb = inject(FormBuilder);

  readonly events = signal<EventItem[]>([]);
  readonly isLoading = signal(true);
  readonly loadError = signal('');

  readonly searchTerm = signal('');
  readonly statusFilter = signal('All');

  readonly modalOpen = signal(false);
  readonly editingEventId = signal<number | null>(null);
  readonly isSubmitting = signal(false);
  readonly formSubmitted = signal(false);
  readonly submitError = signal('');

  readonly deletingEvent = signal<EventItem | null>(null);
  readonly isDeleting = signal(false);
  readonly deleteError = signal('');

  readonly selectedFile = signal<File | null>(null);
  readonly selectedFileName = signal('');
  readonly selectedFilePreview = signal<string | null>(null);
  readonly isCompressingImage = signal(false);
  readonly fileNotice = signal('');

  readonly updatingStatusId = signal<number | null>(null);

  readonly applicationsEvent = signal<EventItem | null>(null);
  readonly eventApplications = signal<EventVendorApplicationRow[]>([]);
  readonly isLoadingApplications = signal(false);
  readonly applicationsError = signal('');
  readonly applicationsNotice = signal('');
  readonly reviewingApplicationId = signal<number | null>(null);

  readonly feedbackMessage = signal('');
  readonly feedbackTone = signal<'success' | 'info' | 'error'>('success');

  readonly eventForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(200)]],
    description: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(2000)]],
    eventDate: ['', [Validators.required]],
    startTime: ['', [Validators.required]],
    endTime: ['', [Validators.required]],
    location: ['', [Validators.required, Validators.maxLength(300)]],
    imageUrl: ['', [Validators.maxLength(500), Validators.pattern(/^https?:\/\/.+/i)]]
  });

  readonly filteredEvents = computed(() => {
    const query = (this.searchTerm() || this.adminSearch.query()).trim().toLowerCase();
    const status = this.statusFilter().toLowerCase();

    return this.events().filter((item) => {
      const matchesStatus =
        status === 'all' || (item.status ?? '').toLowerCase() === status;
      const matchesQuery =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.location.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query);
      return matchesStatus && matchesQuery;
    });
  });

  readonly previewImageSrc = computed(() => {
    const localPreview = this.selectedFilePreview();
    if (localPreview) {
      return localPreview;
    }
    const url = this.eventForm.controls.imageUrl.value.trim();
    return /^https?:\/\/.+/i.test(url) ? url : null;
  });

  ngOnInit(): void {
    this.loadEvents();
  }

  loadEvents(): void {
    this.isLoading.set(true);
    this.loadError.set('');

    this.eventService.getEvents().subscribe({
      next: (data) => {
        this.events.set(data);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.isLoading.set(false);
        this.loadError.set(
          this.extractErrorMessage(err, 'Unable to load events. Please try again.')
        );
      }
    });
  }

  onSearchInput(event: globalThis.Event): void {
    const target = event.target as HTMLInputElement;
    this.searchTerm.set(target.value);
  }

  onStatusFilterChange(event: globalThis.Event): void {
    const target = event.target as HTMLSelectElement;
    this.statusFilter.set(target.value);
  }

  openAddModal(): void {
    this.editingEventId.set(null);
    this.resetFormState();
    this.modalOpen.set(true);
  }

  openEditModal(item: EventItem): void {
    this.editingEventId.set(item.id);
    this.eventForm.reset({
      name: item.name ?? '',
      description: item.description ?? '',
      eventDate: item.eventDate ? item.eventDate.substring(0, 10) : '',
      startTime: item.startTime ? item.startTime.substring(0, 5) : '',
      endTime: item.endTime ? item.endTime.substring(0, 5) : '',
      location: item.location ?? '',
      imageUrl: item.imageUrl ?? ''
    });
    this.formSubmitted.set(false);
    this.submitError.set('');
    this.clearSelectedFile();
    this.modalOpen.set(true);
  }

  closeEventModal(): void {
    this.modalOpen.set(false);
    this.editingEventId.set(null);
  }

  openDeleteModal(item: EventItem): void {
    this.deletingEvent.set(item);
    this.deleteError.set('');
  }

  closeDeleteModal(): void {
    if (this.isDeleting()) {
      return;
    }
    this.deletingEvent.set(null);
    this.deleteError.set('');
  }

  openApplicationsModal(item: EventItem): void {
    this.applicationsEvent.set(item);
    this.applicationsNotice.set('');
    this.loadEventApplications(item.id);
  }

  closeApplicationsModal(): void {
    if (this.reviewingApplicationId() !== null) {
      return;
    }
    this.applicationsEvent.set(null);
    this.eventApplications.set([]);
    this.applicationsError.set('');
    this.applicationsNotice.set('');
  }

  loadEventApplications(eventId: number): void {
    this.isLoadingApplications.set(true);
    this.applicationsError.set('');

    forkJoin({
      applications: this.vendorService.getVendorApplicationsByEvent(eventId),
      vendors: this.vendorService.getVendors(),
      categories: this.vendorService
        .getActiveCategories()
        .pipe(catchError(() => of([] as Category[])))
    }).subscribe({
      next: ({ applications, vendors, categories }) => {
        const vendorById = new Map(vendors.map((v) => [v.id, v]));
        const categoryById = new Map(categories.map((c) => [c.id, c.name]));

        const rows: EventVendorApplicationRow[] = applications.map((app) => {
          const vendor = app.vendor ?? vendorById.get(app.vendorId);
          return {
            id: app.id,
            vendorId: app.vendorId,
            eventId: app.eventId,
            businessName: vendor?.businessName ?? `Vendor #${app.vendorId}`,
            contactPerson: vendor?.contactPerson ?? '--',
            email: vendor?.email ?? '--',
            phone: vendor?.phone ?? '--',
            categoryName: vendor
              ? (categoryById.get(vendor.categoryId) ?? 'General Vendor')
              : 'General Vendor',
            isPublished: isVendorPublished(vendor?.isPublished),
            status: normalizeApplicationStatus(app.status),
            appliedAt: app.appliedAt
          };
        });

        this.eventApplications.set(rows);
        this.isLoadingApplications.set(false);
      },
      error: (err: unknown) => {
        this.isLoadingApplications.set(false);
        this.applicationsError.set(
          this.extractErrorMessage(err, 'Unable to load vendor applications for this event.')
        );
      }
    });
  }

  approveVendorApplication(row: EventVendorApplicationRow): void {
    if (this.reviewingApplicationId() !== null) {
      return;
    }

    this.reviewingApplicationId.set(row.id);
    this.applicationsError.set('');
    this.applicationsNotice.set('');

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
          this.reviewingApplicationId.set(null);
          this.applicationsNotice.set(
            `Approved "${row.businessName}" and published to the event vendor list.`
          );
          const ev = this.applicationsEvent();
          if (ev) {
            this.loadEventApplications(ev.id);
          }
        },
        error: (err: unknown) => {
          this.reviewingApplicationId.set(null);
          this.applicationsError.set(
            this.extractErrorMessage(err, `Unable to approve "${row.businessName}".`)
          );
        }
      });
  }

  rejectVendorApplication(row: EventVendorApplicationRow): void {
    if (this.reviewingApplicationId() !== null) {
      return;
    }

    this.reviewingApplicationId.set(row.id);
    this.applicationsError.set('');
    this.applicationsNotice.set('');

    this.vendorService.rejectVendorApplication(row.id).subscribe({
      next: () => {
        this.reviewingApplicationId.set(null);
        this.applicationsNotice.set(`Rejected "${row.businessName}" application.`);
        const ev = this.applicationsEvent();
        if (ev) {
          this.loadEventApplications(ev.id);
        }
      },
      error: (err: unknown) => {
        this.reviewingApplicationId.set(null);
        this.applicationsError.set(
          this.extractErrorMessage(err, `Unable to reject "${row.businessName}".`)
        );
      }
    });
  }

  confirmDeleteEvent(): void {
    const target = this.deletingEvent();
    if (!target || this.isDeleting()) {
      return;
    }

    this.isDeleting.set(true);
    this.deleteError.set('');

    this.eventService.deleteEvent(target.id).subscribe({
      next: () => {
        this.isDeleting.set(false);
        this.deletingEvent.set(null);
        this.events.update((list) => list.filter((ev) => ev.id !== target.id));
        this.showFeedback(`Event "${target.name}" deleted successfully.`, 'success');
      },
      error: (err: unknown) => {
        this.isDeleting.set(false);
        this.deleteError.set(
          this.extractErrorMessage(err, 'Unable to delete event. Please try again.')
        );
      }
    });
  }

  hasFieldError(
    field: 'name' | 'description' | 'eventDate' | 'startTime' | 'endTime' | 'location' | 'imageUrl'
  ): boolean {
    const control = this.eventForm.controls[field];
    return control.invalid && (control.touched || this.formSubmitted());
  }

  async onFileSelected(event: globalThis.Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) {
      return;
    }

    if (!isAllowedImageFile(file)) {
      this.fileNotice.set('Only .jpg, .jpeg, .png, and .webp image files are allowed.');
      input.value = '';
      return;
    }

    if (file.size > MAX_UPLOAD_INPUT_BYTES) {
      this.fileNotice.set('Selected image must be 10 MB or smaller.');
      input.value = '';
      return;
    }

    this.isCompressingImage.set(true);
    this.fileNotice.set('Optimizing image size for hosting...');
    input.value = '';

    try {
      const optimized = await compressEventImage(file);
      if (optimized.size > MAX_COMPRESSED_IMAGE_BYTES) {
        this.clearSelectedFile();
        this.fileNotice.set(
          `Image must be ${formatFileSizeKb(MAX_COMPRESSED_IMAGE_BYTES)} or smaller after optimization.`
        );
        return;
      }

      this.selectedFile.set(optimized);
      this.selectedFileName.set(optimized.name);
      this.fileNotice.set(
        `Ready to upload (${formatFileSizeKb(optimized.size)}). Will be saved when you submit.`
      );

      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          this.selectedFilePreview.set(reader.result);
        }
      };
      reader.readAsDataURL(optimized);
    } catch (err: unknown) {
      this.clearSelectedFile();
      this.fileNotice.set(
        err instanceof Error ? err.message : 'Unable to process the selected image.'
      );
    } finally {
      this.isCompressingImage.set(false);
    }
  }

  clearSelectedFile(): void {
    this.selectedFile.set(null);
    this.selectedFileName.set('');
    this.selectedFilePreview.set(null);
    this.fileNotice.set('');
  }

  submitEventForm(): void {
    this.formSubmitted.set(true);
    this.submitError.set('');

    if (this.isSubmitting() || this.isCompressingImage()) {
      return;
    }

    const rawBeforeTrim = this.eventForm.getRawValue();
    this.eventForm.patchValue(
      {
        name: rawBeforeTrim.name.trim(),
        description: rawBeforeTrim.description.trim(),
        location: rawBeforeTrim.location.trim(),
        imageUrl: rawBeforeTrim.imageUrl.trim()
      },
      { emitEvent: false }
    );
    this.eventForm.updateValueAndValidity();

    if (this.eventForm.invalid) {
      this.eventForm.markAllAsTouched();
      this.submitError.set(this.buildValidationSummary());
      return;
    }

    const raw = this.eventForm.getRawValue();
    const editId = this.editingEventId();
    const fileToUpload = this.selectedFile();

    if (fileToUpload && fileToUpload.size > MAX_COMPRESSED_IMAGE_BYTES) {
      this.submitError.set(
        `Image size must be ${formatFileSizeKb(MAX_COMPRESSED_IMAGE_BYTES)} or smaller.`
      );
      return;
    }

    this.isSubmitting.set(true);

    const imageUrl$ = fileToUpload
      ? this.eventService.uploadEventImage(fileToUpload).pipe(
          map((uploadRes) => {
            this.selectedFile.set(null);
            this.eventForm.controls.imageUrl.setValue(uploadRes.imageUrl);
            return uploadRes.imageUrl;
          })
        )
      : of(raw.imageUrl.length > 0 ? raw.imageUrl : null);

    imageUrl$
      .pipe(
        switchMap((resolvedImageUrl) => {
          const payload: CreateEventRequest = {
            name: raw.name,
            description: raw.description,
            eventDate: `${raw.eventDate}T00:00:00.000Z`,
            startTime: this.normalizeTime(raw.startTime),
            endTime: this.normalizeTime(raw.endTime),
            location: raw.location,
            imageUrl: resolvedImageUrl
          };

          return editId !== null
            ? this.eventService.updateEvent(editId, payload)
            : this.eventService.createEvent(payload);
        })
      )
      .subscribe({
        next: () => {
          this.isSubmitting.set(false);
          this.modalOpen.set(false);
          this.editingEventId.set(null);
          this.resetFormState();
          this.showFeedback(
            editId !== null
              ? `Event "${raw.name}" updated successfully.`
              : `Event "${raw.name}" created successfully.`,
            'success'
          );
          this.loadEvents();
        },
        error: (err: unknown) => {
          this.isSubmitting.set(false);
          this.submitError.set(
            this.extractErrorMessage(
              err,
              editId !== null
                ? 'Failed to update event. Please check your inputs.'
                : 'Failed to create event. Please check your inputs.'
            )
          );
        }
      });
  }

  approveEvent(item: EventItem): void {
    if (this.updatingStatusId() !== null) {
      return;
    }

    this.updatingStatusId.set(item.id);

    this.eventService.publishEvent(item.id).subscribe({
      next: () => {
        this.updatingStatusId.set(null);
        this.showFeedback(`Event "${item.name}" approved and published.`, 'success');
        this.loadEvents();
      },
      error: (err: unknown) => {
        this.updatingStatusId.set(null);
        this.showFeedback(
          this.extractErrorMessage(err, `Unable to approve "${item.name}".`),
          'error'
        );
      }
    });
  }

  rejectEvent(item: EventItem): void {
    if (this.updatingStatusId() !== null) {
      return;
    }

    this.updatingStatusId.set(item.id);

    this.eventService.cancelEvent(item.id).subscribe({
      next: () => {
        this.updatingStatusId.set(null);
        this.showFeedback(`Event "${item.name}" rejected (cancelled).`, 'info');
        this.loadEvents();
      },
      error: (err: unknown) => {
        this.updatingStatusId.set(null);
        this.showFeedback(
          this.extractErrorMessage(err, `Unable to reject "${item.name}".`),
          'error'
        );
      }
    });
  }

  dismissFeedback(): void {
    this.feedbackMessage.set('');
  }

  getStatusClass(status: string | null | undefined): string {
    const normalized = (status ?? '').toLowerCase();
    if (normalized === 'published' || normalized === 'approved') {
      return 'approved';
    }
    if (normalized === 'cancelled' || normalized === 'rejected') {
      return 'rejected';
    }
    return 'pending';
  }

  formatTime(value: string | null | undefined): string {
    return formatEventTime(value);
  }

  private normalizeTime(timeValue: string): string {
    const trimmed = timeValue.trim();
    return trimmed.length === 5 ? `${trimmed}:00` : trimmed;
  }

  private buildValidationSummary(): string {
    const issues: string[] = [];
    const c = this.eventForm.controls;

    if (c.name.invalid) {
      issues.push('Event Name (3–200 chars)');
    }
    if (c.eventDate.invalid) {
      issues.push('Event Date');
    }
    if (c.location.invalid) {
      issues.push('Location');
    }
    if (c.startTime.invalid) {
      issues.push('Start Time');
    }
    if (c.endTime.invalid) {
      issues.push('End Time');
    }
    if (c.description.invalid) {
      issues.push('Description (min 10 chars)');
    }
    if (c.imageUrl.invalid) {
      issues.push('Hosted Image URL (must start with http:// or https://)');
    }

    return issues.length > 0
      ? `Please check: ${issues.join(', ')}.`
      : 'Please complete all required fields.';
  }

  private showFeedback(message: string, tone: 'success' | 'info' | 'error'): void {
    this.feedbackMessage.set(message);
    this.feedbackTone.set(tone);
  }

  private resetFormState(): void {
    this.eventForm.reset({
      name: '',
      description: '',
      eventDate: '',
      startTime: '',
      endTime: '',
      location: '',
      imageUrl: ''
    });
    this.formSubmitted.set(false);
    this.submitError.set('');
    this.clearSelectedFile();
  }

  private extractErrorMessage(err: unknown, fallback: string): string {
    if (err instanceof HttpErrorResponse) {
      const payload = err.error;
      if (payload && typeof payload === 'object') {
        if ('errors' in payload && payload.errors && typeof payload.errors === 'object') {
          const messages = Object.values(payload.errors as Record<string, unknown>)
            .flatMap((val) => (Array.isArray(val) ? val : [val]))
            .filter((val): val is string => typeof val === 'string' && val.trim().length > 0);
          if (messages.length > 0) {
            return messages.join(' ');
          }
        }
        if ('message' in payload && typeof payload.message === 'string' && payload.message.trim()) {
          return payload.message;
        }
        if ('title' in payload && typeof payload.title === 'string' && payload.title.trim()) {
          return payload.title;
        }
      }
      if (typeof payload === 'string' && payload.trim()) {
        return payload;
      }
      if (err.status === 401) {
        return 'Your session has expired. Please sign in again.';
      }
      if (err.status === 0) {
        return 'Unable to reach the server. Please verify the API is running.';
      }
    }
    return fallback;
  }
}
