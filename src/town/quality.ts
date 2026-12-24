// Watches how fast frames arrive and says when to lower the quality, then when to offer the list. No drawing here.
export type QualityAdvice = 'ok' | 'lower' | 'offer-list';

const SLOW_BELOW_FPS = 24;
const SECONDS_BEFORE_ACTING = 3;
const LONG_FRAME = 0.5;       // longer than this is probably a hidden tab, not a slow device...
const LONG_FRAMES_IN_A_ROW = 3; // ...unless it keeps happening: then the device really is that slow

export function watchFrames(): (frameSeconds: number) => QualityAdvice {
  let bucketTime = 0, bucketFrames = 0, slowSeconds = 0, stage = 0, longRun = 0;
  return frameSeconds => {
    if (!(frameSeconds > 0)) return 'ok';
    if (frameSeconds > LONG_FRAME) {
      longRun++;
      if (longRun < LONG_FRAMES_IN_A_ROW) { bucketTime = bucketFrames = slowSeconds = 0; return 'ok'; } // one or two: ignore, restart the count
    } else {
      longRun = 0;
    }
    bucketTime += frameSeconds; bucketFrames++;
    if (bucketTime < 1 - 1e-9) return 'ok';
    const slow = bucketTime / bucketFrames > 1 / SLOW_BELOW_FPS;
    bucketTime = bucketFrames = 0;
    slowSeconds = slow ? slowSeconds + 1 : 0;
    if (slowSeconds < SECONDS_BEFORE_ACTING) return 'ok';
    slowSeconds = 0; stage++;
    if (stage === 1) return 'lower';
    if (stage === 2) return 'offer-list';
    return 'ok';
  };
}
