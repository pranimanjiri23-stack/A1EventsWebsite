import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';

import { VendorProfileComponent } from './vendor-profile';
import { environment } from '../../../environments/environment';

describe('VendorProfileComponent', () => {
  let component: VendorProfileComponent;
  let fixture: ComponentFixture<VendorProfileComponent>;
  let httpMock: HttpTestingController;
  let paramMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  beforeEach(async () => {
    paramMap$ = new BehaviorSubject(convertToParamMap({ id: '3' }));

    await TestBed.configureTestingModule({
      imports: [VendorProfileComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: paramMap$.asObservable(),
            snapshot: { queryParamMap: convertToParamMap({ eventId: '2' }) }
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(VendorProfileComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads vendor profile by id and resolves category name', () => {
    const vendorReq = httpMock.expectOne(`${environment.apiUrl}/Vendor/3`);
    expect(vendorReq.request.method).toBe('GET');
    vendorReq.flush({
      id: 3,
      businessName: 'Stark Industries',
      contactPerson: 'Sidhartha Behera',
      phone: '7008196224',
      email: 'sidhartha.behera@r-pac.com',
      description: 'Event solutions and tech.',
      logoUrl: null,
      websiteUrl: null,
      instagramUrl: null,
      categoryId: 3,
      isPublished: false
    });

    const catReq = httpMock.expectOne(`${environment.apiUrl}/Categories/active`);
    catReq.flush([{ id: 3, name: 'Fashion & Accessories', isActive: true }]);

    expect(component.isLoading()).toBe(false);
    expect(component.vendor()?.businessName).toBe('Stark Industries');
    expect(component.categoryName()).toBe('Fashion & Accessories');
    expect(component.backEventId()).toBe(2);
  });

  it('shows not-found message on 404', () => {
    httpMock.expectOne(`${environment.apiUrl}/Categories/active`).flush([]);
    httpMock.expectOne(`${environment.apiUrl}/Vendor/3`).flush(null, {
      status: 404,
      statusText: 'Not Found'
    });

    expect(component.isLoading()).toBe(false);
    expect(component.vendor()).toBeNull();
    expect(component.errorMessage()).toContain('Vendor profile not found');
  });

  it('switches profile tabs', () => {
    httpMock.expectOne(`${environment.apiUrl}/Vendor/3`).flush({
      id: 3,
      businessName: 'Stark Industries',
      description: 'Event tech',
      logoUrl: null,
      websiteUrl: null,
      instagramUrl: null,
      categoryId: 3
    });
    httpMock.expectOne(`${environment.apiUrl}/Categories/active`).flush([]);

    expect(component.activeTab()).toBe('about');
    component.selectTab('services');
    expect(component.activeTab()).toBe('services');
    component.selectTab('gallery');
    expect(component.activeTab()).toBe('gallery');
    component.selectTab('reviews');
    expect(component.activeTab()).toBe('reviews');
  });
});
