import { townMode, readDevice } from './town-mode';
import type { Device } from './town-mode';

const fine: Device = { webgl: true, reducedMotion: false, saveData: false, connection: '4g', memoryGb: 8 };

test('no WebGL means no town, whatever else is true', () => {
  expect(townMode({ ...fine, webgl: false })).toBe('none');
  expect(townMode({ webgl: false, reducedMotion: true, saveData: true, connection: '2g', memoryGb: 1 })).toBe('none');
});
test('each of these asks first (quiet)', () => {
  for (const d of [{ reducedMotion: true }, { saveData: true }, { connection: 'slow-2g' }, { connection: '2g' }, { connection: '3g' }, { memoryGb: 2 }, { memoryGb: 1 }, { memoryGb: 0.5 }]) expect(townMode({ ...fine, ...d })).toBe('quiet');
});
test('everything else offers the town, including unknown values', () => {
  expect(townMode(fine)).toBe('offer');
  expect(townMode({ ...fine, connection: null, memoryGb: null })).toBe('offer');
  expect(townMode({ ...fine, connection: '4g', memoryGb: 4 })).toBe('offer');
  expect(townMode({ ...fine, connection: 'wifi' })).toBe('offer');
});

describe('readDevice', () => {
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
  test('never creates a graphics context', () => {
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext');
    vi.stubGlobal('WebGL2RenderingContext', class {});
    expect(readDevice().webgl).toBe(true);
    expect(spy).not.toHaveBeenCalled();
  });
  test('WebGL is there when either kind of context exists in the browser', () => {
    vi.stubGlobal('WebGL2RenderingContext', undefined); vi.stubGlobal('WebGLRenderingContext', class {});
    expect(readDevice().webgl).toBe(true);
  });
  test('no WebGL in the browser means no WebGL', () => {
    vi.stubGlobal('WebGL2RenderingContext', undefined); vi.stubGlobal('WebGLRenderingContext', undefined);
    expect(readDevice().webgl).toBe(false);
  });
  test('unknown connection and memory are null', () => {
    const d = readDevice(); expect(d.connection).toBeNull(); expect(d.memoryGb).toBeNull(); expect(d.saveData).toBe(false);
  });
});
