import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, tap, throwError } from 'rxjs';

import { environment } from '../../../../environments/environment';
import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (!req.url.startsWith(environment.apiUrl)) {
    return next(req);
  }

  const isLoginRequest = req.url.toLowerCase().endsWith('/auth/login');
  const token = isLoginRequest ? null : authService.getToken();

  const outgoingReq = token
    ? req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      })
    : req;

  return next(outgoingReq).pipe(
    tap(() => {
      if (token && !isLoginRequest && router.url.startsWith('/admin')) {
        authService.touchSession();
      }
    }),
    catchError((error: unknown) => {
      if (
        !isLoginRequest &&
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        token
      ) {
        const currentUrl = router.url || '';
        authService.logout('expired');
        if (currentUrl.startsWith('/admin')) {
          void router.navigate(['/login'], {
            queryParams: { reason: 'expired', returnUrl: currentUrl }
          });
        }
      }
      return throwError(() => error);
    })
  );
};
