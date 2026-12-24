import { useEffect, useRef } from 'react';
import { jobs, milestones, person, places } from '../facts';
import type { TownPlaceId } from './layout';
import { words } from './words';

const place = (id: TownPlaceId) => places.find(p => p.id === id)!;
const STORY_MILESTONES = [0, 2, 4]; // milestones 1, 3 and 5 of the list

interface Props { id: TownPlaceId; onSeeAll: () => void; onPuzzle: () => void; onWrite: () => void; onClose: () => void }

export function Card({ id, onSeeAll, onPuzzle, onWrite, onClose }: Props) {
  const p = place(id);
  const amazon = jobs.filter(j => j.company === 'Amazon Now');
  const catalog = jobs.find(j => j.title === 'Catalog Lead');
  const box = useRef<HTMLElement>(null);

  // on a phone the card scrolls; its lower edge fades while there is more below
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const fade = () => el.style.setProperty('--fade-bottom', el.scrollHeight - el.clientHeight > 1 && el.scrollTop < el.scrollHeight - el.clientHeight - 1 ? '2rem' : '0px');
    fade();
    el.addEventListener('scroll', fade, { passive: true }); window.addEventListener('resize', fade);
    return () => { el.removeEventListener('scroll', fade); window.removeEventListener('resize', fade); };
  }, [id]);

  const newTab = (l: { label: string; href: string }) => <a key={l.href} className="button light" href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>;
  return (
    <section className="town-card" aria-label={p.name} ref={box}>
      <button className="button light card-close" onClick={onClose}>{words.close}</button>
      <h2>{p.name}</h2>
      {p.badge && <p className="badge">{p.badge}</p>}
      <p className="q">{p.question}</p>
      {id === 'experience' ? (
        <>
          {amazon.map(j => <p key={j.title}><strong>{j.title}, {j.company}</strong>, <span>{j.dates}</span></p>)}
          {catalog && <ul>{[0, 2].map(i => catalog.points[i] && <li key={i}>{catalog.points[i]}</li>)}</ul>}
        </>
      ) : p.story.map(t => <p key={t}>{t}</p>)}
      {id === 'story' && <ul>{STORY_MILESTONES.map(i => <li key={i}>{milestones[i]}</li>)}</ul>}
      {p.builtWith && <p>Built with {p.builtWith.join(', ')}.</p>}
      {(id === 'routes' || id === 'roadmaps') && <p className="card-links">{p.links.map(newTab)}</p>}
      {id === 'talk' && (
        <>
          <p><button className="button coral" onClick={onWrite}>{words.writeMessage}</button></p>
          <p className="card-links">
            <a className="button light" href={`mailto:${person.email}`}>{person.email}</a>
            {p.links.map(newTab)}
          </p>
        </>
      )}
      <p className="result"><strong>{p.result}</strong></p>
      {id === 'experience' && <button className="button coral" onClick={onSeeAll}>{words.seeAll}</button>}
      {id === 'puzzle' && <button className="button coral" onClick={onPuzzle}>{words.playPuzzle}</button>}
    </section>
  );
}
