// Short soft sounds made in code. Off at the start of every visit; opened only when the visitor switches sound on.
export type SoundId = 'wake' | 'surprise' | 'bark' | 'allAwake';
export interface Sound { play(id: SoundId): void; close(): void }

type Ctor = new () => AudioContext;
const ctor = (): Ctor | null => {
  const g = globalThis as unknown as { AudioContext?: Ctor; webkitAudioContext?: Ctor };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
};
export const soundSupported = (): boolean => ctor() !== null;

export interface Note { f: number; at: number; len: number; type?: OscillatorType; vol?: number; to?: number }
/** Phone speakers barely play below about 300 Hz, so every note stays above it. Notes that sound together add up to at most 0.8. */
export const NOTE_PEAK = 0.3;
export const NOTES: Record<SoundId, Note[]> = {
  wake: [{ f: 660, at: 0, len: 0.6 }],
  surprise: [{ f: 880, at: 0, len: 0.4 }, { f: 1320, at: 0.18, len: 0.6 }],
  bark: [{ f: 520, to: 300, at: 0, len: 0.15, type: 'sawtooth', vol: 0.25 }, { f: 540, to: 310, at: 0.22, len: 0.15, type: 'sawtooth', vol: 0.25 }],
  allAwake: [{ f: 523, at: 0, len: 0.5 }, { f: 659, at: 0.3, len: 0.5 }, { f: 784, at: 0.6, len: 0.5 }, { f: 1047, at: 0.9, len: 1.1 }],
};
/** How long each sound lasts, worked out from its notes so the two always agree. */
export const LENGTH = Object.fromEntries((Object.keys(NOTES) as SoundId[]).map(id => [id, Math.max(...NOTES[id].map(n => n.at + n.len))])) as Record<SoundId, number>;

/** The sound for this visit, or null when the browser cannot make it. */
export function openSound(): Sound | null {
  const C = ctor();
  if (!C) return null;
  let ctx: AudioContext | null;
  try { ctx = new C(); } catch { return null; }
  void ctx.resume?.()?.catch?.(() => undefined);
  let busyUntil = 0;
  return {
    play(id) {
      if (!ctx || (typeof document !== 'undefined' && document.hidden)) return;
      // a phone call or a locked screen can pause the context: start it again first
      if (ctx.state && ctx.state !== 'running') { try { void ctx.resume?.()?.catch?.(() => undefined); } catch { /* not allowed right now */ } }
      const now = ctx.currentTime;
      if (now < busyUntil) return;                       // never two sounds on top of each other
      busyUntil = now + LENGTH[id];
      try {
        for (const n of NOTES[id]) {
          const osc = ctx.createOscillator(), gain = ctx.createGain(), start = now + n.at, vol = n.vol ?? NOTE_PEAK;
          osc.type = n.type ?? 'sine'; osc.frequency.setValueAtTime(n.f, start);
          if (n.to) osc.frequency.linearRampToValueAtTime(n.to, start + n.len);
          // quick start, a hold, then a gentle fade
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.linearRampToValueAtTime(vol, start + 0.02);
          gain.gain.setValueAtTime(vol, start + n.len * 0.4);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + n.len);
          osc.connect(gain); gain.connect(ctx.destination);
          osc.start(start); osc.stop(start + n.len + 0.05);
        }
      } catch { /* a sound that fails is only a missing sound */ }
    },
    close() { const c = ctx; ctx = null; try { void c?.close?.(); } catch { /* already closed */ } },
  };
}
