import { Component } from '@angular/core';
import { RevealDirective } from '../../shared/reveal';

@Component({
  selector: 'app-formpilot',
  imports: [RevealDirective],
  templateUrl: './formpilot.html',
  styleUrl: './formpilot.css',
})
export class FormPilotComponent {
  readonly designs = [
    { name: 'Studio Glass', image: '/images/formpilot/studio-glass.png' },
    { name: 'Editorial', image: '/images/formpilot/editorial.png' },
    { name: 'Aurora', image: '/images/formpilot/aurora.png' },
  ];
}
