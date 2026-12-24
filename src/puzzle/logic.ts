// Rules of the coffee cart puzzle. Plain functions, no drawing.
export const COLS = 10;
export const ROWS = 8;
export const MINUTES_PER_BLOCK = 1.25;
export const START_CARTS = [12, 37, 64];
export const FIRST_SEED = 7;

const CORNERS = COLS * ROWS;

export interface Town {
  homes: [number, number][];
  parks: number[];
  /** distances[corner][home], in blocks along the streets */
  distances: number[][];
}

const rng = (seed: number) => () => {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const cornerXY = (k: number): [number, number] => [k % COLS, Math.floor(k / COLS)];

export function makeTown(seed: number): Town {
  const r = rng(seed);
  const hot = [0, 1, 2, 3].map(() => [r() * 8 + 0.5, r() * 6 + 0.5]);
  const parkSet = new Set([Math.floor(r() * 63), Math.floor(r() * 63)]);
  const slots: [number, number, number][] = [];
  for (let b = 0; b < 63; b++) {
    if (parkSet.has(b)) continue;
    for (const [dx, dy] of [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]]) {
      const x = (b % 9) + dx, y = Math.floor(b / 9) + dy;
      const w = 0.05 + hot.reduce((s, h) => s + Math.exp(-((x - h[0]) ** 2 + (y - h[1]) ** 2) / 2.2), 0);
      slots.push([x, y, Math.pow(r(), 1 / w)]);
    }
  }
  slots.sort((a, b) => b[2] - a[2]);
  const homes = slots.slice(0, 60).map(s => [s[0], s[1]] as [number, number]);
  const distances = Array.from({ length: CORNERS }, (_, k) => {
    const c = cornerXY(k);
    return homes.map(h => Math.abs(h[0] - c[0]) + Math.abs(h[1] - c[1]));
  });
  return { homes, parks: [...parkSet], distances };
}

/** Average walk in minutes; every home uses its nearest cart. null with no carts. */
export function averageWalk(distances: number[][], carts: number[]): number | null {
  if (carts.length === 0) return null;
  const homes = distances[0].length;
  let total = 0;
  for (let h = 0; h < homes; h++) total += Math.min(...carts.map(c => distances[c][h]));
  return (total / homes) * MINUTES_PER_BLOCK;
}

/** The best three corners, found by checking every combination. */
export function bestThree(distances: number[][]): [number, number, number] {
  const n = distances.length, homes = distances[0].length;
  const m = new Float64Array(homes);
  let best = Infinity;
  let win: [number, number, number] = [0, 1, 2];
  for (let i = 0; i < n - 2; i++) {
    for (let j = i + 1; j < n - 1; j++) {
      for (let h = 0; h < homes; h++) m[h] = Math.min(distances[i][h], distances[j][h]);
      for (let k = j + 1; k < n; k++) {
        let s = 0;
        const d = distances[k];
        for (let h = 0; h < homes && s < best; h++) s += m[h] < d[h] ? m[h] : d[h];
        if (s < best) { best = s; win = [i, j, k]; }
      }
    }
  }
  return win;
}
