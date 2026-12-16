import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { AdminDashboardComponent } from './admin-dashboard';
import { AdminSearchService } from '../services/admin-search.service';
import { environment } from '../../../../environments/environment';

describe('AdminDashboardComponent', () => {
  let component: AdminDashboardComponent;
  let fixture: ComponentFixture<AdminDashboardComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminDashboardComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AdminDashboardComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads events, vendors, applications, and categories from backend APIs', () => {
    httpMock.expectOne(`${environment.apiUrl}/Events`).flush([
      {
        id: 4,
        name: 'NEW YEAR 2027',
        description: 'Celebration event.',
        eventDate: '2099-12-23T00:00:00',
        startTime: '12:00:00',
        endTime: '18:00:00',
        location: 'Mumbai',
        imageUrl: null,
        status: 'Published'
      },
      {
        id: 2,
        name: 'Past Expo',
        description: 'Completed event.',
        eventDate: '2020-01-10T00:00:00',
        startTime: '10:00:00',
        endTime: '17:00:00',
        location: 'Pune',
        imageUrl: null,
        status: 'Published'
      }
    ]);
    httpMock.expectOne(`${environment.apiUrl}/Events/upcoming`).flush([
      {
        id: 4,
        name: 'NEW YEAR 2027',
        description: 'Celebration event.',
        eventDate: '2099-12-23T00:00:00',
        startTime: '12:00:00',
        endTime: '18:00:00',
        location: 'Mumbai',
        imageUrl: null,
        status: 'Published'
      }
    ]);
    httpMock.expectOne(`${environment.apiUrl}/Vendor`).flush([
      {
        id: 1,
        businessName: 'Sunrise Cafe',
        categoryId: 1,
        description: 'Coffee',
        logoUrl: null,
        websiteUrl: null,
        instagramUrl: null,
        isPublished: true
      },
      {
        id: 3,
        businessName: 'Stark Industries',
        categoryId: 3,
        description: 'Tech',
        logoUrl: null,
        websiteUrl: null,
        instagramUrl: null,
        isPublished: false
      }
    ]);
    httpMock.expectOne(`${environment.apiUrl}/VendorApplications`).flush([
      {
        id: 10,
        vendorId: 3,
        eventId: 4,
        status: 'Pending',
        appliedAt: '2026-12-09T12:45:19Z'
      }
    ]);
    httpMock.expectOne(`${environment.apiUrl}/Categories/active`).flush([
      { id: 1, name: 'Food & Beverages', isActive: true },
      { id: 3, name: 'Fashion & Accessories', isActive: true }
    ]);

    expect(component.isLoading()).toBe(false);
    expect(component.kpiCards().find((c) => c.id === 'events')?.value).toBe(2);
    expect(component.kpiCards().find((c) => c.id === 'vendors')?.value).toBe(2);
    expect(component.kpiCards().find((c) => c.id === 'pending')?.value).toBe(1);
    expect(component.kpiCards().find((c) => c.id === 'published')?.value).toBe(1);
    expect(component.totalVendors()).toBe(2);
    expect(component.donutSegments().length).toBe(2);
    expect(component.recentApplications().length).toBe(1);
    expect(component.recentApplications()[0].businessName).toBe('Stark Industries');
    expect(component.topUpcomingEvents().map((e) => e.name)).toEqual(['NEW YEAR 2027']);

    const searchService = TestBed.inject(AdminSearchService);
    searchService.setQuery('nonexistent');
    expect(component.recentApplications().length).toBe(0);
    expect(component.topUpcomingEvents().length).toBe(0);
    searchService.clear();
  });
});
