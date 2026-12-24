import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { milestones, moreProjects, person, places } from './facts';
import type { PlaceId } from './facts';
import { TopBar } from './components/TopBar';
import { FirstScreen } from './components/FirstScreen';
import { Panel } from './components/Panel';
import { Experience } from './components/Experience';
import { Contact } from './components/Contact';
import { sendMessage } from './contact/send';
import { Puzzle } from './puzzle/Puzzle';
import { words } from './town/words';
import { Loading } from './town/Loading';
import { Boundary } from './town/Boundary';
import { PlaceStory } from './components/PlaceStory';

const loadTown = () => lazy(() => import('./town/Town')); // a new one for each opening: a failed download is retried
const place = (id: PlaceId) => places.find(p => p.id === id)!;
const cleanAddress = () => history.replaceState(null, '', location.pathname + location.search);
const inTown = () => (history.state as { town?: boolean } | null)?.town === true;

export default function App() {
  const [riding, setRiding] = useState(false);
  const [note, setNote] = useState(false);
  const [Town, setTown] = useState(() => loadTown());
  const page = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const goTo = useRef<PlaceId | undefined>(undefined);
  const ridingNow = useRef(false);
  ridingNow.current = riding;
  const calm = typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // A link or a reload that ends in #town shows the normal page, with a clean address.
  useEffect(() => { if (location.hash === '#town') cleanAddress(); }, []);

  const open = useCallback(() => {
    opener.current = document.activeElement as HTMLElement | null;
    goTo.current = undefined;
    setTown(() => loadTown());
    history.pushState({ town: true }, '', '#town');
    setNote(false); setRiding(true);
  }, []);
  const finish = useCallback(() => {
    setRiding(false);
    if (goTo.current) { const id = goTo.current; goTo.current = undefined; window.setTimeout(() => { location.hash = id; }, 60); }
  }, []);
  const leave = useCallback(() => { if (inTown()) history.back(); else finish(); }, [finish]); // Back (also the phone's) lands in popstate below
  const close = useCallback((to?: PlaceId) => { goTo.current = to; leave(); }, [leave]);
  const fail = useCallback(() => { goTo.current = undefined; setNote(true); leave(); }, [leave]);

  // The history entry we added is recognised by its state, not by the address alone.
  useEffect(() => {
    const onPop = () => {
      if (inTown()) { if (!ridingNow.current) cleanAddress(); } // Forward onto our old entry: tidy it, do not open
      else if (ridingNow.current) finish();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [finish]);

  // While riding, the page behind is inert and does not scroll.
  useEffect(() => {
    const el = page.current; if (!el) return;
    el.toggleAttribute('inert', riding);
    document.body.style.overflow = riding ? 'hidden' : '';
    return () => { el.removeAttribute('inert'); document.body.style.overflow = ''; };
  }, [riding]);

  // When the town closes, focus returns to the button that opened it (after the page is no longer inert).
  const wasRiding = useRef(false);
  useEffect(() => {
    if (wasRiding.current && !riding) opener.current?.focus?.();
    wasRiding.current = riding;
  }, [riding]);

  // Panels may rise slightly when they first appear. Without scripts, or with reduced motion, they just sit there.
  useEffect(() => {
    if (!window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    const panels = Array.from(document.querySelectorAll<HTMLElement>('main .panel'));
    const seen = new IntersectionObserver(entries => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.remove('rise'); seen.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px' });
    for (const p of panels) {
      if (p.getBoundingClientRect().top > window.innerHeight) { p.classList.add('rise'); seen.observe(p); }
    }
    return () => seen.disconnect();
  }, []);

  return (
    <>
      {riding && <Boundary onError={fail}><Suspense fallback={<div className="town"><Loading step={0} onList={() => close('experience')} /></div>}><Town calm={calm} onClose={close} onFail={fail} /></Suspense></Boundary>}
      <div ref={page}>
      {note && <p className="town-note" role="status">{words.couldNotOpen} <button className="button" onClick={() => setNote(false)}>{words.close}</button></p>}
      <TopBar />
      <FirstScreen onRide={open} />
      <main>
        <Experience />
        <PlaceStory place={place('clayworks')} tone="white" className="large" />
        <PlaceStory place={place('routes')} tone="green" className="large" flip />
        <div className="pair">
          <PlaceStory place={place('jarvis')} tone="white" layout="top" />
          <PlaceStory place={place('guardian')} tone="green" layout="top" />
        </div>
        <Panel id="more-projects" tone="white" className="compact">
          <h2>Additional projects</h2>
          <ul className="more">
            {moreProjects.map(m => <li key={m.name}><h3>{m.name}</h3><p>{m.text}</p><p className="tools">{m.tools}</p></li>)}
          </ul>
        </Panel>
        <PlaceStory place={place('puzzle')} tone="green" below={<div data-slot="puzzle"><Puzzle /></div>} />
        <PlaceStory place={place('roadmaps')} tone="white" className="roadmaps" flip />
        <PlaceStory place={place('story')} tone="green">
          <ul className="milestones">{milestones.map(m => <li key={m}>{m}</li>)}</ul>
        </PlaceStory>
        <PlaceStory place={place('talk')} tone="white" flip below={<div data-slot="contact"><Contact send={sendMessage} /></div>}>
          <p><a className="mail" href={`mailto:${person.email}`}>{person.email}</a></p>
        </PlaceStory>
      </main>
      </div>
    </>
  );
}
