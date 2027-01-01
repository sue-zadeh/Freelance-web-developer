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

/** Hold the first image in view, then follow the visitor through the story. */
export function foodStoryScrollProgress(
  top: number,
  trackHeight: number,
  sceneHeight: number,
  viewportHeight: number,
): number {
  if (
    ![top, trackHeight, sceneHeight, viewportHeight].every(Number.isFinite) ||
    sceneHeight <= 0 ||
    trackHeight <= sceneHeight ||
    viewportHeight <= 0
  )
    return 0;
  // Keep the scene open as it enters and while its full height is readable.
  // Leave room for the sticky navigation, then build during the outgoing scroll.
  const start = Math.min(
    (viewportHeight - sceneHeight) / 2 - 48,
    viewportHeight - sceneHeight - 112,
  );
  // Finish before the sticky scene releases, so the filled pot has its own pause.
  const distance = Math.max(1, trackHeight - sceneHeight - 240);
  return Math.min(1, Math.max(0, (start - top) / distance));
}

@Component({
  selector: 'app-food-story',
  templateUrl: './food-story.html',
  styleUrl: './food-story.css',
})
export class FoodStoryComponent {
  readonly progress = signal(0);
  readonly reducedMotion = signal(false);
  private readonly pieces = [
    { x: 0, y: 12, turn: -18, fromX: 0, fromY: -60 },
    { x: -70, y: 28, turn: -30, fromX: -240, fromY: -155 },
    { x: 63, y: 33, turn: 28, fromX: 240, fromY: -205 },
    { x: -35, y: 74, turn: 42, fromX: -210, fromY: -260 },
    { x: 36, y: 76, turn: -38, fromX: 210, fromY: -280 },
  ];
  private step(start: number, duration: number): number {
    const value = Math.min(1, Math.max(0, (this.progress() - start) / duration));
    return value * value * (3 - 2 * value);
  }
  readonly stage = computed(() => {
    if (this.progress() >= 0.96) return 'served';
    if (this.progress() >= 0.42) return 'gathering';
    return this.progress() <= 0.14 ? 'fresh' : 'crisping';
  });
  readonly coating = computed(() => this.step(0.14, 0.23));
  readonly pot = computed(() => this.step(0.28, 0.2));
  readonly crumbs = computed(() => Math.sin(this.step(0.1, 0.52) * Math.PI));
  readonly positionedPieces = computed(() =>
    this.pieces.map((piece, index) => {
      const movement = this.step(index === 0 ? 0.34 : 0.38 + index * 0.065, 0.3);
      const remaining = 1 - movement;
      const arc = Math.sin(movement * Math.PI) * (index === 0 ? 35 : 75);
      const number = (value: number) => Math.round(value * 1000) / 1000;
      return {
        index,
        hero: index === 0,
        placed: movement === 1,
        opacity: index === 0 ? 1 : this.step(0.32 + index * 0.065, 0.1),
        transform: `translate3d(${number(piece.fromX * remaining + piece.x * movement)}px, ${number(piece.fromY * remaining + piece.y * movement - arc)}px, 0) rotate(${number(-8 * remaining + piece.turn * movement)}deg) scale(${number(index === 0 ? 1 + remaining * 0.8 : 1)})`,
      };
    }),
  );

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly scene = viewChild.required<ElementRef<HTMLElement>>('foodScene');
  private readonly track = viewChild.required<ElementRef<HTMLElement>>('foodTrack');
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
          const entry = entries.find((item) => item.target === this.track().nativeElement);
          if (!entry) return;
          this.nearViewport = entry.isIntersecting;
          // Update at the boundary too, so scrolling back restores the opening image.
          this.requestFrame();
        },
        { rootMargin: '120px 0px', threshold: 0 },
      );
      this.observer.observe(this.track().nativeElement);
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
    const bounds = this.track().nativeElement.getBoundingClientRect();
    this.progress.set(
      foodStoryScrollProgress(
        bounds.top,
        bounds.height,
        this.scene().nativeElement.getBoundingClientRect().height,
        this.view?.innerHeight ?? 0,
      ),
    );
  }

  private cancelFrame(): void {
    if (this.frame === undefined) return;
    this.view?.cancelAnimationFrame(this.frame);
    this.frame = undefined;
  }
}
