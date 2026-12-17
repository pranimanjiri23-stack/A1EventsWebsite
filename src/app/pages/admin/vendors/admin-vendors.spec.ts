import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { AdminVendorsComponent } from './admin-vendors';
import { environment } from '../../../../environments/environment';

describe('AdminVendorsComponent', () => {
  let component: AdminVendorsComponent;
  let fixture: ComponentFixture<AdminVendorsComponent>;
  let httpMock: HttpTestingController;

  const sampleVendors = [
    {
      id: 1,
      businessName: 'Sunrise Cafe',
      contactPerson: 'Asha Patel',
      phone: '9876543210',
      email: 'asha@sunrisecafe.com',
      description: 'Coffee & snacks',
      logoUrl: null,
      websiteUrl: 'https://sunrisecafe.com',
      instagramUrl: null,
      categoryId: 2,
      isPublished: true
    }
  ];

  const sampleCategories = [{ id: 2, name: 'Catering', isActive: true }];
  const sampleEvents = [
    {
      id: 10,
      name: 'Winter Expo',
      description: 'Expo',
      eventDate: '2026-12-25T00:00:00',
      startTime: '10:00:00',
      endTime: '18:00:00',
      location: 'Mumbai',
      imageUrl: null,
      status: 'Published'
    }
  ];
  const sampleApplications = [
    {
      id: 101,
      vendorId: 1,
      eventId: 10,
      status: 'Approved',
      appliedAt: '2026-12-10T10:00:00Z'
    },
    {
      id: 102,
      vendorId: 1,
      eventId: 11,
      status: 'Pending',
      appliedAt: '2026-12-11T10:00:00Z'
    }
  ];

  function flushInitialLoad(apps = sampleApplications, vendors = sampleVendors): void {
    httpMock.expectOne(`${environment.apiUrl}/Vendor`).flush(vendors);
    httpMock.expectOne(`${environment.apiUrl}/Categories`).flush(sampleCategories);
    httpMock.expectOne(`${environment.apiUrl}/VendorApplications`).flush(apps);
    httpMock.expectOne(`${environment.apiUrl}/Events`).flush(sampleEvents);
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminVendorsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(AdminVendorsComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads vendors with resolved categories and application counts', () => {
    flushInitialLoad();

    expect(component.isLoading()).toBe(false);
    expect(component.filteredVendors().length).toBe(1);
    expect(component.filteredVendors()[0].categoryName).toBe('Catering');
    expect(component.filteredVendors()[0].totalApplications).toBe(2);
    expect(component.filteredVendors()[0].approvedApplications).toBe(1);
  });

  it('enforces 10-digit numeric phone and calls PUT /api/Vendor/{id} on edit save', () => {
    flushInitialLoad();

    const row = component.filteredVendors()[0];
    component.openEditModal(row);

    component.vendorForm.controls.phone.setValue('12345abc');
    expect(component.vendorForm.controls.phone.valid).toBe(false);

    component.vendorForm.patchValue({
      businessName: 'Sunrise Roasters',
      phone: '9988776655'
    });
    component.submitVendorForm();

    const putReq = httpMock.expectOne(`${environment.apiUrl}/Vendor/1`);
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body).toEqual({
      businessName: 'Sunrise Roasters',
      contactPerson: 'Asha Patel',
      phone: '9988776655',
      email: 'asha@sunrisecafe.com',
      categoryId: 2,
      description: 'Coffee & snacks',
      logoUrl: null,
      websiteUrl: 'https://sunrisecafe.com',
      instagramUrl: null
    });
    putReq.flush(null);

    flushInitialLoad(sampleApplications, [
      { ...sampleVendors[0], businessName: 'Sunrise Roasters', phone: '9988776655' }
    ]);

    expect(component.editingVendor()).toBeNull();
    expect(component.feedbackTone()).toBe('success');
  });

  it('calls PUT /api/Vendor/{id}/unpublish and rejects active/pending vendor applications', () => {
    flushInitialLoad();

    const row = component.filteredVendors()[0];
    component.unpublishVendor(row);

    const unpubReq = httpMock.expectOne(`${environment.apiUrl}/Vendor/1/unpublish`);
    expect(unpubReq.request.method).toBe('PUT');
    unpubReq.flush(null);

    const appsCheckReq = httpMock.expectOne(`${environment.apiUrl}/VendorApplications`);
    appsCheckReq.flush(sampleApplications);

    const reject1 = httpMock.expectOne(`${environment.apiUrl}/VendorApplications/101/reject`);
    expect(reject1.request.method).toBe('PUT');
    reject1.flush({ status: 'Rejected' });

    const reject2 = httpMock.expectOne(`${environment.apiUrl}/VendorApplications/102/reject`);
    expect(reject2.request.method).toBe('PUT');
    reject2.flush({ status: 'Rejected' });

    flushInitialLoad(
      sampleApplications.map((a) => ({ ...a, status: 'Rejected' })),
      [{ ...sampleVendors[0], isPublished: false }]
    );

    expect(component.filteredVendors()[0].published).toBe(false);
    expect(component.filteredVendors()[0].approvedApplications).toBe(0);
    expect(component.feedbackTone()).toBe('success');
  });
});
