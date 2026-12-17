import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { AuthService, SESSION_TIMEOUT_MS } from './auth.service';
import { environment } from '../../../../environments/environment';

function createJwtWithExp(expSeconds: number): string {
  const encode = (obj: unknown): string =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ exp: expSeconds })}.sig`;
}

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.useRealTimers();

    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.useRealTimers();
    httpMock.verify();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('posts credentials to /api/Auth/login and persists session in sessionStorage only', () => {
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
    expect(localStorage.getItem('a1_auth_token')).toBeNull();
    expect(localStorage.getItem('a1_auth_user')).toBeNull();
    expect(sessionStorage.getItem('a1_auth_session')).not.toBeNull();
  });

  it('automatically logs out when more than 1 hour passes', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-17T10:00:00Z'));

    service.login({ username: 'admin', password: 'secret' }).subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/Auth/login`);
    req.flush({ token: 'jwt-123', username: 'admin', role: 'Admin' });

    expect(service.isAuthenticated()).toBe(true);

    // Advance clock past the 1-hour timeout
    vi.advanceTimersByTime(SESSION_TIMEOUT_MS + 1000);

    expect(service.ensureValidSession()).toBe(false);
    expect(service.isAuthenticated()).toBe(false);
    expect(service.getToken()).toBeNull();
    expect(service.currentUser()).toBeNull();
    expect(service.sessionExpired()).toBe(true);
    expect(sessionStorage.getItem('a1_auth_session')).toBeNull();
  });

  it('rejects expired JWT tokens and wipes tampered/legacy storage', () => {
    const expiredJwt = createJwtWithExp(Math.floor(Date.now() / 1000) - 60);

    service.login({ username: 'admin', password: 'secret' }).subscribe();
    httpMock.expectOne(`${environment.apiUrl}/Auth/login`).flush({
      token: expiredJwt,
      username: 'admin'
    });

    expect(service.isAuthenticated()).toBe(false);
    expect(service.getToken()).toBeNull();

    // Also refuses login payload without a token
    service.login({ username: 'admin', password: 'secret' }).subscribe();
    httpMock.expectOne(`${environment.apiUrl}/Auth/login`).flush({
      username: 'admin'
    });
    expect(service.isAuthenticated()).toBe(false);
  });

  it('clears legacy localStorage keys on initialization and logout', () => {
    localStorage.setItem('a1_auth_token', 'stale-token');
    localStorage.setItem('a1_auth_user', JSON.stringify({ username: 'admin' }));

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    const freshService = TestBed.inject(AuthService);
    const freshMock = TestBed.inject(HttpTestingController);

    expect(freshService.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('a1_auth_token')).toBeNull();
    expect(localStorage.getItem('a1_auth_user')).toBeNull();

    freshService.login({ username: 'admin', password: 'secret' }).subscribe();
    freshMock.expectOne(`${environment.apiUrl}/Auth/login`).flush({
      token: 'jwt-456',
      username: 'admin'
    });
    freshService.logout();

    expect(freshService.isAuthenticated()).toBe(false);
    expect(freshService.getToken()).toBeNull();
    expect(freshService.currentUser()).toBeNull();
    expect(sessionStorage.getItem('a1_auth_session')).toBeNull();
    freshMock.verify();
  });
});
