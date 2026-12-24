import { useEffect, useRef } from 'react';
import { places } from '../facts';
import { TOWN_PLACES } from './layout';
import type { TownPlaceId } from './layout';
import { words } from './words';

const name = (id: TownPlaceId) => places.find(p => p.id === id)!.name;

/** The place still asleep that is nearest to the one woken last. */
function nextSleeper(awake: ReadonlySet<TownPlaceId>): TownPlaceId | null {
  const last = [...awake].pop();
  const from = TOWN_PLACES.find(p => p.id === last)?.at;
  if (!from) return null;
  let best: TownPlaceId | null = null, bestD = Infinity;
  for (const p of TOWN_PLACES) {
    const d = Math.hypot(p.at.x - from.x, p.at.z - from.z);
    if (!awake.has(p.id) && d < bestD) { best = p.id; bestD = d; }
  }
  return best;
}

/**
 * One button for each place, always in one row. Wide screens show all nine; on narrower ones the row scrolls sideways,
 * with a soft fade at an edge where more is hidden. The place being ridden to (or, after an arrival, the nearest
 * one still asleep) is scrolled into view.
 */
export function PlaceBar({ awake, target, onRide, onChip }: { awake: ReadonlySet<TownPlaceId>; target: TownPlaceId | null; onRide: (id: TownPlaceId) => void; onChip: () => void }) {
  const bar = useRef<HTMLDivElement>(null);

  // fade the edges where more is hidden
  useEffect(() => {
    const el = bar.current;
    if (!el) return;
    const fade = () => {
      const room = el.scrollWidth - el.clientWidth;
      el.style.setProperty('--fade-left', room > 1 && el.scrollLeft > 1 ? '2rem' : '0px');
      el.style.setProperty('--fade-right', room > 1 && el.scrollLeft < room - 1 ? '2rem' : '0px');
    };
    fade();
    el.addEventListener('scroll', fade, { passive: true }); window.addEventListener('resize', fade);
    return () => { el.removeEventListener('scroll', fade); window.removeEventListener('resize', fade); };
  }, []);

  const show = target ?? nextSleeper(awake);
  const first = useRef(true);
  const shown = useRef(show); shown.current = show;
  const bring = (behavior: ScrollBehavior) => {
    const el = bar.current, id = shown.current, button = id ? el?.querySelector<HTMLElement>(`[data-place="${id}"]`) : null;
    if (!el || !button || typeof el.scrollTo !== 'function') return;
    el.scrollTo({ left: button.offsetLeft - (el.clientWidth - button.offsetWidth) / 2, behavior });
  };
  const calm = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    if (first.current) { first.current = false; if (!target) return; }
    bring(calm() ? 'auto' : 'smooth');
  }, [show, target]);
  // the row changes width when a card opens on a short screen: bring the place into view again, without animation
  useEffect(() => {
    const el = bar.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let width = el.clientWidth;
    const ro = new ResizeObserver(() => { if (el.clientWidth !== width) { width = el.clientWidth; bring('auto'); } });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div className="town-bottom dock">
      <button className="button chip-button" data-chip onClick={onChip}>
        <svg className="chip-face" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
          <rect x="6" y="9" width="20" height="17" rx="5" fill="#fff3d6" /><rect x="9" y="13" width="14" height="9" rx="3" fill="#2f4358" />
          <circle cx="13" cy="17.5" r="1.7" fill="#7fe3c4" /><circle cx="19" cy="17.5" r="1.7" fill="#7fe3c4" /><rect x="15.2" y="4" width="1.6" height="5" fill="#ff6a47" /><circle cx="16" cy="4" r="2" fill="#ff6a47" />
        </svg>
        <span className="chip-text">{words.askChip}</span>
      </button>
      <div className="place-bar" ref={bar}>
        {TOWN_PLACES.map(p => (
          <button key={p.id} data-place={p.id} className="button" onClick={() => onRide(p.id)}>
            {awake.has(p.id) && <span className="dot" aria-hidden="true" />}{name(p.id)}{awake.has(p.id) && <span className="sr-only">, awake</span>}
          </button>
        ))}
      </div>
    </div>
  );
}
