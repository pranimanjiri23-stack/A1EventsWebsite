import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

@Component({
  selector: 'app-admin-placeholder',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="placeholder-card">
      <span class="badge">Admin Module</span>
      <h1>{{ title }}</h1>
      <p>
        This section is ready for layout and API integration. Return to the
        Dashboard overview or continue building this module next.
      </p>
      <a routerLink="/admin" class="back-btn">Back to Dashboard</a>
    </section>
  `,
  styles: [
    `
      .placeholder-card {
        background: #ffffff;
        border: 1px solid #eceaf4;
        border-radius: 14px;
        padding: 32px;
        max-width: 560px;
        box-shadow: 0 4px 14px rgba(19, 17, 34, 0.03);
      }

      .badge {
        display: inline-block;
        padding: 4px 10px;
        border-radius: 999px;
        background: #f3e8ff;
        color: #6d28d9;
        font-size: 12px;
        font-weight: 600;
        margin-bottom: 12px;
      }

      h1 {
        margin: 0 0 8px;
        color: #1e1b2e;
        font-size: 24px;
        font-weight: 700;
      }

      p {
        margin: 0 0 20px;
        color: #6b7280;
        font-size: 14px;
        line-height: 1.6;
      }

      .back-btn {
        display: inline-flex;
        align-items: center;
        height: 40px;
        padding: 0 16px;
        border-radius: 10px;
        background: #6d28d9;
        color: #ffffff;
        font-size: 14px;
        font-weight: 600;
        text-decoration: none;
      }

      .back-btn:hover {
        background: #5b21b6;
      }
    `
  ]
})
export class AdminPlaceholderComponent {
  private route = inject(ActivatedRoute);
  readonly title = (this.route.snapshot.data['title'] as string) ?? 'Section';
}
