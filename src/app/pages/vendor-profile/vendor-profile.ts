import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTabsModule } from '@angular/material/tabs';
import { catchError, forkJoin, of } from 'rxjs';

import { Category, Vendor } from '../../features/public/vendors/models/vendor.model';
import { VendorService } from '../../features/public/vendors/services/vendor.service';
import { getVendorInitials } from '../../features/public/vendors/utils/vendor-format.util';

type VendorProfileTab = 'about' | 'services' | 'gallery' | 'reviews';
const VENDOR_TABS: VendorProfileTab[] = ['about', 'services', 'gallery', 'reviews'];

@Component({
  selector: 'app-vendor-profile',
  standalone: true,
  imports: [
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatDividerModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatTabsModule
  ],
  templateUrl: './vendor-profile.html',
  styleUrl: './vendor-profile.scss'
})
export class VendorProfileComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private vendorService = inject(VendorService);
  private destroyRef = inject(DestroyRef);

  readonly vendor = signal<Vendor | null>(null);
  readonly categoryName = signal('General Vendor');
  readonly isLoading = signal(true);
  readonly errorMessage = signal('');
  readonly activeTab = signal<VendorProfileTab>('about');
  readonly selectedTabIndex = computed(() => VENDOR_TABS.indexOf(this.activeTab()));
  readonly copiedLink = signal(false);
  readonly backEventId = signal<number | null>(null);

  private currentVendorId: number | null = null;

  ngOnInit(): void {
    const eventIdParam = Number(this.route.snapshot.queryParamMap.get('eventId'));
    if (Number.isInteger(eventIdParam) && eventIdParam > 0) {
      this.backEventId.set(eventIdParam);
    }

    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const idParam = params.get('id');
        const parsedId = Number(idParam);

        if (!idParam || !Number.isInteger(parsedId) || parsedId <= 0) {
          this.currentVendorId = null;
          this.vendor.set(null);
          this.isLoading.set(false);
          this.errorMessage.set('Invalid vendor ID.');
          return;
        }

        this.currentVendorId = parsedId;
        this.loadVendorProfile(parsedId);
      });
  }

  loadVendorProfile(id: number): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    forkJoin({
      vendor: this.vendorService.getVendorById(id),
      categories: this.vendorService
        .getActiveCategories()
        .pipe(catchError(() => of([] as Category[])))
    }).subscribe({
      next: ({ vendor, categories }) => {
        this.vendor.set(vendor);
        const matchedCat = categories.find((c) => c.id === vendor.categoryId);
        this.categoryName.set(matchedCat?.name ?? 'General Vendor');
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.vendor.set(null);
        this.isLoading.set(false);
        this.errorMessage.set(this.extractErrorMessage(err));
      }
    });
  }

  retry(): void {
    if (this.currentVendorId !== null) {
      this.loadVendorProfile(this.currentVendorId);
    }
  }

  selectTab(tab: VendorProfileTab): void {
    this.activeTab.set(tab);
  }

  onTabIndexChange(index: number): void {
    const tab = VENDOR_TABS[index];
    if (tab) {
      this.activeTab.set(tab);
    }
  }

  getInitials(name: string | null | undefined): string {
    return getVendorInitials(name);
  }

  shareProfile(): void {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href).catch(() => undefined);
    }
    this.copiedLink.set(true);
    setTimeout(() => this.copiedLink.set(false), 2000);
  }

  private extractErrorMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 404) {
        return 'Vendor profile not found.';
      }
      const payload = err.error;
      if (payload && typeof payload === 'object' && 'message' in payload && typeof payload.message === 'string') {
        return payload.message;
      }
      if (err.status === 0) {
        return 'Unable to reach the server. Please check your connection and try again.';
      }
    }
    return 'Unable to load vendor profile. Please try again later.';
  }
}
