import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatStepperModule } from '@angular/material/stepper';
import { switchMap } from 'rxjs';

import { Event as EventItem } from '../../features/public/events/models/event.model';
import { EventService } from '../../features/public/events/services/event.service';
import {
  isEventExpired,
  isPublicEventStatus
} from '../../features/public/events/utils/event-time.util';
import {
  Category,
  CreateVendorRequest,
  VendorApplicationResponse
} from '../../features/public/vendors/models/vendor.model';
import { VendorService } from '../../features/public/vendors/services/vendor.service';

type ApplicationStep = 1 | 2 | 3;

@Component({
  selector: 'app-vendor-application',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
    MatStepperModule
  ],
  templateUrl: './vendor-application.html',
  styleUrl: './vendor-application.scss'
})
export class VendorApplicationComponent implements OnInit {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private vendorService = inject(VendorService);
  private eventService = inject(EventService);

  readonly currentStep = signal<ApplicationStep>(1);
  readonly stepAttempted = signal<Record<ApplicationStep, boolean>>({
    1: false,
    2: false,
    3: false
  });

  readonly categories = signal<Category[]>([]);
  readonly events = signal<EventItem[]>([]);
  readonly isLoadingOptions = signal(true);
  readonly optionsError = signal('');

  readonly isSubmitting = signal(false);
  readonly submitError = signal('');
  readonly applicationSuccess = signal<{
    vendorId: number;
    application: VendorApplicationResponse;
    businessName: string;
    eventName: string;
  } | null>(null);

  readonly preselectedEventId = signal<number | null>(null);

