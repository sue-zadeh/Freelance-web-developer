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
      quote:
        "Sue did an amazing job creating our Shower Power website. She was friendly, professional, and a great communicator throughout the whole process. Nothing was too much trouble, and her suggestions were incredibly helpful. The website looks fantastic and was very reasonably priced we're absolutely thrilled with the result and highly recommend Sue.",
    },
  ];
}
