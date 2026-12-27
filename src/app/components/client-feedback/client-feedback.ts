import { Component } from '@angular/core';
import { RevealDirective } from '../../shared/reveal';

@Component({
  selector: 'app-client-feedback',
  imports: [RevealDirective],
  templateUrl: './client-feedback.html',
  styleUrl: './client-feedback.css',
})
export class ClientFeedbackComponent {
  readonly feedback = [
    {
      author: 'Kate & Karol',
      project: 'Shower Power website',
      initials: 'K&K',
      attribution: 'Shower Power',
      source: 'Client feedback',
      quote:
        "Sue did an amazing job creating our Shower Power website. She was friendly, professional, and a great communicator throughout the whole process. Nothing was too much trouble, and her suggestions were incredibly helpful. The website looks fantastic and was very reasonably priced we're absolutely thrilled with the result and highly recommend Sue.",
    },
    {
      author: 'Dave Sharp',
      project: 'FieldSafe app',
      initials: 'DS',
      attribution: 'Special Projects Manager, CVNZ',
      source: 'Written reference · December 2025',
      quote:
        'Once her student requirements were met, Sue was engaged by CVNZ to continue working on the app, which she did with the same diligence and commitment-going above and beyond expectations. CVNZ is very grateful and appreciative of Sue’s work and I very happily endorse her work and coding skills in app development.',
    },
    {
      author: 'Graeme Norton',
      project: 'SAMCT website',
      initials: 'GN',
      attribution: 'SAMCT website project',
      source: 'Email feedback · June 2026',
      quote:
        "At yesterday's board meeting I presented the Website and they were very impressed and congratulate you on the work you have done.",
    },
  ];
}
