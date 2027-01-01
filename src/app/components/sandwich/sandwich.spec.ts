import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SandwichComponent, sandwichScrollProgress } from './sandwich';

describe('Scroll-driven sandwich', () => {
  let fixture: ComponentFixture<SandwichComponent>;
  let top: number;
  let frameId: number;
  let frames: Map<number, FrameRequestCallback>;
  let intersection: IntersectionObserverCallback;
  let motionChange: () => void;
  let scene: HTMLElement;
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
    fixture = TestBed.createComponent(SandwichComponent);
    fixture.detectChanges();
    scene = fixture.nativeElement.querySelector('.food-scene');
    vi.spyOn(scene, 'getBoundingClientRect').mockImplementation(() => ({
      top,
      height: 560,
      bottom: top + 560,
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
    [1100, 560, 1000, 0],
    [440, 560, 1000, 0],
    [220, 560, 1000, 0],
    [172, 560, 1000, 0],
    [32, 560, 1000, 0.5],
    [-108, 560, 1000, 1],
    [10, 0, 1000, 0],
    [10, 560, 0, 0],
    [Number.NaN, 560, 1000, 0],
    [142, 560, 844, 0],
    [120, 560, 800, 0],
    [84, 400, 568, 0],
    [-49.2, 400, 568, 0.5],
    [-134.4, 400, 568, 1],
  ])('maps scene top %s to bounded progress', (sceneTop, height, viewport, expected) => {
    expect(sandwichScrollProgress(sceneTop, height, viewport)).toBeCloseTo(expected);
  });

  it('builds in order as the visitor scrolls and reverses without a click or timer', () => {
    const page = fixture.nativeElement as HTMLElement;
    expect(scene.dataset['stage']).toBe('ingredients');
    const separatedTop = page.querySelectorAll<HTMLElement>('.ingredient')[5].style.transform;
    // Entering, fully visible, and centred: all six layers stay separated.
    scrollTo(440);
    expect(scene.dataset['stage']).toBe('ingredients');
    scrollTo(220);
    expect(scene.dataset['stage']).toBe('ingredients');
    expect(page.querySelectorAll('.ingredient.is-placed')).toHaveLength(0);
    scrollTo(32);
    expect(scene.dataset['stage']).toBe('building');
    expect(page.querySelectorAll('.ingredient.is-placed')).toHaveLength(0);
    scrollTo(10);
    expect(page.querySelector('.ingredient')?.classList.contains('is-placed')).toBe(true);
    expect(page.querySelectorAll('.ingredient.is-placed').length).toBeLessThan(6);
    scrollTo(-108);
    expect(scene.dataset['stage']).toBe('assembled');
    expect(page.querySelectorAll('.ingredient.is-placed')).toHaveLength(6);
    expect(page.querySelector('#sandwich-state')?.textContent).toContain('Ready to serve');
    scrollTo(820);
    expect(scene.dataset['stage']).toBe('ingredients');
    expect(page.querySelectorAll<HTMLElement>('.ingredient')[5].style.transform).toBe(separatedTop);
    expect(page.querySelector('button, app-orbit-control')).toBeNull();
  });

  it('batches scroll events into one frame and recalculates on resize', () => {
    const readBounds = vi.mocked(scene.getBoundingClientRect);
    readBounds.mockClear();
    top = 32;
    for (let i = 0; i < 4; i++) window.dispatchEvent(new Event('scroll'));
    expect(readBounds).not.toHaveBeenCalled();
    paint();
    expect(readBounds).toHaveBeenCalledOnce();
    expect(fixture.componentInstance.progress()).toBeCloseTo(0.5);
    top = -108;
    window.dispatchEvent(new Event('resize'));
    paint();
    expect(fixture.componentInstance.progress()).toBe(1);
  });

  it('does not calculate offscreen frames and updates when the food enters again', () => {
    const entry = (visible: boolean) =>
      intersection(
        [
          {
            target: scene,
            isIntersecting: visible,
            intersectionRatio: visible ? 1 : 0,
            boundingClientRect: scene.getBoundingClientRect(),
            intersectionRect: scene.getBoundingClientRect(),
            rootBounds: null,
            time: 0,
          },
        ],
        {} as IntersectionObserver,
      );
    entry(false);
    paint();
    const readBounds = vi.mocked(scene.getBoundingClientRect);
    readBounds.mockClear();
    scrollTo(-108);
    expect(readBounds).not.toHaveBeenCalled();
    entry(true);
    paint();
    expect(scene.dataset['stage']).toBe('assembled');
  });

  it('shows a still assembled sandwich for reduced motion and follows preference changes', () => {
    media.matches = true;
    motionChange();
    fixture.detectChanges();
    expect(scene.dataset['stage']).toBe('assembled');
    expect(fixture.nativeElement.textContent).toContain('A still view');
    scrollTo(820);
    expect(fixture.componentInstance.progress()).toBe(1);
    media.matches = false;
    motionChange();
    paint();
    expect(scene.dataset['stage']).toBe('ingredients');
  });

  it('cancels hidden-tab work, resumes on return and releases resources on teardown', () => {
    top = -108;
    window.dispatchEvent(new Event('scroll'));
    documentHidden = true;
    document.dispatchEvent(new Event('visibilitychange'));
    expect(frames.size).toBe(0);
    window.dispatchEvent(new Event('scroll'));
    expect(frames.size).toBe(0);
    documentHidden = false;
    document.dispatchEvent(new Event('visibilitychange'));
    paint();
    expect(scene.dataset['stage']).toBe('assembled');
    window.dispatchEvent(new Event('scroll'));
    fixture.destroy();
    expect(frames.size).toBe(0);
    expect(disconnect).toHaveBeenCalledOnce();
    expect(media.removeEventListener).toHaveBeenCalledWith('change', motionChange);
    window.dispatchEvent(new Event('scroll'));
    expect(frames.size).toBe(0);
  });
});
