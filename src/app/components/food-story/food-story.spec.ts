import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FoodStoryComponent, foodStoryScrollProgress } from './food-story';

describe('Food story viewing and scroll motion', async () => {
  let fixture: ComponentFixture<FoodStoryComponent>;
  let top: number;
  let frameId: number;
  let timestamp: number;
  let frames: Map<number, FrameRequestCallback>;
  let intersection: IntersectionObserverCallback;
  let motionChange: () => void;
  let scene: HTMLElement;
  let track: HTMLElement;
  let documentHidden: boolean;
  const disconnect = vi.fn();
  const media = { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() };

  function paint(milliseconds = 16): void {
    timestamp += milliseconds;
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach((callback) => callback(timestamp));
    fixture.detectChanges();
  }
  async function advance(milliseconds: number): Promise<void> {
    for (let elapsed = 0; elapsed < milliseconds; elapsed += 16) {
      paint();
      await Promise.resolve();
    }
  }
  function scrollTo(trackTop: number): void {
    top = trackTop;
    window.dispatchEvent(new Event('scroll'));
    paint();
  }
  function imageLoaded(): void {
    fixture.nativeElement.querySelector('.raw-chicken img').dispatchEvent(new Event('load'));
    paint();
  }
  function enterScene(): void {
    imageLoaded();
    scrollTo(220);
  }
  function reportIntersection(visible: boolean): void {
    intersection(
      [
        {
          target: track,
          isIntersecting: visible,
          intersectionRatio: visible ? 1 : 0,
          boundingClientRect: track.getBoundingClientRect(),
          intersectionRect: track.getBoundingClientRect(),
          rootBounds: null,
          time: timestamp,
        },
      ],
      {} as IntersectionObserver,
    );
    paint();
  }

  beforeEach(() => {
    top = 1200;
    frameId = 0;
    timestamp = 0;
    frames = new Map();
    documentHidden = false;
    media.matches = false;
    vi.clearAllMocks();
    vi.stubGlobal('innerHeight', 1000);
    vi.spyOn(document, 'hidden', 'get').mockImplementation(() => documentHidden);
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
      frames.set(++frameId, callback);
      return frameId;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
    vi.stubGlobal('matchMedia', () => media);
    media.addEventListener.mockImplementation((_event: string, listener: () => void) => {
      motionChange = listener;
    });
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe = vi.fn();
        disconnect = disconnect;
        constructor(callback: IntersectionObserverCallback) {
          intersection = callback;
        }
      },
    );
    fixture = TestBed.createComponent(FoodStoryComponent);
    fixture.detectChanges();
    scene = fixture.nativeElement.querySelector('.food-scene');
    track = fixture.nativeElement.querySelector('.food-track');
    vi.spyOn(scene, 'getBoundingClientRect').mockImplementation(() => {
      const sceneTop = Math.min(Math.max(top, 104), top + 600);
      return { top: sceneTop, bottom: sceneTop + 560, height: 560 } as DOMRect;
    });
    vi.spyOn(track, 'getBoundingClientRect').mockImplementation(() => ({
      top,
      height: 1160,
      bottom: top + 1160,
      left: 0,
      right: 420,
      width: 420,
      x: 0,
      y: top,
      toJSON: () => ({}),
    }));
    paint();
  });
  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it.each([
    [1100, 1200, 560, 1000, 0],
    [440, 1200, 560, 1000, 0],
    [220, 1200, 560, 1000, 0],
    [172, 1200, 560, 1000, 0],
    [-28, 1200, 560, 1000, 0.5],
    [-228, 1200, 560, 1000, 1],
    [-308, 1200, 560, 1000, 1],
    [-388, 1200, 560, 800, 1],
    [10, 0, 560, 1000, 0],
    [10, 560, 560, 1000, 0],
    [10, 1200, 0, 1000, 0],
    [10, 1200, 560, 0, 0],
    [Number.NaN, 1200, 560, 1000, 0],
    [142, 1200, 560, 844, 0],
    [120, 1200, 560, 800, 0],
    [84, 960, 400, 568, 0],
    [-124, 960, 400, 568, 0.5],
    [-284, 960, 400, 568, 1],
  ])(
    'maps track top %s to bounded scroll destination',
    (storyTop, height, sceneHeight, viewport, expected) => {
      expect(foodStoryScrollProgress(storyTop, height, sceneHeight, viewport)).toBeCloseTo(
        expected,
      );
    },
  );

  it('holds the fresh view, turns golden with changing crumbs within three seconds without scrolling, then rests', async () => {
    enterScene();
    await advance(1400);
    expect(scene.dataset['stage']).toBe('fresh');
    await advance(600);
    expect(scene.dataset['stage']).toBe('crisping');
    expect(fixture.componentInstance.coating()).toBeGreaterThan(0);
    expect(fixture.componentInstance.coating()).toBeLessThan(1);
    expect(fixture.componentInstance.crumbs()).toBeGreaterThan(0.5);
    await advance(900);
    expect(scene.dataset['stage']).toBe('golden');
    expect(fixture.componentInstance.coating()).toBe(1);
    expect(fixture.componentInstance.pot()).toBe(0);
    expect(fixture.componentInstance.progress()).toBe(0);
    expect(fixture.nativeElement.querySelectorAll('.chicken-piece.is-placed')).toHaveLength(0);
    expect(frames.size).toBe(0);
  });

  it('keeps the three-second viewing time even when rendering frames arrive slowly', async () => {
    enterScene();
    for (let frame = 0; frame < 6; frame++) {
      paint(500);
      await Promise.resolve();
    }
    expect(scene.dataset['stage']).toBe('golden');
    expect(fixture.componentInstance.progress()).toBe(0);
    expect(frames.size).toBe(0);
  });

  it('waits until the photograph is loaded and in view before starting its viewing clock', async () => {
    scrollTo(220);
    await advance(5000);
    expect(scene.dataset['stage']).toBe('fresh');
    expect(frames.size).toBe(0);
    imageLoaded();
    await advance(1000);
    expect(scene.dataset['stage']).toBe('fresh');
    await advance(1900);
    expect(scene.dataset['stage']).toBe('golden');
  });

  it('keeps an offscreen photograph still even when it has already loaded', async () => {
    imageLoaded();
    await advance(6000);
    expect(fixture.componentInstance.coating()).toBe(0);
    expect(frames.size).toBe(0);
    scrollTo(220);
    await advance(1400);
    expect(scene.dataset['stage']).toBe('fresh');
  });

  it('uses a short staggered transfer like the reference rather than a long slow-motion fall', async () => {
    enterScene();
    scrollTo(-188);
    expect(fixture.nativeElement.querySelectorAll('.chicken-piece.is-placed')).toHaveLength(0);
    await advance(500);
    expect(fixture.componentInstance.coating()).toBe(1);
    expect(fixture.componentInstance.pot()).toBe(1);
    expect(scene.dataset['stage']).toBe('gathering');
    expect(fixture.nativeElement.querySelectorAll('.chicken-piece.is-placed')).toHaveLength(0);
    await advance(400);
    expect(fixture.nativeElement.querySelectorAll('.chicken-piece.is-placed')).toHaveLength(2);
    await advance(650);
    expect(scene.dataset['stage']).toBe('served');
    expect(fixture.nativeElement.querySelectorAll('.chicken-piece.is-placed')).toHaveLength(5);
    expect(frames.size).toBe(1); // The separate viewing clock finishes its three-second intro.
    await advance(1500);
    expect(frames.size).toBe(0);
    expect(fixture.nativeElement.querySelector('button, app-orbit-control')).toBeNull();
  });

  it('lifts every whole piece above the rim before crossing, then drops inside the opening without crossing a wall', () => {
    const component = fixture.componentInstance;
    const starting = component.positionedPieces();
    expect(fixture.nativeElement.querySelector('.food-surface')).not.toBeNull();
    expect(fixture.nativeElement.querySelectorAll('.piece-contact')).toHaveLength(5);
    expect(starting.every((piece) => piece.x < 0 && piece.y > 150)).toBe(true);
    const crossed = new Set<number>();
    const dropped = new Set<number>();
    for (let sample = 0; sample <= 1000; sample++) {
      component.progress.set(sample / 1000);
      component.positionedPieces().forEach((piece, index) => {
        const angle = (piece.rotation * Math.PI) / 180;
        // Full rotated 124×114 sprite bounds, not just its centre point.
        const halfWidth =
          (Math.abs(Math.cos(angle)) * 62 + Math.abs(Math.sin(angle)) * 57) * piece.scale;
        const halfHeight =
          (Math.abs(Math.sin(angle)) * 62 + Math.abs(Math.cos(angle)) * 57) * piece.scale;
        if (piece.entryPhase === 'lifting') {
          expect(piece.x).toBe(starting[index].x);
          if (piece.y < starting[index].y - 1) expect(piece.contactOpacity).toBeLessThan(1);
        }
        if (piece.entryPhase === 'above-rim') {
          expect(250 + piece.y + halfHeight).toBeLessThan(273);
          expect(piece.contactOpacity).toBe(0);
          crossed.add(index);
        }
        if (piece.entryPhase === 'dropping' || piece.entryPhase === 'placed') {
          expect(crossed.has(index)).toBe(true);
          expect(210 + piece.x - halfWidth).toBeGreaterThan(165);
          expect(210 + piece.x + halfWidth).toBeLessThan(395);
          expect(piece.y).toBeGreaterThanOrEqual(-70);
          expect(piece.y).toBeLessThanOrEqual(103);
          dropped.add(index);
        }
      });
    }
    expect(crossed.size).toBe(5);
    expect(dropped.size).toBe(5);
    expect(component.positionedPieces().every((piece) => piece.placed)).toBe(true);
  });

  it('keeps all five pieces in the pot during repeated small upward and downward scrolls and a mobile resize', async () => {
    enterScene();
    const component = fixture.componentInstance;
    scrollTo(-188);
    await advance(3000);
    const served = component.positionedPieces();
    for (const position of [-100, 0, 136, 0, 220, 800, 440, -100]) {
      scrollTo(position);
      await advance(900);
      expect(scene.dataset['stage']).toBe('served');
      expect(component.progress()).toBe(1);
      expect(component.coating()).toBe(1);
      expect(component.pot()).toBe(1);
      expect(component.positionedPieces()).toEqual(served);
    }
    vi.stubGlobal('innerHeight', 844);
    window.dispatchEvent(new Event('resize'));
    paint();
    await advance(900);
    expect(component.positionedPieces()).toEqual(served);
    expect(fixture.nativeElement.querySelectorAll('[data-entry-phase="placed"]')).toHaveLength(5);
    expect(
      fixture.nativeElement
        .querySelector('.pot-front')
        .previousElementSibling.classList.contains('chicken-piece'),
    ).toBe(true);
    expect(frames.size).toBe(0);
  });

  it('shows the pot early after a small scroll while the pieces are still waiting', async () => {
    enterScene();
    scrollTo(136);
    await advance(650);
    expect(fixture.componentInstance.pot()).toBeGreaterThan(0);
    expect(fixture.nativeElement.querySelectorAll('.chicken-piece.is-placed')).toHaveLength(0);
  });

  it('restarts only after the whole story leaves below the viewport, then plays fresh to golden on the next downward visit', async () => {
    enterScene();
    const openingPose = fixture.nativeElement.querySelector('.hero-piece').style.transform;
    scrollTo(-188);
    await advance(1550);
    expect(scene.dataset['stage']).toBe('served');
    scrollTo(999); // One pixel remains visible: keep the filled pot.
    expect(scene.dataset['stage']).toBe('served');
    scrollTo(1000); // The story is now entirely below the viewport.
    expect(scene.dataset['stage']).toBe('fresh');
    expect(fixture.componentInstance.progress()).toBe(0);
    expect(fixture.componentInstance.coating()).toBe(0);
    expect(fixture.componentInstance.pot()).toBe(0);
    expect(frames.size).toBe(0);
    scrollTo(220);
    expect(fixture.nativeElement.querySelector('.hero-piece').style.transform).toBe(openingPose);
    await advance(2900);
    expect(scene.dataset['stage']).toBe('golden');
    scrollTo(-188);
    await advance(1550);
    expect(scene.dataset['stage']).toBe('served');
  });

  it('holds a partially completed transfer on upward scroll and advances only when the next downward scroll goes further', async () => {
    enterScene();
    const component = fixture.componentInstance;
    scrollTo(-8);
    await advance(3000);
    const halfway = component.positionedPieces();
    expect(component.progress()).toBeCloseTo(0.5);
    for (const position of [136, 0, 220, -8]) {
      scrollTo(position);
      await advance(900);
      expect(component.progress()).toBeCloseTo(0.5);
      expect(component.positionedPieces()).toEqual(halfway);
    }
    scrollTo(-100);
    await advance(1000);
    expect(component.progress()).toBeGreaterThan(0.5);
  });

  it('retains the filled pot below the story and when returning upward from a later section', async () => {
    enterScene();
    scrollTo(-188);
    await advance(3000);
    scrollTo(-1400);
    expect(scene.dataset['stage']).toBe('served');
    expect(frames.size).toBe(0);
    scrollTo(220);
    await advance(3000);
    expect(scene.dataset['stage']).toBe('served');
    expect(fixture.nativeElement.querySelectorAll('.chicken-piece.is-placed')).toHaveLength(5);
    expect(frames.size).toBe(0);
  });

  it('resets after a jump from far below to fully above even if no intersecting observer entry occurs', async () => {
    enterScene();
    scrollTo(-188);
    await advance(3000);
    top = -1400;
    reportIntersection(false);
    expect(scene.dataset['stage']).toBe('served');
    scrollTo(1200);
    expect(scene.dataset['stage']).toBe('fresh');
    expect(frames.size).toBe(0);
    top = 220;
    reportIntersection(true);
    expect(scene.dataset['stage']).toBe('fresh');
    await advance(2900);
    expect(scene.dataset['stage']).toBe('golden');
  });

  it('does not turn crispy chicken raw when scrolling upward through a partially visible scene', async () => {
    enterScene();
    await advance(2100);
    const coating = fixture.componentInstance.coating();
    expect(coating).toBeGreaterThan(0);
    scrollTo(800);
    expect(fixture.componentInstance.coating()).toBe(coating);
    expect(frames.size).toBe(0);
    scrollTo(220);
    expect(fixture.componentInstance.coating()).toBeGreaterThanOrEqual(coating);
    await advance(900);
    expect(scene.dataset['stage']).toBe('golden');
  });

  it('keeps the same one-way behavior without requestAnimationFrame support', async () => {
    enterScene();
    await advance(3000);
    vi.stubGlobal('requestAnimationFrame', undefined);
    scrollTo(-188);
    expect(scene.dataset['stage']).toBe('served');
    scrollTo(220);
    expect(scene.dataset['stage']).toBe('served');
    scrollTo(1200);
    expect(scene.dataset['stage']).toBe('fresh');
  });

  it('batches scroll reads and does not reread layout for the timed animation frames', async () => {
    enterScene();
    const readBounds = vi.mocked(track.getBoundingClientRect);
    readBounds.mockClear();
    await advance(2900);
    expect(readBounds).not.toHaveBeenCalled();
    top = -8;
    for (let count = 0; count < 4; count++) window.dispatchEvent(new Event('scroll'));
    paint();
    expect(readBounds).toHaveBeenCalledOnce();
    await advance(800);
    expect(fixture.componentInstance.progress()).toBeCloseTo(0.5);
    expect(readBounds).toHaveBeenCalledOnce();
    window.dispatchEvent(new Event('resize'));
    paint();
    expect(readBounds).toHaveBeenCalledTimes(2);
  });

  it('stops offscreen work and resumes from the next intersection notification', async () => {
    enterScene();
    top = 1200;
    reportIntersection(false);
    const readBounds = vi.mocked(track.getBoundingClientRect);
    readBounds.mockClear();
    scrollTo(-188);
    await advance(1000);
    expect(readBounds).not.toHaveBeenCalled();
    expect(frames.size).toBe(0);
    reportIntersection(true);
    await advance(1550);
    expect(scene.dataset['stage']).toBe('served');
  });

  it('uses a still finished pot for reduced motion without a timer or pending animation', async () => {
    enterScene();
    media.matches = true;
    motionChange();
    fixture.detectChanges();
    expect(scene.dataset['stage']).toBe('served');
    expect(fixture.componentInstance.coating()).toBe(1);
    expect(fixture.componentInstance.pot()).toBe(1);
    expect(fixture.nativeElement.textContent).toContain('A still view');
    expect(frames.size).toBe(0);
    media.matches = false;
    motionChange();
    paint();
    await advance(1300);
    expect(scene.dataset['stage']).toBe('served');
    scrollTo(1200);
    expect(scene.dataset['stage']).toBe('fresh');
  });

  it('pauses the viewing clock in hidden tabs and releases all work on teardown', async () => {
    enterScene();
    await advance(1000);
    documentHidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
    await advance(10000);
    expect(frames.size).toBe(0);
    documentHidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    paint();
    await advance(900);
    expect(scene.dataset['stage']).toBe('crisping');
    expect(fixture.componentInstance.coating()).toBeLessThan(0.5);
    await advance(1100);
    expect(scene.dataset['stage']).toBe('golden');
    scrollTo(-188);
    expect(frames.size).toBe(1);
    fixture.destroy();
    expect(frames.size).toBe(0);
    expect(disconnect).toHaveBeenCalledOnce();
    expect(media.removeEventListener).toHaveBeenCalledWith('change', motionChange);
    window.dispatchEvent(new Event('scroll'));
    expect(frames.size).toBe(0);
  });
});
