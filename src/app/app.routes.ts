import { Routes } from '@angular/router';

import { authGuard } from './features/auth/guards/auth.guard';
import { PublicLayoutComponent } from './shared/public-layout/public-layout';

export const routes: Routes = [
  {
    path: '',
    component: PublicLayoutComponent,
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./pages/home/home').then((m) => m.HomeComponent)
      },
      {
        path: 'events',
        loadComponent: () =>
          import('./pages/events/events').then((m) => m.EventsPageComponent)
      },
      {
        path: 'events/:id',
        loadComponent: () =>
          import('./pages/event-details/event-details').then(
            (m) => m.EventDetailsComponent
          )
      },
      {
        path: 'vendors',
        loadComponent: () =>
          import('./pages/vendors/vendors').then((m) => m.VendorsPageComponent)
      },
      {
        path: 'vendors/:id',
        loadComponent: () =>
          import('./pages/vendor-profile/vendor-profile').then(
            (m) => m.VendorProfileComponent
          )
      },
      {
        path: 'vendor-application',
        loadComponent: () =>
          import('./pages/vendor-application/vendor-application').then(
            (m) => m.VendorApplicationComponent
          )
      },
      {
        path: 'vendor-register',
        redirectTo: 'vendor-application',
        pathMatch: 'full'
      },
      {
        path: 'login',
        loadComponent: () =>
          import('./pages/login/login').then((m) => m.LoginComponent)
      },
      {
        path: 'faq',
        loadComponent: () =>
          import('./pages/info/info-page').then((m) => m.InfoPageComponent),
        data: { page: 'faq' }
      },
      {
        path: 'terms',
        loadComponent: () =>
          import('./pages/info/info-page').then((m) => m.InfoPageComponent),
        data: { page: 'terms' }
      },
      {
        path: 'privacy',
        loadComponent: () =>
          import('./pages/info/info-page').then((m) => m.InfoPageComponent),
        data: { page: 'privacy' }
      },
      {
        path: 'about',
        loadComponent: () =>
          import('./pages/info/info-page').then((m) => m.InfoPageComponent),
        data: { page: 'contact' }
      },
      {
        path: 'contact',
        loadComponent: () =>
          import('./pages/info/info-page').then((m) => m.InfoPageComponent),
        data: { page: 'contact' }
      }
    ]
  },
  {
    path: 'admin',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./pages/admin/layout/admin-layout').then(
        (m) => m.AdminLayoutComponent
      ),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./pages/admin/dashboard/admin-dashboard').then(
            (m) => m.AdminDashboardComponent
          )
      },
      {
        path: 'events',
        loadComponent: () =>
          import('./pages/admin/events/admin-events').then(
            (m) => m.AdminEventsComponent
          )
      },
      {
        path: 'categories',
        loadComponent: () =>
          import('./pages/admin/categories/admin-categories').then(
            (m) => m.AdminCategoriesComponent
          )
      },
      {
        path: 'vendors',
        loadComponent: () =>
          import('./pages/admin/vendors/admin-vendors').then(
            (m) => m.AdminVendorsComponent
          )
      },
      {
        path: 'users',
        loadComponent: () =>
          import('./pages/admin/placeholder/admin-placeholder').then(
            (m) => m.AdminPlaceholderComponent
          ),
        data: { title: 'Users' }
      },
      {
        path: 'reports',
        loadComponent: () =>
          import('./pages/admin/placeholder/admin-placeholder').then(
            (m) => m.AdminPlaceholderComponent
          ),
        data: { title: 'Reports' }
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./pages/admin/placeholder/admin-placeholder').then(
            (m) => m.AdminPlaceholderComponent
          ),
        data: { title: 'Settings' }
      }
    ]
  },
  {
    path: '**',
    redirectTo: ''
  }
];
