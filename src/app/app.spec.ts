import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { StudioPageComponent } from './studio-page';
import { NavbarComponent } from './components/navbar/navbar';
import { ProjectsComponent } from './components/projects/projects';
import { ShowroomComponent } from './components/showroom/showroom';
import { FoodStoryComponent } from './components/food-story/food-story';
import { By } from '@angular/platform-browser';
import { FormPilotComponent } from './components/formpilot/formpilot';
import { ClientFeedbackComponent } from './components/client-feedback/client-feedback';

describe('One-page studio experience', () => {
  it('renders every main section and exactly one main heading without JavaScript animation gates', async () => {
    await TestBed.configureTestingModule({
      imports: [StudioPageComponent],
      providers: [provideHttpClient()],
    }).compileComponents();
    const fixture = TestBed.createComponent(StudioPageComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('h1')).toHaveLength(1);
    for (const section of [
      'home',
      'services',
      'demo',
      'projects',
      'client-feedback',
      'formpilot',
      'about',
      'process',
      'faq',
      'contact',
      'privacy',
    ])
      expect(page.querySelector('#' + section)).toBeTruthy();
    expect(page.querySelectorAll('[data-aos]')).toHaveLength(0);
    expect(page.textContent).toContain('Lion & Sun Society');
    expect(page.textContent).not.toContain('Hello, sue-portfolio');
    const sections = Array.from(page.querySelectorAll('section[id]')).map((section) => section.id);
    expect(sections.indexOf('client-feedback')).toBe(sections.indexOf('projects') + 1);
    expect(sections.indexOf('formpilot')).toBe(sections.indexOf('client-feedback') + 1);
  });
  it('opens and closes the mobile menu with matching accessibility state', async () => {
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(button.getAttribute('aria-expanded')).toBe('false');
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    const home = fixture.nativeElement.querySelector(
      '#main-navigation a[href="/#home"]',
    ) as HTMLAnchorElement;
    expect(home.textContent?.trim()).toBe('Home');
    home.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(home.getAttribute('aria-current')).toBe('location');
    button.click();
    fixture.detectChanges();
    fixture.componentInstance.onEscape();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });
  it('uses real hash links for navigation', () => {
    const fixture = TestBed.createComponent(NavbarComponent);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelector('a[href="/#projects"]')).toBeTruthy();
    expect(page.querySelector('a[href="/#contact"]')).toBeTruthy();
    expect(page.querySelector('a[href="/#formpilot"]')).toBeTruthy();
    expect(page.querySelector('a[href="/#client-feedback"]')).toBeTruthy();
    expect(page.querySelectorAll('[data-bs-toggle]')).toHaveLength(0);
  });
  it('shows all approved client quotations without LinkedIn or client email addresses', () => {
    const fixture = TestBed.createComponent(ClientFeedbackComponent);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const quotation = page.querySelector('blockquote');
    expect(page.querySelectorAll('blockquote')).toHaveLength(3);
    expect(quotation?.textContent).toContain(
      'Sue did an amazing job creating our Shower Power website.',
    );
    expect(quotation?.textContent).toContain('a great communicator throughout the whole process.');
    expect(quotation?.textContent).toContain('highly recommend Sue.');
    expect(page.querySelector('figcaption')?.textContent).toContain('Kate & Karol');
    expect(page.querySelector('a[href="/#contact"]')).toBeTruthy();
    expect(page.querySelector('a[href*="linkedin.com"]')).toBeNull();
    expect(page.textContent).toContain('Dave Sharp');
    expect(page.textContent).toContain('Special Projects Manager, CVNZ');
    expect(page.textContent).toContain('very happily endorse her work and coding skills');
    expect(page.textContent).toContain('Graeme Norton');
    expect(page.textContent).toContain("At yesterday's board meeting I presented the Website");
    expect(page.textContent).toContain('Email feedback · June 2026');
    expect(page.textContent).not.toMatch(/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/i);
    expect(page.querySelectorAll('a[href^="mailto:"], img, iframe')).toHaveLength(0);
  });
  it('shows all FormPilot designs, their USD prices and both secure store destinations', () => {
    const fixture = TestBed.createComponent(FormPilotComponent);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    expect(page.querySelectorAll('.template-card')).toHaveLength(3);
    for (const design of ['Studio Glass', 'Editorial', 'Aurora']) {
      expect(page.textContent).toContain(design);
    }
    for (const price of page.querySelectorAll('.design-price')) {
      expect(price.textContent).toContain('US$9');
    }
    expect(page.querySelector('.bundle-price')?.textContent).toContain('US$19');
    expect(
      Array.from(page.querySelectorAll('.store-links a')).map((link) => link.getAttribute('href')),
    ).toEqual(['https://payhip.com/SueWebStudio', 'https://suezadeh.gumroad.com/']);
    for (const link of page.querySelectorAll('.store-links a')) {
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toContain('noopener');
    }
    expect(page.querySelector('a[href="/#contact"]')).toBeTruthy();
  });
  it('updates the active section after a jump, rebuilds tracking on resize, and cleans up', async () => {
    const observers: {
      observe: ReturnType<typeof vi.fn>;
      disconnect: ReturnType<typeof vi.fn>;
      options: IntersectionObserverInit;
    }[] = [];
    const callbacks: IntersectionObserverCallback[] = [];
    const page = document.createElement('main');
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe = vi.fn();
        disconnect = vi.fn();
        constructor(
          callback: IntersectionObserverCallback,
          readonly options: IntersectionObserverInit,
        ) {
          callbacks.push(callback);
          observers.push(this);
        }
      },
    );
    try {
      const fixture = TestBed.createComponent(NavbarComponent);
      fixture.detectChanges();
      await fixture.whenStable();
      const about = document.createElement('section');
      about.id = 'about';
      page.append(about);
      document.body.append(page);
      await Promise.resolve();
      expect(observers[0].observe).toHaveBeenCalledWith(about);
      callbacks[0](
        [
          {
            target: about,
            isIntersecting: true,
            time: 0,
            intersectionRatio: 1,
            boundingClientRect: about.getBoundingClientRect(),
            intersectionRect: about.getBoundingClientRect(),
            rootBounds: null,
          },
        ],
        {} as IntersectionObserver,
      );
      fixture.detectChanges();
      expect(
        fixture.nativeElement.querySelector('a[href="/#about"]').getAttribute('aria-current'),
      ).toBe('location');
      const margin = observers[0].options.rootMargin!.split(' ').map(Number.parseFloat);
      expect(observers[0].options.rootMargin).not.toContain('%');
      expect(window.innerHeight + margin[0] + margin[2]).toBeGreaterThan(0);
      window.dispatchEvent(new Event('resize'));
      expect(observers).toHaveLength(2);
      expect(observers[0].disconnect).toHaveBeenCalledOnce();
      fixture.destroy();
      expect(observers[1].disconnect).toHaveBeenCalledOnce();
      window.dispatchEvent(new Event('resize'));
      expect(observers).toHaveLength(2);
    } finally {
      page.remove();
      TestBed.resetTestingModule();
      vi.unstubAllGlobals();
    }
  });
  it('filters actual website projects and includes all nine projects initially', () => {
    const fixture = TestBed.createComponent(ProjectsComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('article')).toHaveLength(9);
    const button = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((element) => element.textContent?.trim() === 'Business websites')!;
    button.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('article')).toHaveLength(4);
    expect(fixture.nativeElement.textContent).toContain('SAMCT Villages');
    expect(fixture.nativeElement.textContent).toContain('ShowerPower');
    expect(fixture.nativeElement.textContent).not.toContain('Lion & Sun Society');
    expect(button.getAttribute('aria-pressed')).toBe('true');
  });
  it('links to the launched Lion & Sun website and keeps development status accurate', () => {
    const fixture = TestBed.createComponent(ProjectsComponent);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const link = page.querySelector('a[href="https://lionandsunsociety.org.nz/"]')!;
    expect(link.textContent).toContain('Visit website');
    expect(link.getAttribute('rel')).toContain('noopener');
    expect(link.closest('article')?.querySelector('.project-category')?.textContent).toContain(
      'Organisation website',
    );
    expect(link.closest('article')?.textContent).not.toContain('In progress');
    expect(link.closest('article')?.textContent).not.toContain('frontend preview');
    expect(
      page.querySelectorAll('article')[8].querySelector('.project-private')?.textContent,
    ).toContain('In development');
    expect(page.querySelectorAll('.project-details')).toHaveLength(9);
  });
  it('features the launched SAMCT platform first and keeps Senior Healthcare last', () => {
    const fixture = TestBed.createComponent(ProjectsComponent);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const cards = page.querySelectorAll('article');
    expect(cards[0].querySelector('h3')?.textContent).toBe('SAMCT Villages');
    expect(cards[0].querySelector('.project-category')?.textContent).toBe(
      'Retirement village platform',
    );
    expect(cards[0].querySelector('.project-body > p')?.textContent).toContain('launched platform');
    expect(cards[0].querySelector('a')?.getAttribute('href')).toBe('https://samplvillages.org.nz/');
    expect(cards[0].querySelector('a')?.textContent).toContain('Visit website');
    expect(cards[8].querySelector('h3')?.textContent).toBe('Senior Healthcare');
    const lion = cards[1];
    expect(lion.querySelector('a')?.getAttribute('href')).toBe('https://lionandsunsociety.org.nz/');
    expect(lion.querySelector('.project-category')?.textContent).toBe('Organisation website');
    expect(lion.querySelector('.project-body > p')?.textContent).toContain('launched bilingual');
    expect(lion.textContent).toContain('donation page');
    expect(lion.textContent).toContain('email notifications');
    expect(lion.textContent).toContain('private owner area');
    const filter = Array.from(page.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === 'Admin dashboards',
    )!;
    filter.click();
    fixture.detectChanges();
    expect(page.textContent).toContain('SAMCT Villages');
    expect(page.textContent).toContain('Lion & Sun Society');
    expect(page.textContent).toContain('FieldSafe');
    expect(page.textContent).not.toContain('Senior Healthcare');
  });
});

