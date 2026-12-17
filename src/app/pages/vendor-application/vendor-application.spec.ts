import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';

import { VendorApplicationComponent } from './vendor-application';
import { environment } from '../../../environments/environment';

describe('VendorApplicationComponent', () => {
  let component: VendorApplicationComponent;
  let fixture: ComponentFixture<VendorApplicationComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VendorApplicationComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: convertToParamMap({ eventId: '3' }) }
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(VendorApplicationComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();

    const catReq = httpMock.expectOne(`${environment.apiUrl}/Categories/active`);
    catReq.flush([{ id: 1, name: 'Food & Beverages', isActive: true }]);

    const eventsReq = httpMock.expectOne(`${environment.apiUrl}/Events/upcoming`);
    eventsReq.flush([
      {
        id: 3,
        name: 'A1 Community Festival',
        description: 'Community event.',
        eventDate: '2026-12-20T00:00:00',
        startTime: '16:00:00',
        endTime: '22:00:00',
        location: 'New York City',
        imageUrl: null,
        status: 'Published'
      }
    ]);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('preselects and disables eventId from query params and validates step 1', () => {
    expect(component.preselectedEventId()).toBe(3);
    expect(component.form.controls.eventId.value).toBe(3);
    expect(component.form.controls.eventId.disabled).toBe(true);

    component.goToNextStep();
    expect(component.currentStep()).toBe(1);
  });

  it('enforces 10-digit numeric-only phone numbers', () => {
    const fakeInput = { value: '98a76-5432109' } as HTMLInputElement;
    component.onPhoneInput({ target: fakeInput } as unknown as Event);

    expect(fakeInput.value).toBe('9876543210');
    expect(component.form.controls.phone.value).toBe('9876543210');
    expect(component.form.controls.phone.valid).toBe(true);

    component.form.controls.phone.setValue('12345');
    expect(component.form.controls.phone.valid).toBe(false);
  });

  it('calls POST /api/Vendor then POST /api/VendorApplications on submit', () => {
    component.form.patchValue({
      businessName: 'Sunrise Cafe',
      contactPerson: 'Asha Patel',
      phone: '9876543210',
      email: 'asha@sunrisecafe.com',
      description: 'Artisanal coffee and snacks.',
      categoryId: 1,
      logoUrl: '',
      websiteUrl: 'https://sunrisecafe.com',
      instagramUrl: ''
    });

    component.goToNextStep();
    expect(component.currentStep()).toBe(2);

    component.goToNextStep();
    expect(component.currentStep()).toBe(3);

    component.submitApplication();

    const vendorReq = httpMock.expectOne(`${environment.apiUrl}/Vendor`);
    expect(vendorReq.request.method).toBe('POST');
    expect(vendorReq.request.body).toEqual({
      businessName: 'Sunrise Cafe',
      contactPerson: 'Asha Patel',
      phone: '9876543210',
      email: 'asha@sunrisecafe.com',
      description: 'Artisanal coffee and snacks.',
      logoUrl: null,
      websiteUrl: 'https://sunrisecafe.com',
      instagramUrl: null,
      categoryId: 1
    });
    vendorReq.flush({ id: 42, businessName: 'Sunrise Cafe' });

    const appReq = httpMock.expectOne(`${environment.apiUrl}/VendorApplications`);
    expect(appReq.request.method).toBe('POST');
    expect(appReq.request.body).toEqual({
      vendorId: 42,
      eventId: 3
    });
    appReq.flush({ id: 101, vendorId: 42, eventId: 3, status: 'Pending' });

    expect(component.isSubmitting()).toBe(false);
    expect(component.applicationSuccess()?.vendorId).toBe(42);
  });
});
