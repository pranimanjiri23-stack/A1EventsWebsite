import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { catchError, forkJoin, of } from 'rxjs';

import { Category, Vendor } from '../../features/public/vendors/models/vendor.model';
import { VendorService } from '../../features/public/vendors/services/vendor.service';
import { getVendorInitials } from '../../features/public/vendors/utils/vendor-format.util';

export interface PublicVendorCard extends Vendor {
  categoryName: string;
}

@Component({
  selector: 'app-vendors-page',
  standalone: true,
  imports: [
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule
  ],
  templateUrl: './vendors.html',
  styleUrl: './vendors.scss'
})
export class VendorsPageComponent implements OnInit {
  private vendorService = inject(VendorService);
  private router = inject(Router);

  readonly vendors = signal<PublicVendorCard[]>([]);
  readonly categories = signal<Category[]>([]);
  readonly isLoading = signal(true);
  readonly errorMessage = signal('');

  readonly searchTerm = signal('');
  readonly selectedCategoryId = signal(0);

  readonly filteredVendors = computed(() => {
    const query = this.searchTerm().trim().toLowerCase();
    const catId = Number(this.selectedCategoryId());

    return this.vendors().filter((vendor) => {
      const matchesCat = catId === 0 || vendor.categoryId === catId;
      const matchesQuery =
        !query ||
        vendor.businessName.toLowerCase().includes(query) ||
        vendor.categoryName.toLowerCase().includes(query) ||
        (vendor.description ?? '').toLowerCase().includes(query);
      return matchesCat && matchesQuery;
    });
  });

  ngOnInit(): void {
    this.loadPublishedVendors();
  }

  loadPublishedVendors(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    forkJoin({
      vendors: this.vendorService.getPublishedVendors(),
      categories: this.vendorService
        .getActiveCategories()
        .pipe(catchError(() => of([] as Category[])))
    }).subscribe({
      next: ({ vendors, categories }) => {
        const categoryMap = new Map(categories.map((c) => [c.id, c.name]));
        this.categories.set(categories.filter((c) => c.isActive !== false));
        this.vendors.set(
          vendors.map((vendor) => ({
            ...vendor,
            categoryName: categoryMap.get(vendor.categoryId) ?? 'General Vendor'
          }))
        );
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.errorMessage.set('Unable to load vendors right now. Please try again later.');
      }
    });
  }

  onSearchInput(event: globalThis.Event): void {
    const input = event.target as HTMLInputElement;
    this.searchTerm.set(input.value);
  }

  onCategoryValueChange(value: number): void {
    this.selectedCategoryId.set(Number(value) || 0);
  }

  getInitials(name: string): string {
    return getVendorInitials(name);
  }

  openVendorProfile(vendorId: number, domEvent: globalThis.Event): void {
    const target = domEvent.target as HTMLElement | null;
    if (target?.closest('a, button')) {
      return;
    }
    this.router.navigate(['/vendors', vendorId]);
  }
}
