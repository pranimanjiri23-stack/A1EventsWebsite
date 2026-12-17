import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';

import { LoginComponent } from './login';
import { environment } from '../../../environments/environment';

describe('LoginComponent', () => {
  let component: LoginComponent;
  let fixture: ComponentFixture<LoginComponent>;
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(async () => {
    localStorage.clear();
    sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LoginComponent);
    component = fixture.componentInstance;
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    await fixture.whenStable();
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('does not call API when form is empty', () => {
    component.onSubmit();

    expect(component.hasFieldError('username')).toBe(true);
    expect(component.hasFieldError('password')).toBe(true);
    httpMock.expectNone(`${environment.apiUrl}/Auth/login`);
  });

  it('submits credentials and navigates to /admin on success', () => {
    const navigateSpy = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    component.loginForm.setValue({
      username: '  vendor1  ',
      password: 'Password123!'
    });

    component.onSubmit();

    const req = httpMock.expectOne(`${environment.apiUrl}/Auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({
      username: 'vendor1',
      password: 'Password123!'
    });

    req.flush({ token: 'abc.def.ghi', username: 'vendor1' });

    expect(component.isSubmitting()).toBe(false);
    expect(navigateSpy).toHaveBeenCalledWith('/admin');
  });

  it('displays server error message on 401 Unauthorized', () => {
    component.loginForm.setValue({
      username: 'vendor1',
      password: 'wrong'
    });

    component.onSubmit();

    const req = httpMock.expectOne(`${environment.apiUrl}/Auth/login`);
    req.flush(
      { message: 'Invalid username or password.' },
      { status: 401, statusText: 'Unauthorized' }
    );

    expect(component.isSubmitting()).toBe(false);
    expect(component.errorMessage()).toBe('Invalid username or password.');
  });
});
