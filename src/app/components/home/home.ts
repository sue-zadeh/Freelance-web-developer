import { RevealDirective } from '../../shared/reveal';
import { Component } from '@angular/core';
import { ShowroomComponent } from '../showroom/showroom';
import { WorkShowcaseComponent } from '../work-showcase/work-showcase';
@Component({
  selector: 'app-home',
  imports: [ShowroomComponent, RevealDirective, WorkShowcaseComponent],
  templateUrl: './home.html',
  styleUrl: './home.css',
})
export class HomeComponent {
  readonly services = [
    {
      number: '01',
      id: 'business-websites',
      title: 'A website that brings your business to life.',
      name: 'Business websites',
      text: 'Help people understand what you do, see your work, and get in touch. For service businesses, restaurants, healthcare providers, and community organisations.',
      items: [
        'Mobile-friendly design',
        'Clear service pages & enquiry forms',
        'Search-friendly content & structure',
      ],
      link: 'Talk about a website',
    },
    {
      number: '02',
      id: 'business-apps',
      title: 'Less admin. More time for your work.',
      name: 'Custom business apps',
      text: 'Replace scattered spreadsheets and repeated tasks with a tool made for your team. Manage members, projects, records, or day-to-day workflows in one place.',
      items: [
        'Dashboards & member areas',
        'Forms, databases & API connections',
        'Access for different staff roles',
      ],
      link: 'Talk about an app',
    },
    {
      number: '03',
      id: 'ai-assistants',
      title: 'Help visitors find an answer.',
      name: 'AI website assistants',
      text: 'Add an AI assistant that answers common questions using the website content you approve. Help visitors explore your services or products and take the next step towards an enquiry.',
      items: [
        'Answers based on your website content',
        'Links to services, products & contact',
        'A clear handover when a person is needed',
      ],
      link: 'Talk about a website assistant',
    },
    {
      number: '04',
      id: 'interactive-experiences',
      title: 'Give people something to explore.',
      name: 'Interactive & 3D experiences',
      text: 'Show a space, product, or company through animation and interactive scenes. A useful way to introduce a venue or make an idea easier to understand.',
      items: [
        'Interactive product or venue concepts',
        'Animation with a clear purpose',
        'Lightweight, accessible alternatives',
      ],
      link: 'Talk about an experience',
    },
  ];
}
