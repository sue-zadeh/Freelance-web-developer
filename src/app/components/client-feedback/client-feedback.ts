import { Component } from '@angular/core';
import { RevealDirective } from '../../shared/reveal';

@Component({
  selector: 'app-client-feedback',
  imports: [RevealDirective],
  templateUrl: './client-feedback.html',
  styleUrl: './client-feedback.css',
})
export class ClientFeedbackComponent {}
