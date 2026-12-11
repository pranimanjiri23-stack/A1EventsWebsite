import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { AuthService } from './auth.service';
import { environment } from '../../../../environments/environment';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    localStorage.clear();
  });

  it('posts credentials to /api/Auth/login and persists token', () => {
    service.login({ username: 'admin', password: 'secret' }).subscribe((res) => {
      expect(res.token).toBe('jwt-123');
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/Auth/login`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ username: 'admin', password: 'secret' });

    req.flush({ token: 'jwt-123', username: 'admin', role: 'Admin' });

    expect(service.isAuthenticated()).toBe(true);
    expect(service.getToken()).toBe('jwt-123');
    expect(service.currentUser()).toEqual({ username: 'admin', role: 'Admin' });
  });

  it('clears session state on logout', () => {
    service.login({ username: 'admin', password: 'secret' }).subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/Auth/login`);
    req.flush({ token: 'jwt-123', username: 'admin' });

    service.logout();

    expect(service.isAuthenticated()).toBe(false);
    expect(service.getToken()).toBeNull();
    expect(service.currentUser()).toBeNull();
  });
});
