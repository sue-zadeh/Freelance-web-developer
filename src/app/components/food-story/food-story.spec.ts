import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FoodStoryComponent, foodStoryScrollProgress } from './food-story';

describe('Scroll-driven chicken story', () => {
  let fixture: ComponentFixture<FoodStoryComponent>;
  let top: number;
  let frameId: number;
  let frames: Map<number, FrameRequestCallback>;
  let intersection: IntersectionObserverCallback;
  let motionChange: () => void;
  let scene: HTMLElement;
  let track: HTMLElement;
  let documentHidden: boolean;
  const disconnect = vi.fn();
  const media = {
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  };

  function paint(): void {
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach((callback) => callback(0));
    fixture.detectChanges();
  }

  function scrollTo(sceneTop: number): void {
    top = sceneTop;
    window.dispatchEvent(new Event('scroll'));
    paint();
  }

  beforeEach(() => {
    top = 820;
    frameId = 0;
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
    vi.spyOn(scene, 'getBoundingClientRect').mockReturnValue({ height: 560 } as DOMRect);
    vi.spyOn(track, 'getBoundingClientRect').mockImplementation(() => ({
      top,
      height: 1200,
      bottom: top + 1200,
      left: 0,
      right: 340,
      width: 340,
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
    'maps track top %s to bounded progress',
    (storyTop, height, sceneHeight, viewport, expected) => {
      expect(foodStoryScrollProgress(storyTop, height, sceneHeight, viewport)).toBeCloseTo(
        expected,
      );
    },
  );

  it('shows fresh, crispy, gathering and served stages with reversible scroll and no click or timer', () => {
    const page = fixture.nativeElement as HTMLElement;
    expect(scene.dataset['stage']).toBe('fresh');
    const openingPose = page.querySelectorAll<HTMLElement>('.chicken-piece')[0].style.transform;
    // Entering, fully visible, and centred: the opening drumstick stays in view.
    scrollTo(440);
    expect(scene.dataset['stage']).toBe('fresh');
    scrollTo(220);
    expect(scene.dataset['stage']).toBe('fresh');
    expect(page.querySelectorAll('.chicken-piece.is-placed')).toHaveLength(0);
    scrollTo(72);
    expect(scene.dataset['stage']).toBe('crisping');
    expect(fixture.componentInstance.coating()).toBeGreaterThan(0);
    scrollTo(-68);
    expect(scene.dataset['stage']).toBe('gathering');
    expect(page.querySelectorAll('.chicken-piece.is-placed')).toHaveLength(0);
    scrollTo(-108);
    expect(page.querySelector('.chicken-piece')?.classList.contains('is-placed')).toBe(true);
    expect(page.querySelectorAll('.chicken-piece.is-placed').length).toBeLessThan(5);
    scrollTo(-228);
    expect(scene.dataset['stage']).toBe('served');
    expect(page.querySelectorAll('.chicken-piece.is-placed')).toHaveLength(5);
    expect(page.querySelector('#food-story-state')?.textContent).toContain('Ready to serve');
    scrollTo(820);
    expect(scene.dataset['stage']).toBe('fresh');
    expect(page.querySelectorAll<HTMLElement>('.chicken-piece')[0].style.transform).toBe(
      openingPose,
    );
    expect(page.querySelector('button, app-orbit-control')).toBeNull();
  });

  it('batches scroll events into one frame and recalculates on resize', () => {
    const readBounds = vi.mocked(track.getBoundingClientRect);
    readBounds.mockClear();
    top = -28;
    for (let i = 0; i < 4; i++) window.dispatchEvent(new Event('scroll'));
    expect(readBounds).not.toHaveBeenCalled();
    paint();
    expect(readBounds).toHaveBeenCalledOnce();
    expect(fixture.componentInstance.progress()).toBeCloseTo(0.5);
    top = -228;
    window.dispatchEvent(new Event('resize'));
    paint();
    expect(fixture.componentInstance.progress()).toBe(1);
  });

  it('does not calculate offscreen frames and updates when the food enters again', () => {
    const entry = (visible: boolean) =>
      intersection(
        [
          {
            target: track,
            isIntersecting: visible,
            intersectionRatio: visible ? 1 : 0,
            boundingClientRect: track.getBoundingClientRect(),
            intersectionRect: track.getBoundingClientRect(),
            rootBounds: null,
            time: 0,
          },
        ],
        {} as IntersectionObserver,
      );
    entry(false);
    paint();
    const readBounds = vi.mocked(track.getBoundingClientRect);
    readBounds.mockClear();
    scrollTo(-228);
    expect(readBounds).not.toHaveBeenCalled();
    entry(true);
    paint();
    expect(scene.dataset['stage']).toBe('served');
  });

  it('shows a still finished pot for reduced motion and follows preference changes', () => {
    media.matches = true;
    motionChange();
    fixture.detectChanges();
    expect(scene.dataset['stage']).toBe('served');
    expect(fixture.nativeElement.textContent).toContain('A still view');
    scrollTo(820);
    expect(fixture.componentInstance.progress()).toBe(1);
    media.matches = false;
    motionChange();
    paint();
    expect(scene.dataset['stage']).toBe('fresh');
  });

  it('cancels hidden-tab work, resumes on return and releases resources on teardown', () => {
    top = -228;
    window.dispatchEvent(new Event('scroll'));
    documentHidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
    expect(frames.size).toBe(0);
    window.dispatchEvent(new Event('scroll'));
    expect(frames.size).toBe(0);
    documentHidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    paint();
    expect(scene.dataset['stage']).toBe('served');
    window.dispatchEvent(new Event('scroll'));
    fixture.destroy();
    expect(frames.size).toBe(0);
    expect(disconnect).toHaveBeenCalledOnce();
    expect(media.removeEventListener).toHaveBeenCalledWith('change', motionChange);
    window.dispatchEvent(new Event('scroll'));
    expect(frames.size).toBe(0);
  });
});
