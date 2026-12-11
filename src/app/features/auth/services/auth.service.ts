import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { AuthUser, LoginRequest, LoginResponse } from '../models/auth.model';

const TOKEN_STORAGE_KEY = 'a1_auth_token';
const USER_STORAGE_KEY = 'a1_auth_user';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/Auth`;

  private tokenSignal = signal<string | null>(this.readStorage(TOKEN_STORAGE_KEY));
  private userSignal = signal<AuthUser | null>(this.readStoredUser());

  readonly currentUser = this.userSignal.asReadonly();
  readonly isAuthenticated = computed(
    () => Boolean(this.tokenSignal() || this.userSignal())
  );

  login(credentials: LoginRequest): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.apiUrl}/login`, credentials)
      .pipe(
        tap((response) => {
          this.persistSession(credentials.username, response);
        })
      );
  }

  logout(): void {
    this.tokenSignal.set(null);
    this.userSignal.set(null);
    this.removeStorage(TOKEN_STORAGE_KEY);
    this.removeStorage(USER_STORAGE_KEY);
  }

  getToken(): string | null {
    return this.tokenSignal();
  }

  private persistSession(fallbackUsername: string, response: LoginResponse): void {
    const token = this.extractToken(response);
    const user: AuthUser = {
      username: response.username?.trim() || fallbackUsername,
      ...(response.role ? { role: response.role } : {})
    };

    if (token) {
      this.tokenSignal.set(token);
      this.writeStorage(TOKEN_STORAGE_KEY, token);
    } else {
      this.tokenSignal.set(null);
      this.removeStorage(TOKEN_STORAGE_KEY);
    }

    this.userSignal.set(user);
    this.writeStorage(USER_STORAGE_KEY, JSON.stringify(user));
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
        return value;
      }
    }

    const nested = (raw['data'] ?? raw['result']) as Record<string, unknown> | undefined;
    if (nested && typeof nested === 'object') {
      const nestedToken = nested['token'] ?? nested['accessToken'] ?? nested['jwt'];
      if (typeof nestedToken === 'string' && nestedToken.trim().length > 0) {
        return nestedToken;
      }
    }

    return null;
  }

  private readStoredUser(): AuthUser | null {
    const raw = this.readStorage(USER_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    try {
      const parsed = JSON.parse(raw) as Partial<AuthUser>;
      if (parsed && typeof parsed.username === 'string' && parsed.username.length > 0) {
        return {
          username: parsed.username,
          ...(typeof parsed.role === 'string' ? { role: parsed.role } : {})
        };
      }
    } catch {
      this.removeStorage(USER_STORAGE_KEY);
    }

    return null;
  }

  private readStorage(key: string): string | null {
    if (typeof localStorage === 'undefined') {
      return null;
    }
    return localStorage.getItem(key);
  }

  private writeStorage(key: string, value: string): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, value);
    }
  }

  private removeStorage(key: string): void {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
  }
}
