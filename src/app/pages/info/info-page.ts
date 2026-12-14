import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';

export type InfoPageKind = 'faq' | 'terms' | 'privacy' | 'contact';

interface FaqItem {
  question: string;
  answer: string;
}

interface PolicySection {
  heading: string;
  body: string;
}

@Component({
  selector: 'app-info-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatCardModule,
    MatExpansionModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule
  ],
  templateUrl: './info-page.html',
  styleUrl: './info-page.scss'
})
export class InfoPageComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private fb = inject(FormBuilder);

  readonly pageKind = signal<InfoPageKind>('faq');
  readonly contactSent = signal(false);

  readonly contactForm = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    subject: ['', [Validators.required, Validators.minLength(3)]],
    message: ['', [Validators.required, Validators.minLength(10)]]
  });

  readonly faqs: FaqItem[] = [
    {
      question: 'How do I apply as a vendor for an upcoming event?',
      answer:
        'Open any upcoming event from the Home or Events page, click Register Now (or Apply as Vendor), complete the 3-step application form, and submit. The selected event is locked in automatically.'
    },
    {
      question: 'How long does vendor application approval take?',
      answer:
        'Our event review team typically reviews new vendor applications within 24 to 48 hours. Once approved and published, your business appears under Participating Vendors for that event.'
    },
    {
      question: 'Can I apply to an expired event?',
      answer:
        'No. Expired events are shown in grayscale for reference only and vendor applications are closed once the event date has passed.'
    },
    {
      question: 'How can attendees contact approved vendors?',
      answer:
        'Visitors can open an event, switch to the Vendors tab, and click any participating vendor card to view their full profile, email, phone, and website links.'
    },
    {
      question: 'Who do I reach out to for event partnerships or sponsorship?',
      answer:
        'Please use our Contact page or email partnerships@a1events.com with your event city, expected dates, and business details.'
    }
  ];

  readonly termsSections: PolicySection[] = [
    {
      heading: '1. Acceptance of Terms',
      body: 'By accessing or using A1 Events to browse events or submit vendor applications, you agree to comply with these Terms & Conditions and all applicable local laws.'
    },
    {
      heading: '2. Vendor Listings & Applications',
      body: 'Vendors must provide accurate business name, contact person, phone, email, and category information. A1 Events reserves the right to approve, reject, or unpublish listings that do not meet event quality guidelines.'
    },
    {
      heading: '3. Event Schedules & Changes',
      body: 'Event dates, timings, and venues displayed on the platform are subject to organizer updates. Always verify final event details before travel or setup.'
    },
    {
      heading: '4. Prohibited Content',
      body: 'Misleading business descriptions, unauthorized brand usage, or uploading offensive media assets is strictly prohibited and may result in immediate removal.'
    },
    {
      heading: '5. Limitation of Liability',
      body: 'A1 Events serves as a discovery and vendor coordination platform and is not liable for direct agreements or transactions made independently between vendors and attendees.'
    }
  ];

  readonly privacySections: PolicySection[] = [
    {
      heading: '1. Information We Collect',
      body: 'When you apply as a vendor or contact support, we collect business name, contact person name, phone number, email address, and any optional links you submit.'
    },
    {
      heading: '2. How We Use Your Data',
      body: 'Submitted details are used to review vendor applications, display approved vendor profiles on event pages, and communicate application or event updates.'
    },
    {
      heading: '3. Public Display of Approved Vendors',
      body: 'Once a vendor application is approved and published, the business name, category, description, logo, and public links become visible on the public website.'
    },
    {
      heading: '4. Local Storage & Session Tokens',
      body: 'Admin authentication uses browser storage strictly to maintain signed-in session state. No third-party advertising trackers are used on this platform.'
    },
    {
      heading: '5. Contact & Data Requests',
      body: 'To update or remove your vendor information, reach out to privacy@a1events.com or send a request via our Contact page.'
    }
  ];

  ngOnInit(): void {
    const kind = this.route.snapshot.data['page'] as InfoPageKind | undefined;
    if (kind) {
      this.pageKind.set(kind);
    }
  }

  submitContact(): void {
    if (this.contactForm.invalid) {
      this.contactForm.markAllAsTouched();
      return;
    }
    this.contactSent.set(true);
    this.contactForm.reset();
  }
}
