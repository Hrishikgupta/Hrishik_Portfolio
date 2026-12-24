import type { ReactNode } from 'react';
import type { Place } from '../facts';
import { Panel } from './Panel';

const base = import.meta.env.BASE_URL;

// The picture is decoration only. `layout`: 'side' (beside the text, left or right) or 'top' (full width above).
export function PlaceStory({ place, tone, className, flip, layout = 'side', below, children }: { place: Place; tone: 'green' | 'white'; className?: string; flip?: boolean; layout?: 'side' | 'top'; below?: ReactNode; children?: ReactNode }) {
  const cls = [className, layout === 'top' ? 'pic-top' : 'pic-side', flip ? 'flip' : ''].filter(Boolean).join(' ');
  return (
    <Panel id={place.id} tone={tone} className={cls}>
      <div className="place">
        <img className="pic" src={`${base}places/${place.id}.webp`} alt="" width={960} height={720} loading="lazy" decoding="async" />
        <div className="place-text">
          <h2>{place.name}</h2>
          <p className="question">{place.question}</p>
          {place.badge && <p className="badge">{place.badge}</p>}
          {place.story.map(s => <p key={s}>{s}</p>)}
          {place.builtWith && <p>Built with {place.builtWith.join(', ')}.</p>}
          {children}
          {place.links.length > 0 && (
            <ul className="links">
              {place.links.map(l => <li key={l.href}><a className="button" href={l.href} target="_blank" rel="noreferrer">{l.label}</a></li>)}
            </ul>
          )}
          {!below && <p className="result"><strong>{place.result}</strong></p>}
        </div>
      </div>
      {below && (
        <>
          <div className="below">{below}</div>
          <p className="result"><strong>{place.result}</strong></p>
        </>
      )}
    </Panel>
  );
}
