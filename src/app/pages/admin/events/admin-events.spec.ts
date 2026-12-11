import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { AdminEventsComponent } from './admin-events';
import { environment } from '../../../../environments/environment';

describe('AdminEventsComponent', () => {
  let component: AdminEventsComponent;
  let fixture: ComponentFixture<AdminEventsComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdminEventsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(AdminEventsComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads events from GET /api/Events on init', () => {
    const req = httpMock.expectOne(`${environment.apiUrl}/Events`);
    expect(req.request.method).toBe('GET');

    req.flush([
      {
        id: 1,
        name: 'Winter Expo',
        description: 'Annual winter event.',
        eventDate: '2026-12-20T00:00:00',
        startTime: '10:00:00',
        endTime: '18:00:00',
        location: 'Mumbai',
        imageUrl: null,
        status: 'Published'
      }
    ]);

    expect(component.events().length).toBe(1);
    expect(component.isLoading()).toBe(false);
  });

  it('posts new event payload to POST /api/Events and reloads list', () => {
    const initialReq = httpMock.expectOne(`${environment.apiUrl}/Events`);
    initialReq.flush([]);

    component.openAddModal();
    component.eventForm.setValue({
      name: 'Spring Craft Fair',
      description: 'Community craft and food showcase.',
      eventDate: '2026-12-09',
      startTime: '16:00',
      endTime: '22:00',
      location: 'Pune',
      imageUrl: ''
    });

    component.submitEventForm();

    const postReq = httpMock.expectOne(`${environment.apiUrl}/Events`);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({
      name: 'Spring Craft Fair',
      description: 'Community craft and food showcase.',
      eventDate: '2026-12-09T00:00:00.000Z',
      startTime: '16:00:00',
      endTime: '22:00:00',
      location: 'Pune',
      imageUrl: null
    });

    postReq.flush({ id: 2 });

    const refreshReq = httpMock.expectOne(`${environment.apiUrl}/Events`);
    expect(refreshReq.request.method).toBe('GET');
    refreshReq.flush([]);

    expect(component.modalOpen()).toBe(false);
  });

  it('shows validation summary when submitting invalid form', () => {
    const initialReq = httpMock.expectOne(`${environment.apiUrl}/Events`);
    initialReq.flush([]);

    component.openAddModal();
    component.submitEventForm();

    expect(component.submitError()).toContain('Please check:');
    httpMock.expectNone(`${environment.apiUrl}/Events`);
  });

  it('approves via PUT /api/Events/{id}/publish and rejects via PUT /api/Events/{id}/cancel', () => {
    const initialReq = httpMock.expectOne(`${environment.apiUrl}/Events`);
    initialReq.flush([
      {
        id: 5,
        name: 'Food Fest',
        description: 'Street food showcase.',
        eventDate: '2026-12-20T00:00:00',
        startTime: '12:00:00',
        endTime: '20:00:00',
        location: 'Delhi',
        imageUrl: null,
        status: 'Draft'
      }
    ]);

    component.approveEvent(component.events()[0]);
    const publishReq = httpMock.expectOne(`${environment.apiUrl}/Events/5/publish`);
    expect(publishReq.request.method).toBe('PUT');
    publishReq.flush({});

    const refreshAfterPublish = httpMock.expectOne(`${environment.apiUrl}/Events`);
    refreshAfterPublish.flush([
      {
        id: 5,
        name: 'Food Fest',
        description: 'Street food showcase.',
        eventDate: '2026-12-20T00:00:00',
        startTime: '12:00:00',
        endTime: '20:00:00',
        location: 'Delhi',
        imageUrl: null,
        status: 'Published'
      }
    ]);
    expect(component.events()[0].status).toBe('Published');

    component.rejectEvent(component.events()[0]);
    const cancelReq = httpMock.expectOne(`${environment.apiUrl}/Events/5/cancel`);
    expect(cancelReq.request.method).toBe('PUT');
    cancelReq.flush({});

    const refreshAfterCancel = httpMock.expectOne(`${environment.apiUrl}/Events`);
    refreshAfterCancel.flush([
      {
        id: 5,
        name: 'Food Fest',
        description: 'Street food showcase.',
        eventDate: '2026-12-20T00:00:00',
        startTime: '12:00:00',
        endTime: '20:00:00',
        location: 'Delhi',
        imageUrl: null,
        status: 'Cancelled'
      }
    ]);
    expect(component.events()[0].status).toBe('Cancelled');
  });

  it('updates an existing event via PUT /api/Events/{id}', () => {
    const initialReq = httpMock.expectOne(`${environment.apiUrl}/Events`);
    initialReq.flush([
      {
        id: 7,
        name: 'Winter Expo',
        description: 'Annual winter event showcase.',
        eventDate: '2026-12-20T00:00:00',
        startTime: '10:00:00',
        endTime: '18:00:00',
        location: 'Mumbai',
        imageUrl: null,
        status: 'Published'
      }
    ]);

    component.openEditModal(component.events()[0]);
    expect(component.editingEventId()).toBe(7);

    component.eventForm.patchValue({ name: 'Winter Expo Updated', location: 'Pune' });
    component.submitEventForm();

    const putReq = httpMock.expectOne(`${environment.apiUrl}/Events/7`);
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body).toEqual({
      name: 'Winter Expo Updated',
      description: 'Annual winter event showcase.',
      eventDate: '2026-12-20T00:00:00.000Z',
      startTime: '10:00:00',
      endTime: '18:00:00',
      location: 'Pune',
      imageUrl: null
    });
    putReq.flush({});

    const refreshReq = httpMock.expectOne(`${environment.apiUrl}/Events`);
    expect(refreshReq.request.method).toBe('GET');
    refreshReq.flush([]);

    expect(component.modalOpen()).toBe(false);
    expect(component.editingEventId()).toBeNull();
  });

  it('deletes an event via DELETE /api/Events/{id}', () => {
    const initialReq = httpMock.expectOne(`${environment.apiUrl}/Events`);
    initialReq.flush([
      {
        id: 9,
        name: 'Expo To Delete',
        description: 'Event scheduled for removal.',
        eventDate: '2026-12-25T00:00:00',
        startTime: '11:00:00',
        endTime: '19:00:00',
        location: 'Delhi',
        imageUrl: null,
        status: 'Draft'
      }
    ]);

    component.openDeleteModal(component.events()[0]);
    component.confirmDeleteEvent();

    const deleteReq = httpMock.expectOne(`${environment.apiUrl}/Events/9`);
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush(null);

    expect(component.events().length).toBe(0);
    expect(component.deletingEvent()).toBeNull();
  });

  it('uploads selected image to POST /api/Events/upload-image before creating event', () => {
    httpMock.expectOne(`${environment.apiUrl}/Events`).flush([]);

    const mockFile = new File(['image-bytes'], 'banner.png', { type: 'image/png' });
    component.openAddModal();
    component.selectedFile.set(mockFile);
    component.eventForm.setValue({
      name: 'Uploaded Image Expo',
      description: 'Event with an uploaded banner image.',
      eventDate: '2026-12-28',
      startTime: '15:00',
      endTime: '21:00',
      location: 'Mumbai',
      imageUrl: ''
    });

    component.submitEventForm();

    const uploadReq = httpMock.expectOne(`${environment.apiUrl}/Events/upload-image`);
    expect(uploadReq.request.method).toBe('POST');
    expect(uploadReq.request.body instanceof FormData).toBe(true);
    uploadReq.flush({
      fileName: 'abc123.png',
      imageUrl: 'https://localhost:7193/uploads/events/abc123.png'
    });

    const createReq = httpMock.expectOne(`${environment.apiUrl}/Events`);
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body.imageUrl).toBe(
      'https://localhost:7193/uploads/events/abc123.png'
    );
    createReq.flush({ id: 12 });

    httpMock.expectOne(`${environment.apiUrl}/Events`).flush([]);
    expect(component.modalOpen()).toBe(false);
  });

  it('blocks uploading an image larger than 135 KB', () => {
    httpMock.expectOne(`${environment.apiUrl}/Events`).flush([]);

    const oversized = new File([new Uint8Array(150 * 1024)], 'huge.png', {
      type: 'image/png'
    });
    component.openAddModal();
    component.selectedFile.set(oversized);
    component.eventForm.setValue({
      name: 'Oversized Expo',
      description: 'Should reject oversized image before uploading.',
      eventDate: '2026-12-28',
      startTime: '15:00',
      endTime: '21:00',
      location: 'Mumbai',
      imageUrl: ''
    });

    component.submitEventForm();

    expect(component.submitError()).toContain('135 KB');
    httpMock.expectNone(`${environment.apiUrl}/Events/upload-image`);
  });

  it('loads event vendor applications via eye modal and approves + publishes vendor', () => {
    const sampleEvent = {
      id: 4,
      name: 'NEW YEAR 2027',
      description: 'New year celebration.',
      eventDate: '2026-12-23T00:00:00',
      startTime: '12:43:00',
      endTime: '13:45:00',
      location: 'Mumbai',
      imageUrl: null,
      status: 'Published'
    };

    httpMock.expectOne(`${environment.apiUrl}/Events`).flush([sampleEvent]);

    component.openApplicationsModal(sampleEvent);

    httpMock
      .expectOne(`${environment.apiUrl}/VendorApplications/event/4`)
      .flush([{ id: 2, vendorId: 3, eventId: 4, status: 'Pending' }]);
    httpMock.expectOne(`${environment.apiUrl}/Vendor`).flush([
      {
        id: 3,
        businessName: 'Stark Industries',
        contactPerson: 'Sidhartha Behera',
        phone: '7008196224',
        email: 'sid@example.com',
        description: 'Tech',
        logoUrl: null,
        websiteUrl: null,
        instagramUrl: null,
        categoryId: 3,
        isPublished: false
      }
    ]);
    httpMock
      .expectOne(`${environment.apiUrl}/Categories/active`)
      .flush([{ id: 3, name: 'Fashion & Accessories', isActive: true }]);

    expect(component.eventApplications().length).toBe(1);
    expect(component.eventApplications()[0].status).toBe('Pending');
    expect(component.eventApplications()[0].isPublished).toBe(false);

    component.approveVendorApplication(component.eventApplications()[0]);

    const approveReq = httpMock.expectOne(
      `${environment.apiUrl}/VendorApplications/2/approve`
    );
    expect(approveReq.request.method).toBe('PUT');
    approveReq.flush({});

    const publishReq = httpMock.expectOne(`${environment.apiUrl}/Vendor/3/publish`);
    expect(publishReq.request.method).toBe('PUT');
    publishReq.flush(null);

    httpMock
      .expectOne(`${environment.apiUrl}/VendorApplications/event/4`)
      .flush([{ id: 2, vendorId: 3, eventId: 4, status: 'Approved' }]);
    httpMock.expectOne(`${environment.apiUrl}/Vendor`).flush([
      {
        id: 3,
        businessName: 'Stark Industries',
        categoryId: 3,
        isPublished: true
      }
    ]);
    httpMock.expectOne(`${environment.apiUrl}/Categories/active`).flush([]);

    expect(component.eventApplications()[0].status).toBe('Approved');
    expect(component.eventApplications()[0].isPublished).toBe(true);
  });
});
