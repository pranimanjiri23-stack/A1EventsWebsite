import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { EventDetailsComponent } from './event-details';
import { environment } from '../../../environments/environment';

describe('EventDetailsComponent', () => {
  let component: EventDetailsComponent;
  let fixture: ComponentFixture<EventDetailsComponent>;
  let httpMock: HttpTestingController;
  let paramMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  function flushVendorRequests(
    publishedVendors: unknown[] = [],
    categories: unknown[] = [],
    applications: unknown[] = []
  ): void {
    httpMock.expectOne(`${environment.apiUrl}/Vendor/published`).flush(publishedVendors);
    httpMock.expectOne(`${environment.apiUrl}/Categories/active`).flush(categories);
    httpMock.expectOne(`${environment.apiUrl}/VendorApplications/event/3`).flush(applications);
  }

  beforeEach(async () => {
    paramMap$ = new BehaviorSubject(convertToParamMap({ id: '3' }));

    await TestBed.configureTestingModule({
      imports: [EventDetailsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: paramMap$.asObservable() }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(EventDetailsComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('displays only published vendors whose event application is approved (status 2)', () => {
    const req = httpMock.expectOne(`${environment.apiUrl}/Events/3`);
    expect(req.request.method).toBe('GET');

    req.flush({
      id: 3,
      name: 'A1 Community Festival',
      description: 'A community festival with food, vendors, shopping and entertainment.',
      eventDate: '2026-12-20T00:00:00',
      startTime: '16:00:00',
      endTime: '22:00:00',
      location: 'New York City',
      imageUrl: null,
      status: 'Published'
    });

    flushVendorRequests(
      [
        {
          id: 1,
          businessName: 'Sunrise Cafe',
          description: 'Coffee',
          logoUrl: null,
          websiteUrl: null,
          instagramUrl: null,
          categoryId: 1
        },
        {
          id: 3,
          businessName: 'Stark Industries',
          description: 'Tech & exhibits',
          logoUrl: null,
          websiteUrl: null,
          instagramUrl: null,
          categoryId: 3
        }
      ],
      [{ id: 3, name: 'Fashion & Accessories', isActive: true }],
      [
        { id: 10, vendorId: 1, eventId: 3, status: 'Pending' },
        { id: 11, vendorId: 3, eventId: 3, status: 'Approved' },
        { id: 12, vendorId: 99, eventId: 3, status: 2 }
      ]
    );

    expect(component.isLoading()).toBe(false);
    expect(component.participatingVendors().length).toBe(1);
    expect(component.participatingVendors()[0].businessName).toBe('Stark Industries');
    expect(component.participatingVendors()[0].categoryName).toBe('Fashion & Accessories');
    expect(component.participatingVendors()[0].applicationStatus).toBe('Approved');
  });

  it('shows not-found error on 404', () => {
    const req = httpMock.expectOne(`${environment.apiUrl}/Events/3`);
    req.flush(null, { status: 404, statusText: 'Not Found' });
    flushVendorRequests();

    expect(component.isLoading()).toBe(false);
    expect(component.event()).toBeNull();
    expect(component.errorMessage()).toContain('Event not found');
  });

  it('switches tabs between About, Details, Vendors, and Gallery', () => {
    const req = httpMock.expectOne(`${environment.apiUrl}/Events/3`);
    req.flush({
      id: 3,
      name: 'A1 Community Festival',
      description: 'Community showcase.',
      eventDate: '2026-12-20T00:00:00',
      startTime: '16:00:00',
      endTime: '22:00:00',
      location: 'New York City',
      imageUrl: null,
      status: 'Published'
    });
    flushVendorRequests();

    expect(component.activeTab()).toBe('about');
    component.selectTab('details');
    expect(component.activeTab()).toBe('details');
    component.selectTab('vendors');
    expect(component.activeTab()).toBe('vendors');
    component.selectTab('gallery');
    expect(component.activeTab()).toBe('gallery');
  });
});
