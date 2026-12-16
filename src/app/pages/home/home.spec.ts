import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { HomeComponent } from './home';
import { environment } from '../../../environments/environment';

describe('HomeComponent', () => {
  let component: HomeComponent;
  let fixture: ComponentFixture<HomeComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(HomeComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('displays all approved and published upcoming events sorted by date', () => {
    fixture.detectChanges();

    const req = httpMock.expectOne(`${environment.apiUrl}/Events/upcoming`);
    req.flush([
      {
        id: 1,
        name: 'Past Published Event',
        description: 'Should not appear because date is in the past.',
        eventDate: '2020-01-10T00:00:00',
        startTime: '10:00:00',
        endTime: '18:00:00',
        location: 'Mumbai',
        imageUrl: null,
        status: 'Published'
      },
      {
        id: 2,
        name: 'Upcoming Pending Event',
        description: 'Should not appear until approved.',
        eventDate: '2099-04-10T00:00:00',
        startTime: '10:00:00',
        endTime: '18:00:00',
        location: 'Pune',
        imageUrl: null,
        status: 'Pending'
      },
      {
        id: 3,
        name: 'Upcoming Event D',
        description: 'Fourth future event.',
        eventDate: '2099-05-01T00:00:00',
        startTime: '16:00:00',
        endTime: '22:00:00',
        location: 'Delhi',
        imageUrl: null,
        status: 'Approved'
      },
      {
        id: 4,
        name: 'Upcoming Event A',
        description: 'First future event.',
        eventDate: '2099-02-01T00:00:00',
        startTime: '09:00:00',
        endTime: '17:00:00',
        location: 'Mumbai',
        imageUrl: null,
        status: 'Published'
      },
      {
        id: 5,
        name: 'Upcoming Event B',
        description: 'Second future event.',
        eventDate: '2099-03-01T00:00:00',
        startTime: '11:00:00',
        endTime: '19:00:00',
        location: 'Pune',
        imageUrl: null,
        status: 'Approved'
      },
      {
        id: 6,
        name: 'Upcoming Event C',
        description: 'Third future event.',
        eventDate: '2099-04-01T00:00:00',
        startTime: '14:00:00',
        endTime: '21:00:00',
        location: 'Navi Mumbai',
        imageUrl: null,
        status: 'Published'
      }
    ]);

    expect(component.events().map((e) => e.name)).toEqual([
      'Upcoming Event A',
      'Upcoming Event B',
      'Upcoming Event C',
      'Upcoming Event D'
    ]);
  });

  it('excludes cancelled and draft events from upcoming list', () => {
    fixture.detectChanges();

    const req = httpMock.expectOne(`${environment.apiUrl}/Events/upcoming`);
    req.flush([
      {
        id: 10,
        name: 'Draft Expo',
        description: 'Not yet published.',
        eventDate: '2099-06-15T00:00:00',
        startTime: '10:00:00',
        endTime: '18:00:00',
        location: 'Mumbai',
        imageUrl: null,
        status: 'Draft'
      },
      {
        id: 11,
        name: 'Cancelled Expo',
        description: 'Cancelled event.',
        eventDate: '2099-06-16T00:00:00',
        startTime: '10:00:00',
        endTime: '18:00:00',
        location: 'Pune',
        imageUrl: null,
        status: 'Cancelled'
      }
    ]);

    expect(component.events().length).toBe(0);
  });
});
