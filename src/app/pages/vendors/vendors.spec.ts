import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { VendorsPageComponent } from './vendors';
import { environment } from '../../../environments/environment';

describe('VendorsPageComponent', () => {
  let component: VendorsPageComponent;
  let fixture: ComponentFixture<VendorsPageComponent>;
  let httpMock: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VendorsPageComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(VendorsPageComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads published vendors from GET /api/Vendor/published and resolves categories', () => {
    httpMock.expectOne(`${environment.apiUrl}/Vendor/published`).flush([
      {
        id: 1,
        businessName: 'Sunrise Cafe',
        description: 'Coffee and snacks.',
        logoUrl: null,
        websiteUrl: null,
        instagramUrl: null,
        categoryId: 1
      }
    ]);
    httpMock.expectOne(`${environment.apiUrl}/Categories/active`).flush([
      { id: 1, name: 'Food & Beverages', isActive: true }
    ]);

    expect(component.isLoading()).toBe(false);
    expect(component.vendors().length).toBe(1);
    expect(component.vendors()[0].categoryName).toBe('Food & Beverages');
  });
});
