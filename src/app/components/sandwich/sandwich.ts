import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';

/** Let visitors see every ingredient before assembling as the scene scrolls up. */
export function sandwichScrollProgress(
  top: number,
  height: number,
  viewportHeight: number,
): number {
  if (![top, height, viewportHeight].every(Number.isFinite) || height <= 0 || viewportHeight <= 0)
    return 0;
  // Keep the scene open as it enters and while its full height is readable.
  // Leave room for the sticky navigation, then build during the outgoing scroll.
  const start = Math.min((viewportHeight - height) / 2 - 48, viewportHeight - height - 112);
  const distance = Math.min(viewportHeight * 0.3, height * 0.5);
  return Math.min(1, Math.max(0, (start - top) / distance));
}

@Component({
  selector: 'app-sandwich',
  templateUrl: './sandwich.html',
  styleUrl: './sandwich.css',
})
export class SandwichComponent {
  readonly progress = signal(0);
  readonly reducedMotion = signal(false);
  readonly layers = [
    {
      name: 'Toasted sourdough base',
      column: 0,
      row: 0,
      height: 0,
      bread: true,
      x: -28,
      y: 26,
      lift: 12,
      turn: -8,
    },
    {
      name: 'Fresh lettuce leaves',
      column: 1,
      row: 0,
      height: 12,
      bread: false,
      x: -74,
      y: -22,
      lift: 68,
      turn: 11,
    },
    {
      name: 'Juicy tomato slices',
      column: 2,
      row: 0,
      height: 22,
      bread: false,
      x: 74,
      y: 18,
      lift: 116,
      turn: -12,
    },
    {
      name: 'Mature cheddar cheese',
      column: 0,
      row: 1,
      height: 32,
      bread: false,
      x: -68,
      y: -20,
      lift: 166,
      turn: 9,
    },
    {
      name: 'Fresh cucumber rounds',
      column: 1,
      row: 1,
      height: 42,
      bread: false,
      x: 68,
      y: 25,
      lift: 214,
      turn: -10,
    },
    {
      name: 'Golden toasted sourdough top',
      column: 2,
      row: 1,
      height: 56,
      bread: true,
      x: 8,
      y: -20,
      lift: 264,
      turn: 7,
    },
  ];
  readonly breadDepths = [2, 4, 6];
  readonly stage = computed(() => {
    if (this.progress() >= 0.99) return 'assembled';
    return this.progress() <= 0.04 ? 'ingredients' : 'building';
  });
  readonly positionedLayers = computed(() =>
    this.layers.map((layer, index) => {
      const step = Math.min(1, Math.max(0, (this.progress() - 0.06 - index * 0.085) / 0.46));
      const eased = step * step * (3 - 2 * step);
      const remaining = 1 - eased;
      const arc = Math.sin(step * Math.PI) ** 2 * 16;
      const number = (value: number) => Math.round(value * 1000) / 1000;
      return {
        ...layer,
        placed: step === 1,
        transform: `translate3d(${number(layer.x * remaining)}px, ${number(layer.y * remaining)}px, ${number(layer.height + layer.lift * remaining + arc)}px) rotateZ(${number(layer.turn * remaining)}deg)`,
      };
    }),
  );

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly scene = viewChild.required<ElementRef<HTMLElement>>('foodScene');
  private view?: Window;
  private motion?: MediaQueryList;
  private observer?: IntersectionObserver;
  private frame?: number;
  private nearViewport = true;
  private destroyed = false;

  constructor() {
    afterNextRender(() => this.connectScroll());
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.cancelFrame();
      this.observer?.disconnect();
      this.motion?.removeEventListener('change', this.onMotionChange);
      this.view?.removeEventListener('scroll', this.onScroll);
      this.view?.removeEventListener('resize', this.onResize);
      this.host.nativeElement.ownerDocument.removeEventListener(
        'visibilitychange',
        this.onVisibilityChange,
      );
    });
  }

  private connectScroll(): void {
    const view = this.host.nativeElement.ownerDocument.defaultView;
    if (!view) return;
    this.view = view;
    this.motion = view.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.reducedMotion.set(this.motion?.matches ?? false);
    this.motion?.addEventListener('change', this.onMotionChange);
    view.addEventListener('scroll', this.onScroll, { passive: true });
    view.addEventListener('resize', this.onResize, { passive: true });
    this.host.nativeElement.ownerDocument.addEventListener(
      'visibilitychange',
      this.onVisibilityChange,
    );
    if (typeof IntersectionObserver !== 'undefined') {
      this.observer = new IntersectionObserver(
        (entries) => {
          const entry = entries.find((item) => item.target === this.scene().nativeElement);
          if (!entry) return;
          this.nearViewport = entry.isIntersecting;
          // Update at the boundary too, so scrolling back always restores the ingredients.
          this.requestFrame();
        },
        { rootMargin: '120px 0px', threshold: 0 },
      );
      this.observer.observe(this.scene().nativeElement);
    }
    this.requestFrame();
  }

  private readonly onScroll = () => {
    if (this.nearViewport) this.requestFrame();
  };
  private readonly onResize = () => this.requestFrame();
  private readonly onVisibilityChange = () => {
    if (this.host.nativeElement.ownerDocument.hidden) this.cancelFrame();
    else this.requestFrame();
  };
  private readonly onMotionChange = () => {
    this.reducedMotion.set(this.motion?.matches ?? false);
    this.requestFrame();
  };

  private requestFrame(): void {
    if (this.destroyed) return;
    if (this.reducedMotion()) {
      this.cancelFrame();
      this.progress.set(1);
      return;
    }
    if (this.host.nativeElement.ownerDocument.hidden || this.frame !== undefined) return;
    if (!this.view?.requestAnimationFrame) {
      this.updateProgress();
      return;
    }
    this.frame = this.view.requestAnimationFrame(() => {
      this.frame = undefined;
      this.updateProgress();
    });
  }

  private updateProgress(): void {
    const bounds = this.scene().nativeElement.getBoundingClientRect();
    this.progress.set(
      sandwichScrollProgress(bounds.top, bounds.height, this.view?.innerHeight ?? 0),
    );
  }

  private cancelFrame(): void {
    if (this.frame === undefined) return;
    this.view?.cancelAnimationFrame(this.frame);
    this.frame = undefined;
  }
}
