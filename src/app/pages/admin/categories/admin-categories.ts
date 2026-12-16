import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';

import {
  Category,
  CreateCategoryRequest
} from '../../../features/public/vendors/models/vendor.model';
import { VendorService } from '../../../features/public/vendors/services/vendor.service';
import { AdminSearchService } from '../services/admin-search.service';

@Component({
  selector: 'app-admin-categories',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatSlideToggleModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
    MatDividerModule
  ],
  templateUrl: './admin-categories.html',
  styleUrl: './admin-categories.scss'
})
export class AdminCategoriesComponent implements OnInit {
  private vendorService = inject(VendorService);
  private adminSearch = inject(AdminSearchService);
  private fb = inject(FormBuilder);

  readonly categories = signal<Category[]>([]);
  readonly isLoading = signal(true);
  readonly loadError = signal('');

  readonly searchTerm = signal('');
  readonly statusFilter = signal<'All' | 'Active' | 'Inactive'>('All');

  readonly modalOpen = signal(false);
  readonly editingCategoryId = signal<number | null>(null);
  readonly isSubmitting = signal(false);
  readonly formSubmitted = signal(false);
  readonly submitError = signal('');

  readonly deletingCategory = signal<Category | null>(null);
  readonly isDeleting = signal(false);
  readonly deleteError = signal('');

  readonly togglingCategoryId = signal<number | null>(null);
  readonly feedbackMessage = signal('');
  readonly feedbackTone = signal<'success' | 'error'>('success');

  readonly categoryForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    description: ['', [Validators.maxLength(500)]],
    isActive: [true]
  });

  readonly filteredCategories = computed(() => {
    const query = (this.searchTerm() || this.adminSearch.query()).trim().toLowerCase();
    const filter = this.statusFilter();

    return this.categories().filter((cat) => {
      if (filter === 'Active' && cat.isActive === false) {
        return false;
      }
      if (filter === 'Inactive' && cat.isActive !== false) {
        return false;
      }
      if (!query) {
        return true;
      }
      return (
        cat.name.toLowerCase().includes(query) ||
        (cat.description ?? '').toLowerCase().includes(query)
      );
    });
  });

  ngOnInit(): void {
    this.loadCategories();
  }

  loadCategories(): void {
    this.isLoading.set(true);
    this.loadError.set('');

    this.vendorService.getCategories().subscribe({
      next: (data) => {
        this.categories.set(data);
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.isLoading.set(false);
        this.loadError.set(
          this.extractErrorMessage(err, 'Unable to load categories. Please try again.')
        );
      }
    });
  }

  onSearchInput(event: globalThis.Event): void {
    const target = event.target as HTMLInputElement;
    this.searchTerm.set(target.value);
  }

  openAddModal(): void {
    this.editingCategoryId.set(null);
    this.categoryForm.reset({
      name: '',
      description: '',
      isActive: true
    });
    this.formSubmitted.set(false);
    this.submitError.set('');
    this.modalOpen.set(true);
  }

  openEditModal(category: Category): void {
    this.editingCategoryId.set(category.id);
    this.categoryForm.reset({
      name: category.name ?? '',
      description: category.description ?? '',
      isActive: category.isActive !== false
    });
    this.formSubmitted.set(false);
    this.submitError.set('');
    this.modalOpen.set(true);
  }

  closeCategoryModal(): void {
    this.modalOpen.set(false);
    this.editingCategoryId.set(null);
  }

  openDeleteModal(category: Category): void {
    this.deletingCategory.set(category);
    this.deleteError.set('');
  }

  closeDeleteModal(): void {
    if (this.isDeleting()) {
      return;
    }
    this.deletingCategory.set(null);
    this.deleteError.set('');
  }

  hasFieldError(field: 'name' | 'description'): boolean {
    const control = this.categoryForm.controls[field];
    return control.invalid && (control.touched || this.formSubmitted());
  }

  submitCategoryForm(): void {
    this.formSubmitted.set(true);
    this.categoryForm.markAllAsTouched();
    this.submitError.set('');

    if (this.categoryForm.invalid) {
      this.submitError.set('Please enter a valid category name before saving.');
      return;
    }

    const raw = this.categoryForm.getRawValue();
    const payload: CreateCategoryRequest = {
      name: raw.name.trim(),
      description: raw.description.trim() || null,
      isActive: raw.isActive
    };

    const editingId = this.editingCategoryId();
    this.isSubmitting.set(true);

    const request$ =
      editingId !== null
        ? this.vendorService.updateCategory(editingId, payload)
        : this.vendorService.createCategory(payload);

    request$.subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.closeCategoryModal();
        this.showFeedback(
          editingId !== null
            ? `Category "${payload.name}" updated successfully.`
            : `Category "${payload.name}" created successfully.`,
          'success'
        );
        this.loadCategories();
      },
      error: (err: unknown) => {
        this.isSubmitting.set(false);
        this.submitError.set(
          this.extractErrorMessage(err, 'Unable to save category. Please check the fields and try again.')
        );
      }
    });
  }

  toggleCategoryActive(category: Category): void {
    if (this.togglingCategoryId() !== null) {
      return;
    }

    const nextActive = !(category.isActive !== false);
    this.togglingCategoryId.set(category.id);

    this.vendorService
      .updateCategory(category.id, {
        name: category.name,
        description: category.description ?? null,
        isActive: nextActive
      })
      .subscribe({
        next: () => {
          this.togglingCategoryId.set(null);
          this.showFeedback(
            `Category "${category.name}" marked as ${nextActive ? 'Active' : 'Inactive'}.`,
            'success'
          );
          this.loadCategories();
        },
        error: (err: unknown) => {
          this.togglingCategoryId.set(null);
          this.showFeedback(
            this.extractErrorMessage(err, `Unable to update "${category.name}" status.`),
            'error'
          );
        }
      });
  }

  confirmDeleteCategory(): void {
    const target = this.deletingCategory();
    if (!target || this.isDeleting()) {
      return;
    }

    this.isDeleting.set(true);
    this.deleteError.set('');

    this.vendorService.deleteCategory(target.id).subscribe({
      next: () => {
        this.isDeleting.set(false);
        this.deletingCategory.set(null);
        this.showFeedback(`Category "${target.name}" deleted successfully.`, 'success');
        this.loadCategories();
      },
      error: (err: unknown) => {
        this.isDeleting.set(false);
        this.deleteError.set(
          this.extractErrorMessage(err, 'Unable to delete category. It may be linked to vendors.')
        );
      }
    });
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
      const record = payload as { message?: string; title?: string; errors?: Record<string, string[]> };
      if (record.message) {
        return record.message;
      }
      if (record.errors) {
        const firstList = Object.values(record.errors).find((arr) => Array.isArray(arr) && arr.length > 0);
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
