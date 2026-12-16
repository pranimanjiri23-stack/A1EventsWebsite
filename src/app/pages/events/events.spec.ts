import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { EventsPageComponent } from './events';
import { environment } from '../../../environments/environment';

describe('EventsPageComponent', () => {
  let component: EventsPageComponent;
  let fixture: ComponentFixture<EventsPageComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventsPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(EventsPageComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('splits public events into upcoming and expired sections', () => {
    const upcomingReq = httpMock.expectOne(`${environment.apiUrl}/Events/upcoming`);
    upcomingReq.flush([
      {
        id: 1,
        name: 'Future Expo',
        description: 'Open for applications.',
        eventDate: '2099-05-10T00:00:00',
        startTime: '10:00:00',
        endTime: '18:00:00',
        location: 'Mumbai',
        imageUrl: null,
        status: 'Published'
      }
    ]);

    const req = httpMock.expectOne(`${environment.apiUrl}/Events`);
    req.flush([
      {
        id: 1,
        name: 'Future Expo',
        description: 'Open for applications.',
        eventDate: '2099-05-10T00:00:00',
        startTime: '10:00:00',
        endTime: '18:00:00',
        location: 'Mumbai',
        imageUrl: null,
        status: 'Published'
      },
      {
        id: 2,
        name: 'Past Gala',
        description: 'Already completed.',
        eventDate: '2020-02-15T00:00:00',
        startTime: '16:00:00',
        endTime: '22:00:00',
        location: 'Pune',
        imageUrl: null,
        status: 'Published'
      },
      {
        id: 3,
        name: 'Draft Event',
        description: 'Should stay hidden.',
        eventDate: '2099-06-15T00:00:00',
        startTime: '12:00:00',
        endTime: '18:00:00',
        location: 'Delhi',
        imageUrl: null,
        status: 'Draft'
      }
    ]);

    expect(component.upcomingEvents().map((e) => e.name)).toEqual(['Future Expo']);
    expect(component.expiredEvents().map((e) => e.name)).toEqual(['Past Gala']);
  });
});
