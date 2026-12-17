import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

import { AuthService } from '../../features/auth/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatProgressSpinnerModule
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss'
})
export class LoginComponent implements OnInit {
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  readonly currentUser = this.authService.currentUser;
  readonly isAuthenticated = this.authService.isAuthenticated;

  readonly isSubmitting = signal(false);
  readonly showPassword = signal(false);
  readonly submitted = signal(false);
  readonly errorMessage = signal('');
  readonly sessionExpiredNotice = signal('');

  ngOnInit(): void {
    this.authService.ensureValidSession();
    const reason = this.route.snapshot.queryParamMap.get('reason');
    if (reason === 'expired' || this.authService.sessionExpired()) {
      this.sessionExpiredNotice.set(
        'Your session expired after 1 hour of inactivity. Please sign in again.'
      );
      this.authService.clearExpiredFlag();
    }
  }

  readonly loginForm = this.fb.nonNullable.group({
    username: ['', [Validators.required]],
    password: ['', [Validators.required]]
  });

  togglePasswordVisibility(): void {
    this.showPassword.update((visible) => !visible);
  }

  hasFieldError(field: 'username' | 'password'): boolean {
    const control = this.loginForm.controls[field];
    return control.invalid && (control.touched || this.submitted());
  }

  onSubmit(): void {
    this.submitted.set(true);
    this.errorMessage.set('');
    this.sessionExpiredNotice.set('');

    const rawUsername = this.loginForm.controls.username.value.trim();
    if (rawUsername !== this.loginForm.controls.username.value) {
      this.loginForm.controls.username.setValue(rawUsername);
    }

    if (this.loginForm.invalid || this.isSubmitting()) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.isSubmitting.set(true);

    const { username, password } = this.loginForm.getRawValue();

    this.authService.login({ username, password }).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        const target =
          returnUrl && returnUrl.startsWith('/') && !returnUrl.startsWith('//')
            ? returnUrl
            : '/admin';
        this.router.navigateByUrl(target);
      },
      error: (err: unknown) => {
        this.isSubmitting.set(false);
        this.errorMessage.set(this.extractErrorMessage(err));
      }
    });
  }

  signOut(): void {
    this.authService.logout();
    this.loginForm.reset();
    this.submitted.set(false);
    this.errorMessage.set('');
  }

  private extractErrorMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      const payload = err.error;
      if (payload && typeof payload === 'object') {
        if ('message' in payload && typeof payload.message === 'string' && payload.message.trim()) {
          return payload.message;
        }
        if ('title' in payload && typeof payload.title === 'string' && payload.title.trim()) {
          return payload.title;
        }
      }
      if (typeof payload === 'string' && payload.trim()) {
        return payload;
      }
      if (err.status === 401) {
        return 'Invalid username or password.';
      }
      if (err.status === 0) {
        return 'Unable to reach the server. Please check your connection and try again.';
      }
    }

    return 'Unable to sign in right now. Please try again.';
  }
}
