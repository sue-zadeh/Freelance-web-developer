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
  readonly coating = signal(0);
  readonly pot = signal(0);
  readonly reducedMotion = signal(false);
  private readonly pieces = [
    { x: 62, y: 72, turn: -18, fromX: -117, fromY: 162 },
    { x: 42, y: 68, turn: -16, fromX: -126, fromY: 176 },
    { x: 82, y: 78, turn: 22, fromX: -116, fromY: 180 },
    { x: 54, y: 100, turn: 24, fromX: -125, fromY: 170 },
    { x: 76, y: 103, turn: -14, fromX: -118, fromY: 178 },
  ];
  private step(start: number, duration: number, progress = this.progress()): number {
    const value = Math.min(1, Math.max(0, (progress - start) / duration));
    return value * value * (3 - 2 * value);
  }
  readonly stage = computed(() => {
    if (this.progress() >= 0.98) return 'served';
    if (this.progress() > 0.13 || this.pot() > 0.3) return 'gathering';
    if (this.coating() >= 0.995) return 'golden';
    return this.coating() > 0.001 ? 'crisping' : 'fresh';
  });
  readonly crumbs = computed(() =>
    Math.max(Math.sin(this.coating() * Math.PI), Math.sin(this.step(0.08, 0.88) * Math.PI) * 0.5),
  );
  readonly positionedPieces = computed(() =>
    this.pieces.map((piece, index) => {
      const movement = this.step(0.18 + index * 0.12, 0.32);
      const lift = this.step(0, 0.4, movement);
      const cross = this.step(0.4, 0.3, movement);
      const drop = this.step(0.7, 0.3, movement);
      const number = (value: number) => Math.round(value * 1000) / 1000;
      // Lift beside the pot before moving sideways. At y=-70 the entire 124×114
      // sprite clears the back rim (artboard y=273), even while rotated. Only
      // descend after reaching the centre of the opening, never through a wall.
      const overRimY = -70;
      const openingX = 62;
      const x = number(
        piece.fromX + (openingX - piece.fromX) * cross + (piece.x - openingX) * drop,
      );
      const y = number(piece.fromY + (overRimY - piece.fromY) * lift + (piece.y - overRimY) * drop);
      const scale = number(index === 0 ? 1 + (1 - lift) * 0.65 : 0.92 + lift * 0.08);
      const rotation = number(35 + (piece.turn - 35) * this.step(0, 0.7, movement));
      return {
        index,
        x,
        y,
        scale,
        rotation,
        entryPhase:
          movement === 0
            ? 'resting'
            : drop === 1
              ? 'placed'
              : drop > 0
                ? 'dropping'
                : cross > 0
                  ? 'above-rim'
                  : 'lifting',
        hero: index === 0,
        placed: movement === 1,
        opacity: index === 0 ? 1 : this.step(0.1 + index * 0.04, 0.12),
        contactOpacity: 1 - lift,
        contactTransform: `translateX(${piece.fromX}px) scaleX(${number((index === 0 ? 1.65 : 1) - lift * 0.55)})`,
        transform: `translate3d(${x}px, ${y}px, 0) rotate(${rotation}deg) scale(${scale})`,
      };
    }),
  );

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly scene = viewChild.required<ElementRef<HTMLElement>>('foodScene');
  private readonly track = viewChild.required<ElementRef<HTMLElement>>('foodTrack');
  private readonly openingImage = viewChild.required<ElementRef<HTMLImageElement>>('openingImage');
  private view?: Window;
  private motion?: MediaQueryList;
  private observer?: IntersectionObserver;
  private frame?: number;
  private lastFrameTime?: number;
  private targetProgress = 0;
  private visibleMilliseconds = 0;
  private sceneVisible = false;
  private imageReady = false;
  private geometryDirty = true;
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
    const image = this.openingImage().nativeElement;
    this.imageReady ||= image.complete && image.naturalWidth > 0;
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
          if (entry) this.nearViewport = entry.isIntersecting;
          // Update at the boundary too, so scrolling back restores the opening image.
          this.requestFrame();
        },
        { threshold: [0, 0.6] },
      );
      this.observer.observe(this.track().nativeElement);
      this.observer.observe(this.scene().nativeElement);
    }
    this.requestFrame();
  }

  private readonly onScroll = () => {
    // A jump from below the story to above it must still reach the reset boundary,
    // even when IntersectionObserver never sees the track cross the viewport.
    if (this.nearViewport || this.targetProgress > 0 || this.coating() > 0) this.requestFrame();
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

  readonly onImageLoad = (): void => {
    this.imageReady = true;
    this.requestFrame();
  };

  private requestFrame(readGeometry = true): void {
    if (this.destroyed) return;
    if (readGeometry) this.geometryDirty = true;
    if (this.reducedMotion()) {
      this.cancelFrame();
      this.targetProgress = 1;
      this.progress.set(1);
      this.coating.set(1);
      this.pot.set(1);
      return;
    }
    if (this.host.nativeElement.ownerDocument.hidden || this.frame !== undefined) return;
    if (!this.view?.requestAnimationFrame) {
      this.updateGeometry();
      this.snapToScroll();
      return;
    }
    this.frame = this.view.requestAnimationFrame((timestamp) => {
      this.frame = undefined;
      if (this.geometryDirty) this.updateGeometry();
      if (!this.sceneVisible) {
        this.snapToScroll();
        this.lastFrameTime = undefined;
        return;
      }
      // Start the viewing clock only after the photograph is ready to see.
      if (!this.imageReady) {
        this.lastFrameTime = undefined;
        return;
      }
      const viewingDelta =
        this.lastFrameTime === undefined ? 0 : Math.max(0, timestamp - this.lastFrameTime);
      const delta = Math.min(100, viewingDelta);
      this.lastFrameTime = timestamp;
      this.visibleMilliseconds += viewingDelta;
      const automaticCoating = this.step(1500, 1250, this.visibleMilliseconds);
      const coatingTarget = Math.max(
        this.coating(),
        automaticCoating,
        this.step(0.04, 0.2, this.targetProgress),
      );
      const potTarget = Math.max(this.pot(), this.step(0.025, 0.15, this.targetProgress));
      this.coating.set(this.approach(this.coating(), coatingTarget, viewingDelta / 300));
      this.pot.set(this.approach(this.pot(), potTarget, delta / 450));
      // Follow the reference's short, brisk transfer with a small stagger between pieces.
      this.progress.set(this.approach(this.progress(), this.targetProgress, delta / 1450));
      if (
        this.visibleMilliseconds < 2750 ||
        this.coating() !== coatingTarget ||
        this.pot() !== potTarget ||
        this.progress() !== this.targetProgress
      ) {
        this.requestFrame(false);
      } else this.lastFrameTime = undefined;
    });
  }

  private approach(current: number, target: number, distance: number): number {
    return current < target
      ? Math.min(target, current + distance)
      : Math.max(target, current - distance);
  }

  private snapToScroll(): void {
    this.progress.set(this.targetProgress);
    this.coating.set(Math.max(this.coating(), this.step(0.04, 0.2, this.targetProgress)));
    this.pot.set(Math.max(this.pot(), this.step(0.025, 0.15, this.targetProgress)));
  }

  private resetStory(): void {
    this.targetProgress = 0;
    this.visibleMilliseconds = 0;
    this.lastFrameTime = undefined;
    this.progress.set(0);
    this.coating.set(0);
    this.pot.set(0);
  }

  private updateGeometry(): void {
    this.geometryDirty = false;
    const bounds = this.track().nativeElement.getBoundingClientRect();
    const scene = this.scene().nativeElement.getBoundingClientRect();
    const viewportHeight = this.view?.innerHeight ?? 0;
    if (viewportHeight > 0 && bounds.top >= viewportHeight) this.resetStory();
    else {
      // Keep the furthest point reached during this visit. Scrolling up, returning
      // from below, or a mobile address-bar resize must never pull pieces out.
      this.targetProgress = Math.max(
        this.targetProgress,
        foodStoryScrollProgress(bounds.top, bounds.height, scene.height, viewportHeight),
      );
    }
    const visibleHeight = Math.min(scene.bottom, viewportHeight) - Math.max(scene.top, 104);
    this.sceneVisible = scene.height > 0 && visibleHeight >= scene.height * 0.6;
  }

  private cancelFrame(): void {
    this.lastFrameTime = undefined;
    if (this.frame === undefined) return;
    this.view?.cancelAnimationFrame(this.frame);
    this.frame = undefined;
  }
}
