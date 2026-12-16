import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { AdminCategoriesComponent } from './admin-categories';
import { AdminSearchService } from '../services/admin-search.service';
import { environment } from '../../../../environments/environment';

describe('AdminCategoriesComponent', () => {
  let component: AdminCategoriesComponent;
  let fixture: ComponentFixture<AdminCategoriesComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminCategoriesComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(AdminCategoriesComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads categories from GET /api/Categories and filters by search/status', () => {
    const req = httpMock.expectOne(`${environment.apiUrl}/Categories`);
    expect(req.request.method).toBe('GET');
    req.flush([
      { id: 1, name: 'Catering', description: 'Food & drinks', isActive: true },
      { id: 2, name: 'Lighting', description: 'Stage lights', isActive: false }
    ]);

    expect(component.isLoading()).toBe(false);
    expect(component.filteredCategories().length).toBe(2);

    component.statusFilter.set('Active');
    expect(component.filteredCategories().map((c) => c.name)).toEqual(['Catering']);

    component.statusFilter.set('All');
    const searchService = TestBed.inject(AdminSearchService);
    searchService.setQuery('stage');
    expect(component.filteredCategories().map((c) => c.name)).toEqual(['Lighting']);
    searchService.clear();
  });

  it('creates a category via POST /api/Categories', () => {
    httpMock.expectOne(`${environment.apiUrl}/Categories`).flush([]);

    component.openAddModal();
    component.categoryForm.setValue({
      name: 'Photography',
      description: 'Event photo and video coverage',
      isActive: true
    });
    component.submitCategoryForm();

    const postReq = httpMock.expectOne(`${environment.apiUrl}/Categories`);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({
      name: 'Photography',
      description: 'Event photo and video coverage',
      isActive: true
    });
    postReq.flush({
      id: 3,
      name: 'Photography',
      description: 'Event photo and video coverage',
      isActive: true
    });

    httpMock.expectOne(`${environment.apiUrl}/Categories`).flush([
      {
        id: 3,
        name: 'Photography',
        description: 'Event photo and video coverage',
        isActive: true
      }
    ]);

    expect(component.modalOpen()).toBe(false);
    expect(component.feedbackTone()).toBe('success');
    expect(component.categories().length).toBe(1);
  });

  it('updates a category via PUT /api/Categories/{id}', () => {
    const existing = {
      id: 5,
      name: 'Decor',
      description: 'Floral setup',
      isActive: true
    };
    httpMock.expectOne(`${environment.apiUrl}/Categories`).flush([existing]);

    component.openEditModal(existing);
    component.categoryForm.patchValue({
      name: 'Decoration & Themes',
      isActive: false
    });
    component.submitCategoryForm();

    const putReq = httpMock.expectOne(`${environment.apiUrl}/Categories/5`);
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body).toEqual({
      name: 'Decoration & Themes',
      description: 'Floral setup',
      isActive: false
    });
    putReq.flush(null);

    httpMock.expectOne(`${environment.apiUrl}/Categories`).flush([
      {
        id: 5,
        name: 'Decoration & Themes',
        description: 'Floral setup',
        isActive: false
      }
    ]);

    expect(component.modalOpen()).toBe(false);
    expect(component.categories()[0].isActive).toBe(false);
  });

  it('deletes a category via DELETE /api/Categories/{id}', () => {
    const existing = {
      id: 7,
      name: 'Entertainment',
      description: 'Live bands',
      isActive: true
    };
    httpMock.expectOne(`${environment.apiUrl}/Categories`).flush([existing]);

    component.openDeleteModal(existing);
    component.confirmDeleteCategory();

    const delReq = httpMock.expectOne(`${environment.apiUrl}/Categories/7`);
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush(null);

    httpMock.expectOne(`${environment.apiUrl}/Categories`).flush([]);

    expect(component.deletingCategory()).toBeNull();
    expect(component.categories().length).toBe(0);
  });
});
