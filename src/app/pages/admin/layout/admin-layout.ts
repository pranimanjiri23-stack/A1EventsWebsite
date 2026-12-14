import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { AuthService } from '../../../features/auth/services/auth.service';
import { AdminSearchService } from '../services/admin-search.service';

interface AdminNavItem {
  label: string;
  route: string;
  icon: 'dashboard' | 'events' | 'categories' | 'vendors' | 'applications' | 'users' | 'reports' | 'settings';
  exact?: boolean;
}

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.scss'
})
export class AdminLayoutComponent {
  private authService = inject(AuthService);
  private adminSearch = inject(AdminSearchService);
  private router = inject(Router);

  readonly sidebarOpen = signal(false);
  readonly sidebarCollapsed = signal(false);
  readonly profileMenuOpen = signal(false);
  readonly searchQuery = this.adminSearch.query;

  readonly currentUser = this.authService.currentUser;
  readonly displayName = computed(() => this.currentUser()?.username || 'Admin');
  readonly userInitial = computed(() =>
    this.displayName().charAt(0).toUpperCase() || 'A'
  );

  readonly navItems: AdminNavItem[] = [
    { label: 'Dashboard', route: '/admin', icon: 'dashboard', exact: true },
    { label: 'Events', route: '/admin/events', icon: 'events' }
  ];

  toggleSidebar(): void {
    if (typeof window !== 'undefined' && window.innerWidth <= 960) {
      this.sidebarOpen.update((open) => !open);
      return;
    }
    this.sidebarCollapsed.update((collapsed) => !collapsed);
  }

  closeSidebar(): void {
    this.sidebarOpen.set(false);
  }

  toggleProfileMenu(): void {
    this.profileMenuOpen.update((open) => !open);
  }

  onSearchInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.adminSearch.setQuery(input.value);
  }

  signOut(): void {
    this.profileMenuOpen.set(false);
    this.authService.logout();
    this.router.navigateByUrl('/login');
  }
}
