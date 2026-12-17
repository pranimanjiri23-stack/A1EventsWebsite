import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = (_route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  if (authService.ensureValidSession() && authService.isAuthenticated()) {
    authService.touchSession();
    return true;
  }

  return router.createUrlTree(['/login'], {
    queryParams: {
      returnUrl: state.url,
      ...(authService.sessionExpired() ? { reason: 'expired' } : {})
    }
  });
};