  readonly form = this.fb.nonNullable.group({
    businessName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(200)]],
    contactPerson: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
    phone: ['', [Validators.required, Validators.pattern(/^\d{10}$/)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(200)]],
    description: ['', [Validators.maxLength(1000)]],
    categoryId: [0, [Validators.required, Validators.min(1)]],
    eventId: [0, [Validators.required, Validators.min(1)]],
    logoUrl: ['', [Validators.maxLength(500), Validators.pattern(/^https?:\/\/.+/i)]],
    websiteUrl: ['', [Validators.maxLength(500), Validators.pattern(/^https?:\/\/.+/i)]],
    instagramUrl: ['', [Validators.maxLength(500), Validators.pattern(/^https?:\/\/.+/i)]]
  });

  readonly selectedCategoryName = computed(() => {
    const id = Number(this.form.controls.categoryId.value);
    return this.categories().find((c) => c.id === id)?.name ?? 'Not selected';
  });

  readonly selectedEventName = computed(() => {
    const id = Number(this.form.controls.eventId.value);
    return this.events().find((e) => e.id === id)?.name ?? (id > 0 ? `Event #${id}` : 'Not selected');
  });

  ngOnInit(): void {
    const eventIdParam = Number(this.route.snapshot.queryParamMap.get('eventId'));
    if (Number.isInteger(eventIdParam) && eventIdParam > 0) {
      this.preselectedEventId.set(eventIdParam);
      this.form.controls.eventId.setValue(eventIdParam);
      this.form.controls.eventId.disable();
    }

    this.loadFormOptions();
  }

  loadFormOptions(): void {
    this.isLoadingOptions.set(true);
    this.optionsError.set('');

    this.vendorService.getActiveCategories().subscribe({
      next: (cats) => {
        this.categories.set(cats.filter((c) => c.isActive !== false));
        this.isLoadingOptions.set(false);
      },
      error: (err: unknown) => {
        this.isLoadingOptions.set(false);
        this.optionsError.set(
          this.extractErrorMessage(err, 'Unable to load categories. Please refresh and try again.')
        );
      }
    });

    this.eventService.getUpcomingEvents().subscribe({
      next: (upcomingResponse) => {
        const upcomingEvents = upcomingResponse.filter(
          (ev) => (!ev.status || isPublicEventStatus(ev.status)) && !isEventExpired(ev.eventDate)
        );
        this.events.set(upcomingEvents);
        if (
          this.preselectedEventId() &&
          !upcomingEvents.some((ev) => ev.id === this.preselectedEventId())
        ) {
          this.preselectedEventId.set(null);
          this.form.controls.eventId.enable();
          this.form.controls.eventId.setValue(0);
        }
      },
      error: () => {
        // Keep preselected eventId usable if events list fails to load
      }
    });
  }

  hasError(
    field:
      | 'businessName'
      | 'contactPerson'
      | 'phone'
      | 'email'
      | 'description'
      | 'categoryId'
      | 'eventId'
      | 'logoUrl'
      | 'websiteUrl'
      | 'instagramUrl',
    step: ApplicationStep
  ): boolean {
    const control = this.form.controls[field];
    return control.invalid && (control.touched || this.stepAttempted()[step]);
  }

  onPhoneInput(event: globalThis.Event): void {
    const input = event.target as HTMLInputElement;
    const digits = input.value.replace(/\D/g, '').slice(0, 10);
    if (input.value !== digits) {
      input.value = digits;
    }
    this.form.controls.phone.setValue(digits, { emitEvent: true });
  }

  onStepSelectionChange(index: number): void {
    const targetStep = (index + 1) as ApplicationStep;
    if (targetStep < this.currentStep()) {
      this.currentStep.set(targetStep);
    }
  }

  goToNextStep(): void {
    this.submitError.set('');
    const step = this.currentStep();
    this.trimCurrentFields();

    if (step === 1) {
      this.stepAttempted.update((prev) => ({ ...prev, 1: true }));
      const step1Controls = [
        this.form.controls.businessName,
        this.form.controls.contactPerson,
        this.form.controls.phone,
        this.form.controls.email,
        this.form.controls.description
      ];
      step1Controls.forEach((c) => {
        c.updateValueAndValidity();
        c.markAsTouched();
      });

      if (step1Controls.some((c) => c.invalid)) {
        return;
      }

      this.currentStep.set(2);
      return;
    }

    if (step === 2) {
      this.stepAttempted.update((prev) => ({ ...prev, 2: true }));
      const step2Controls = [
        this.form.controls.categoryId,
        this.form.controls.eventId,
        this.form.controls.logoUrl,
        this.form.controls.websiteUrl,
        this.form.controls.instagramUrl
      ];
      step2Controls.forEach((c) => {
        c.updateValueAndValidity();
        c.markAsTouched();
      });

      if (step2Controls.some((c) => c.invalid)) {
        return;
      }

      this.currentStep.set(3);
    }
  }

  goToPreviousStep(): void {
    this.submitError.set('');
    const step = this.currentStep();
    if (step === 2) {
      this.currentStep.set(1);
    } else if (step === 3) {
      this.currentStep.set(2);
    }
  }

  cancel(): void {
    const preselected = this.preselectedEventId();
    if (preselected) {
      this.router.navigate(['/events', preselected]);
      return;
    }
    this.router.navigateByUrl('/');
  }

  submitApplication(): void {
    this.stepAttempted.update((prev) => ({ ...prev, 3: true }));
    this.submitError.set('');
    this.trimCurrentFields();
    this.form.updateValueAndValidity();

    if (this.form.invalid || this.isSubmitting()) {
      this.form.markAllAsTouched();
      this.submitError.set('Please verify all required fields before submitting.');
      return;
    }

    const raw = this.form.getRawValue();
    const vendorPayload: CreateVendorRequest = {
      businessName: raw.businessName,
      contactPerson: raw.contactPerson,
      phone: raw.phone,
      email: raw.email,
      description: raw.description.length > 0 ? raw.description : null,
      logoUrl: raw.logoUrl.length > 0 ? raw.logoUrl : null,
      websiteUrl: raw.websiteUrl.length > 0 ? raw.websiteUrl : null,
      instagramUrl: raw.instagramUrl.length > 0 ? raw.instagramUrl : null,
      categoryId: Number(raw.categoryId)
    };
    const selectedEventId = Number(raw.eventId);

    this.isSubmitting.set(true);

    let createdVendorId = 0;

    this.vendorService
      .createVendor(vendorPayload)
      .pipe(
        switchMap((vendorRes) => {
          const resolvedId =
            vendorRes.id ??
            vendorRes.vendorId ??
            vendorRes.data?.id ??
            vendorRes.data?.vendorId ??
            0;

          if (!resolvedId || resolvedId <= 0) {
            throw new Error('Vendor was created but no vendor ID was returned.');
          }

          createdVendorId = resolvedId;
          return this.vendorService.createVendorApplication({
            vendorId: resolvedId,
            eventId: selectedEventId
          });
        })
      )
      .subscribe({
        next: (appRes) => {
          this.isSubmitting.set(false);
          this.applicationSuccess.set({
            vendorId: createdVendorId,
            application: appRes,
            businessName: vendorPayload.businessName,
            eventName: this.selectedEventName()
          });
        },
        error: (err: unknown) => {
          this.isSubmitting.set(false);
          this.submitError.set(
            this.extractErrorMessage(
              err,
              'Unable to submit your vendor application. Please check your details and try again.'
            )
          );
        }
      });
  }

  private trimCurrentFields(): void {
    const raw = this.form.getRawValue();
    this.form.patchValue(
      {
        businessName: raw.businessName.trim(),
        contactPerson: raw.contactPerson.trim(),
        phone: raw.phone.trim(),
        email: raw.email.trim(),
        description: raw.description.trim(),
        logoUrl: raw.logoUrl.trim(),
        websiteUrl: raw.websiteUrl.trim(),
        instagramUrl: raw.instagramUrl.trim()
      },
      { emitEvent: false }
    );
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
      if (err.status === 0) {
        return 'Unable to reach the server. Please verify the API is running.';
      }
    } else if (err instanceof Error && err.message) {
      return err.message;
    }

    return fallback;
  }
}
