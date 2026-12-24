// Decides how the first screen offers the town.
export interface Device { webgl: boolean; reducedMotion: boolean; saveData: boolean; connection: string | null; memoryGb: number | null }
export type TownMode = 'offer' | 'quiet' | 'none';

const SLOW_CONNECTIONS = ['slow-2g', '2g', '3g'];

export function townMode(d: Device): TownMode {
  if (!d.webgl) return 'none';
  if (d.reducedMotion || d.saveData) return 'quiet';
  if (d.connection !== null && SLOW_CONNECTIONS.includes(d.connection)) return 'quiet';
  if (d.memoryGb !== null && d.memoryGb <= 2) return 'quiet';
  return 'offer';
}

interface NetworkInfo { saveData?: boolean; effectiveType?: string }

// Only asks whether the browser has WebGL at all. It never creates a graphics context: if the real one
// cannot be made later, the town closes and the page says so.
const hasWebgl = (): boolean => typeof WebGL2RenderingContext !== 'undefined' || typeof WebGLRenderingContext !== 'undefined';

/** Reads the real device. Browser only. */
export function readDevice(): Device {
  const nav = navigator as Navigator & { connection?: NetworkInfo; deviceMemory?: number };
  return {
    webgl: hasWebgl(),
    reducedMotion: typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    saveData: nav.connection?.saveData === true,
    connection: nav.connection?.effectiveType ?? null,
    memoryGb: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : null,
  };
}
