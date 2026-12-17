import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatBadgeModule } from '@angular/material/badge';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../../features/auth/services/auth.service';
import { AdminSearchService } from '../services/admin-search.service';

interface NavItem {
  label: string;
  route: string;
  icon: 'dashboard' | 'events' | 'categories' | 'vendors';
  exact?: boolean;
}

@Component({
  selector: 'app-admin-layout',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatBadgeModule,
    MatDividerModule,
    MatTooltipModule
  ],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.scss'
})
export class AdminLayoutComponent {
  private readonly authService = inject(AuthService);
  private readonly adminSearch = inject(AdminSearchService);
  private readonly router = inject(Router);

  protected readonly sidebarOpen = signal(false);
  protected readonly sidebarCollapsed = signal(false);
  protected readonly profileMenuOpen = signal(false);
  protected readonly searchQuery = this.adminSearch.query;
  protected readonly currentUser = this.authService.currentUser;

  protected readonly displayName = computed(() => {
    const user = this.currentUser();
    return user?.username?.trim() || 'Admin';
  });

  protected readonly userInitial = computed(() => {
    return this.displayName().charAt(0).toUpperCase() || 'A';
  });

  protected readonly navItems: NavItem[] = [
    { label: 'Dashboard', route: '/admin', icon: 'dashboard', exact: true },
    { label: 'Events', route: '/admin/events', icon: 'events' },
    { label: 'Categories', route: '/admin/categories', icon: 'categories' },
    { label: 'Vendor Management', route: '/admin/vendors', icon: 'vendors' }
  ];

  protected toggleSidebar(): void {
    if (typeof window !== 'undefined' && window.innerWidth <= 960) {
      this.sidebarOpen.update((v) => !v);
    } else {
      this.sidebarCollapsed.update((v) => !v);
    }
  }

  protected closeSidebar(): void {
    this.sidebarOpen.set(false);
  }

  protected toggleProfileMenu(): void {
    this.profileMenuOpen.update((v) => !v);
  }

  protected onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement | null)?.value ?? '';
    this.adminSearch.setQuery(value);
  }

  protected clearSearch(): void {
    this.adminSearch.setQuery('');
  }

  protected signOut(): void {
    this.profileMenuOpen.set(false);
    this.authService.logout();
    void this.router.navigate(['/login']);
  }
}