describe('Interactive 3D concepts', () => {
  function setup() {
    const fixture = TestBed.createComponent(ShowroomComponent);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const button = (text: string) =>
      Array.from(page.querySelectorAll('button')).find((b) => b.textContent?.includes(text))!;
    const orb = page.querySelector<HTMLButtonElement>('[aria-label="Rotate restaurant in 3D"]')!;
    const key = (name: string) => {
      const event = new KeyboardEvent('keydown', { key: name, cancelable: true });
      orb.dispatchEvent(event);
      fixture.detectChanges();
      return event;
    };
    return { fixture, page, button, orb, key };
  }
  it('keeps an accessible room orb and top/perspective/reset views without food rotation controls', () => {
    const { fixture, page, button, key } = setup();
    expect(page.querySelectorAll('input[type="range"]')).toHaveLength(0);
    expect(page.querySelectorAll('app-orbit-control')).toHaveLength(1);
    for (let i = 0; i < 36; i++) key('ArrowRight');
    expect(fixture.componentInstance.angle()).toBe(330);
    button('Top view').click();
    fixture.detectChanges();
    expect(page.querySelector<HTMLElement>('.room')!.style.getPropertyValue('--tilt')).toBe('0deg');
    expect(button('Top view').getAttribute('aria-pressed')).toBe('true');
    key('ArrowUp');
    expect(fixture.componentInstance.tilt()).toBe(0);
    button('Perspective').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.tilt()).toBe(57);
    button('Reset view').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.angle()).toBe(330);
  });
  it('keeps lighting independent of view changes', () => {
    const { fixture, page, button } = setup();
    button('Daylight').click();
    button('Top view').click();
    button('Reset view').click();
    fixture.detectChanges();
    expect(button('Evening').getAttribute('aria-pressed')).toBe('true');
    expect(page.querySelector('.demo-panel')?.classList.contains('evening')).toBe(true);
  });
  it('keeps the scrolling food story independent of the room view', () => {
    const { fixture, page } = setup();
    expect(page.querySelectorAll('.chicken-piece')).toHaveLength(5);
    const food = page.querySelector('.food-scene')!;
    const story = fixture.debugElement.query(By.directive(FoodStoryComponent))
      .componentInstance as FoodStoryComponent;
    expect(food.getAttribute('data-stage')).toBe('fresh');
    story.progress.set(1);
    fixture.detectChanges();
    expect(food.getAttribute('data-stage')).toBe('served');
    expect(page.querySelector('#food-story-state')?.textContent).toContain(
      'Five golden pieces in the pot',
    );
    story.progress.set(0);
    fixture.detectChanges();
    expect(food.getAttribute('data-stage')).toBe('fresh');
    expect(fixture.componentInstance.angle()).toBe(330);
    expect(fixture.componentInstance.tilt()).toBe(57);
    expect(page.querySelector('app-food-story button')).toBeNull();
  });
});
