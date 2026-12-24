import { useEffect, useState } from 'react';
import { person } from '../facts';
import { readDevice, townMode } from '../town-mode';
import type { TownMode } from '../town-mode';
import { words } from '../town/words';

const base = import.meta.env.BASE_URL;
const warm = () => void import('../town/Town').catch(() => {}); // a failed warm-up is retried when the visitor presses the button
// Pointing at, touching or focusing the button starts the download at once.
const eager = { onPointerEnter: warm, onTouchStart: warm, onFocus: warm };

export function FirstScreen({ onRide }: { onRide?: () => void }) {
  // Written to HTML as 'none'; once scripts run, the device decides whether the town is offered.
  const [mode, setMode] = useState<TownMode>('none');
  useEffect(() => {
    // Decided at once, from cheap facts only (no graphics context is created).
    const m = townMode(readDevice());
    setMode(m);
    if (m !== 'offer') return;
    // The town also downloads quietly once the page has loaded and been still for a while.
    let timer = 0;
    const later = () => { timer = window.setTimeout(() => (typeof requestIdleCallback === 'function' ? requestIdleCallback(warm, { timeout: 4000 }) : warm()), 6000); };
    if (document.readyState === 'complete') later(); else window.addEventListener('load', later, { once: true });
    return () => { window.removeEventListener('load', later); clearTimeout(timer); };
  }, []);
  const ride = !!onRide && mode !== 'none';

  return (
    <div className="hero" id="top">
      <picture>
        <source media="(max-width: 699px)" srcSet={`${base}town-dusk-tall.webp`} />
        <img src={`${base}town-dusk-wide.webp`} alt="" fetchPriority="high" />
      </picture>
      <div className="hero-sign panel green">
        {ride && mode === 'offer' && <p className="hint">{words.hint}</p>}
        {ride && mode === 'quiet' && <button className="hint button light" {...eager} onClick={onRide}>{words.tryAnyway}</button>}
        <h1>{person.name}</h1>
        <p className="line">{person.line}</p>
        <ul className="proof">
          {person.proof.map(p => (
            <li key={p.big}><strong>{p.big}</strong><span>{p.small}</span></li>
          ))}
        </ul>
        <div className="row">
          {ride && mode === 'offer' ? (
            <>
              <button className="button coral big" {...eager} onClick={onRide}>{words.start}</button>
              <a className="button light big" href="#experience">See my work</a>
            </>
          ) : (
            <>
              <a className="button coral big" href="#experience">See my work</a>
              <a className="button light big" href="#talk">Let's talk</a>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
