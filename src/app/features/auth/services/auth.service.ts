import { Injectable, OnDestroy, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { AuthUser, LoginRequest, LoginResponse } from '../models/auth.model';

const SESSION_STORAGE_KEY = 'a1_auth_session';
const LEGACY_LOCAL_KEYS = ['a1_auth_token', 'a1_auth_user'];

/** Maximum idle / session duration enforced on the frontend (1 hour). */
export const SESSION_TIMEOUT_MS = 60 * 60 * 1000;

interface StoredAuthSession {
  v: 1;
  token: string;
  user: AuthUser;
  loginAt: number;
  lastActivityAt: number;
  expiresAt: number;
}

export type LogoutReason = 'manual' | 'expired';

@Injectable({
  providedIn: 'root'
})
export class AuthService implements OnDestroy {
  private http = inject(HttpClient);
  private router = inject(Router);
  private apiUrl = `${environment.apiUrl}/Auth`;

  private tokenSignal = signal<string | null>(null);
  private userSignal = signal<AuthUser | null>(null);
  private expiresAtSignal = signal<number | null>(null);
  private sessionExpiredSignal = signal<boolean>(false);

  private expiryTimerId: ReturnType<typeof setTimeout> | null = null;
  private listenersAttached = false;

  readonly currentUser = this.userSignal.asReadonly();
  readonly sessionExpired = this.sessionExpiredSignal.asReadonly();
  readonly isAuthenticated = computed(() => {
    const token = this.tokenSignal();
    const user = this.userSignal();
    const expiresAt = this.expiresAtSignal();
    if (!token || !user || expiresAt === null) {
      return false;
    }
    return Date.now() < expiresAt && !this.isJwtExpired(token);
  });

  private readonly onWindowActivityOrFocus = (): void => {
    this.ensureValidSession();
  };

  constructor() {
    this.clearLegacyLocalStorage();
    this.restoreValidSession();
    this.attachBrowserListeners();
  }

  ngOnDestroy(): void {
    this.clearExpiryTimer();
    this.detachBrowserListeners();
  }

  login(credentials: LoginRequest): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.apiUrl}/login`, credentials)
      .pipe(
        tap((response) => {
          this.persistSession(credentials.username, response);
        })
      );
  }

  logout(reason: LogoutReason = 'manual'): void {
    this.clearExpiryTimer();
    this.tokenSignal.set(null);
    this.userSignal.set(null);
    this.expiresAtSignal.set(null);
    this.sessionExpiredSignal.set(reason === 'expired');
    this.clearSessionStorage();
    this.clearLegacyLocalStorage();
  }

  getToken(): string | null {
    if (!this.ensureValidSession()) {
      return null;
    }
    return this.tokenSignal();
  }

  /**
   * Validates the active session against the 1-hour timeout and JWT `exp` claim.
   * Logs out immediately (and redirects away from `/admin` if needed) when expired.
   */
  ensureValidSession(): boolean {
    const token = this.tokenSignal();
    const user = this.userSignal();
    const expiresAt = this.expiresAtSignal();

    if (!token || !user || expiresAt === null) {
      if (this.hasAnyStoredSession()) {
        this.clearSessionStorage();
      }
      return false;
    }

    if (Date.now() >= expiresAt || this.isJwtExpired(token)) {
      this.handleExpiredSession();
      return false;
    }

    return true;
  }

  /**
   * Slides the 1-hour inactivity window forward during active authenticated work,
   * bounded by any JWT `exp` claim.
   */
  touchSession(): void {
    if (!this.ensureValidSession()) {
      return;
    }

    const token = this.tokenSignal();
    const user = this.userSignal();
    if (!token || !user) {
      return;
    }

    const existing = this.readSessionFromStorage();
    const now = Date.now();
    const jwtExpMs = this.extractJwtExpMs(token);
    const nextExpiresAt =
      jwtExpMs !== null ? Math.min(now + SESSION_TIMEOUT_MS, jwtExpMs) : now + SESSION_TIMEOUT_MS;

    const updated: StoredAuthSession = {
      v: 1,
      token,
      user,
      loginAt: existing?.loginAt ?? now,
      lastActivityAt: now,
      expiresAt: nextExpiresAt
    };

    this.expiresAtSignal.set(nextExpiresAt);
    this.writeSessionToStorage(updated);
    this.scheduleExpiryTimer(nextExpiresAt);
  }

  clearExpiredFlag(): void {
    this.sessionExpiredSignal.set(false);
  }

  private persistSession(fallbackUsername: string, response: LoginResponse): void {
    this.clearLegacyLocalStorage();
    const token = this.extractToken(response);

    if (!token || this.isJwtExpired(token)) {
      this.logout('manual');
      return;
    }

    const now = Date.now();
    const jwtExpMs = this.extractJwtExpMs(token);
    const expiresAt =
      jwtExpMs !== null ? Math.min(now + SESSION_TIMEOUT_MS, jwtExpMs) : now + SESSION_TIMEOUT_MS;

    const user: AuthUser = {
      username: response.username?.trim() || fallbackUsername,
      ...(response.role ? { role: response.role } : {})
    };

    const session: StoredAuthSession = {
      v: 1,
      token,
      user,
      loginAt: now,
      lastActivityAt: now,
      expiresAt
    };

    this.sessionExpiredSignal.set(false);
    this.tokenSignal.set(token);
    this.userSignal.set(user);
    this.expiresAtSignal.set(expiresAt);
    this.writeSessionToStorage(session);
    this.scheduleExpiryTimer(expiresAt);
  }

  private restoreValidSession(): void {
    const stored = this.readSessionFromStorage();
    if (!stored) {
      this.clearSessionStorage();
      return;
    }

    if (Date.now() >= stored.expiresAt || this.isJwtExpired(stored.token)) {
      this.clearSessionStorage();
      return;
    }

    this.tokenSignal.set(stored.token);
    this.userSignal.set(stored.user);
    this.expiresAtSignal.set(stored.expiresAt);
    this.scheduleExpiryTimer(stored.expiresAt);
  }

  private handleExpiredSession(): void {
    const currentUrl = this.router.url || '';
    this.logout('expired');
    if (currentUrl.startsWith('/admin')) {
      void this.router.navigate(['/login'], {
        queryParams: { reason: 'expired', returnUrl: currentUrl }
      });
    }
  }

  private scheduleExpiryTimer(expiresAt: number): void {
    this.clearExpiryTimer();
    const delayMs = Math.max(0, expiresAt - Date.now());
    this.expiryTimerId = setTimeout(() => {
      this.ensureValidSession();
    }, delayMs);
  }

  private clearExpiryTimer(): void {
    if (this.expiryTimerId !== null) {
      clearTimeout(this.expiryTimerId);
      this.expiryTimerId = null;
    }
  }

  private attachBrowserListeners(): void {
    if (this.listenersAttached || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    window.addEventListener('focus', this.onWindowActivityOrFocus);
    document.addEventListener('visibilitychange', this.onWindowActivityOrFocus);
    this.listenersAttached = true;
  }

  private detachBrowserListeners(): void {
    if (!this.listenersAttached || typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }
    window.removeEventListener('focus', this.onWindowActivityOrFocus);
    document.removeEventListener('visibilitychange', this.onWindowActivityOrFocus);
    this.listenersAttached = false;
  }

  private extractToken(response: LoginResponse): string | null {
    const raw = response as Record<string, unknown>;
    const candidates = [
      raw['token'],
      raw['accessToken'],
      raw['access_token'],
      raw['jwt'],
      raw['jwtToken']
    ];

    for (const value of candidates) {
      if (typeof value === 'string' && value.trim().length > 0) {
        return value.trim();
      }
    }

    const nested = (raw['data'] ?? raw['result']) as Record<string, unknown> | undefined;
    if (nested && typeof nested === 'object') {
      const nestedToken = nested['token'] ?? nested['accessToken'] ?? nested['jwt'];
      if (typeof nestedToken === 'string' && nestedToken.trim().length > 0) {
        return nestedToken.trim();
      }
    }

    return null;
  }

  private extractJwtExpMs(token: string): number | null {
    const parts = token.split('.');
    if (parts.length !== 3 || typeof atob !== 'function') {
      return null;
    }
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const decoded = JSON.parse(atob(padded)) as { exp?: unknown };
      if (typeof decoded.exp === 'number' && Number.isFinite(decoded.exp) && decoded.exp > 0) {
        return decoded.exp * 1000;
      }
    } catch {
      return null;
    }
    return null;
  }

  private isJwtExpired(token: string): boolean {
    const expMs = this.extractJwtExpMs(token);
    return expMs !== null && Date.now() >= expMs;
  }

  private readSessionFromStorage(): StoredAuthSession | null {
    if (typeof sessionStorage === 'undefined') {
      return null;
    }
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    try {
      const parsed = JSON.parse(raw) as Partial<StoredAuthSession>;
      if (
        parsed?.v === 1 &&
        typeof parsed.token === 'string' &&
        parsed.token.trim().length > 0 &&
        parsed.user &&
        typeof parsed.user.username === 'string' &&
        parsed.user.username.trim().length > 0 &&
        typeof parsed.expiresAt === 'number' &&
        Number.isFinite(parsed.expiresAt) &&
        typeof parsed.loginAt === 'number' &&
        typeof parsed.lastActivityAt === 'number'
      ) {
        return {
          v: 1,
          token: parsed.token,
          user: {
            username: parsed.user.username.trim(),
            ...(typeof parsed.user.role === 'string' ? { role: parsed.user.role } : {})
          },
          loginAt: parsed.loginAt,
          lastActivityAt: parsed.lastActivityAt,
          expiresAt: parsed.expiresAt
        };
      }
    } catch {
      // Fall through and clear invalid session storage
    }
    this.clearSessionStorage();
    return null;
  }

  private writeSessionToStorage(session: StoredAuthSession): void {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    }
  }

  private clearSessionStorage(): void {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }

  private hasAnyStoredSession(): boolean {
    return typeof sessionStorage !== 'undefined' && sessionStorage.getItem(SESSION_STORAGE_KEY) !== null;
  }

  private clearLegacyLocalStorage(): void {
    if (typeof localStorage === 'undefined') {
      return;
    }
    for (const key of LEGACY_LOCAL_KEYS) {
      localStorage.removeItem(key);
    }
  }
}
