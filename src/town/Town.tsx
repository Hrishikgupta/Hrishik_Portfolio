import { useEffect, useRef, useState } from 'react';
import './town.css';
import { places, person } from '../facts';
import type { PlaceId } from '../facts';
import { Puzzle } from '../puzzle/Puzzle';
import { Contact } from '../components/Contact';
import { sendMessage } from '../contact/send';
import type { Message } from '../contact/send';
import { TOWN_PLACES } from './layout';
import type { TownPlaceId, SurpriseId } from './layout';
import { findSurprise } from './surprises';
import { newMessages } from './messages';
import { openSound, soundSupported } from './sound';
import type { Sound } from './sound';
import { newRider, placeAt, rideTo, stepRider } from './ride';
import type { RideInput, Rider } from './ride';
import { watchFrames } from './quality';
import { createScene } from './scene';
import type { TownScene } from './scene';
import { Card } from './Card';
import { Chat, ask } from './chip/Chat';
import type { Line } from './chip/Chat';
import { PlaceBar } from './PlaceBar';
import { Loading } from './Loading';
import { words } from './words';

interface Props {
  calm: boolean;
  onClose: (to?: PlaceId) => void;
  onFail: () => void;
  create?: typeof createScene;
  send?: (m: Message) => Promise<void>;
}

const IDS = TOWN_PLACES.map(p => p.id);
const place = (id: TownPlaceId) => places.find(p => p.id === id)!;
const TAP = 14; // a drag shorter than this (px) is a tap
const KEYS: Record<string, [number, number]> = { ArrowUp: [1, 0], w: [1, 0], W: [1, 0], ArrowDown: [-1, 0], s: [-1, 0], S: [-1, 0], ArrowLeft: [0, 1], a: [0, 1], A: [0, 1], ArrowRight: [0, -1], d: [0, -1], D: [0, -1] };

export default function Town({ calm, onClose, onFail, create = createScene, send = sendMessage }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const writeDialog = useRef<HTMLDialogElement>(null);
  const writeBody = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(1); // 1: downloaded (this code is running)
  const [awake, setAwake] = useState<ReadonlySet<TownPlaceId>>(new Set());
  const [card, setCard] = useState<TownPlaceId | null>(null);
  const [target, setTarget] = useState<TownPlaceId | null>(null);
  const [puzzle, setPuzzle] = useState(false);
  const [writing, setWriting] = useState(false);
  const [wrote, setWrote] = useState(false); // once opened, the form stays mounted so what was typed is kept
  const [end, setEnd] = useState(false);
  const [chat, setChat] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const wasChat = useRef(false);
  const chatOpen = useRef(false);
  chatOpen.current = chat;
  const endSeen = useRef(false);
  const showerCount = useRef(0);
  const endHead = useRef<HTMLHeadingElement>(null);
  const lastPlace = useRef<TownPlaceId>('talk');
  const wasEnd = useRef(false);
  const [message, setMessage] = useState('');
  const msgs = useRef(newMessages());
  const say = (text: string, kind: 'info' | 'surprise' = 'info') => { msgs.current.say(text, kind); setMessage(msgs.current.current()); };
  const [found, setFound] = useState<ReadonlySet<SurpriseId>>(new Set());
  const [party, setParty] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [soundOk, setSoundOk] = useState(() => soundSupported());
  const sound = useRef<Sound | null>(null);
  useEffect(() => () => { sound.current?.close(); sound.current = null; }, []);
  const toggleSound = () => {
    if (sound.current) { sound.current.close(); sound.current = null; setSoundOn(false); return; }
    const s = openSound();
    if (!s) { setSoundOk(false); return; }
    sound.current = s; setSoundOn(true); s.play('wake'); say(words.soundIsOn);
  };
  const [slow, setSlow] = useState(false);
  const [fps, setFps] = useState({ now: 0, low: 0, ready: 0, lowered: false, calls: 0 });
  const discoverRef = useRef<(id: SurpriseId) => void>(() => {});
  const cmd = useRef<{ ride: (id: TownPlaceId) => void; closeCard: () => void; openChat: () => void; closeChat: () => void }>({ ride: () => {}, closeCard: () => {}, openChat: () => {}, closeChat: () => {} });
  const puzzleOpen = useRef(false);
  puzzleOpen.current = puzzle || writing;
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const tip = coarse ? words.tipTouch : words.tipOther;

  useEffect(() => { msgs.current.say(tip, 'info'); setMessage(msgs.current.current()); }, [tip]);
  // A tip fades after about 5 seconds so it never stays over the scooter; the screen reader text is separate and stays.
  const [tipGone, setTipGone] = useState(false);
  useEffect(() => { setTipGone(false); const t = window.setTimeout(() => setTipGone(true), 5000); return () => clearTimeout(t); }, [message]);
  // Focus lives in the town: on the loading view's button at first, then on the town itself once the controls replace it.
  useEffect(() => { const r = root.current; if (r && !r.contains(document.activeElement)) (r.querySelector<HTMLElement>('.town-loading button') ?? r).focus(); }, [step]);

  useEffect(() => {
    const el = canvas.current!;
    const small = typeof matchMedia === 'function' && matchMedia('(max-width: 699px), (pointer: coarse)').matches;
    let scene: TownScene | null = null, raf = 0, gone = false, failed = false, drawn = false;
    let rider: Rider = newRider(), last = 0, arrived: TownPlaceId | null = null, cardId: TownPlaceId | null = null;
    const woken = new Set<TownPlaceId>();
    const watch = watchFrames(), began = performance.now();
    let shownText = '';
    let shownTarget: TownPlaceId | null = null;
    const foundSet = new Set<SurpriseId>();
    let partyOn = false;
    const shower = () => { showerCount.current++; };
    const discover = (id: SurpriseId) => {
      if (foundSet.has(id)) return;
      foundSet.add(id); setFound(new Set(foundSet));
      const text = words.surprise[id](foundSet.size);
      say(foundSet.size === 3 ? `${text} ${words.allThree}` : text, 'surprise');
      sound.current?.play(id === 'dog' ? 'bark' : 'surprise');
    };
    discoverRef.current = discover;
    let lowered = false, acc = 0, accFrames = 0, low = Infinity, ready = 0;
    const keys = new Set<string>();
    let pointer: { id: number; x: number; y: number; dx: number; dy: number } | null = null;

    const listeners: [EventTarget, { type: string; fn: EventListener }][] = [];
    const on = (t: EventTarget, type: string, fn: (e: never) => void) => { t.addEventListener(type, fn as EventListener); listeners.push([t, { type, fn: fn as EventListener }]); };

    const fail = () => { if (failed || gone) return; failed = true; stop(); onFail(); };
    const setCardId = (id: TownPlaceId | null) => { cardId = id; setCard(id); };
    const releaseInput = () => { keys.clear(); pointer = null; };

    try { scene = create(el, { calm, small }); } catch { fail(); return; }
    setStep(2);
    scene.resize(el.clientWidth || innerWidth, el.clientHeight || innerHeight);

    function stop() {
      gone = true; cancelAnimationFrame(raf);
      for (const [t, f] of listeners) t.removeEventListener(f.type, f.fn);
      scene?.dispose(); scene = null;
    }
    cmd.current = {
      closeCard: () => setCardId(null),
      openChat: () => { setCardId(null); setEnd(false); setChat(true); },
      // closing the chat shows the card of the place the scooter is standing at, if it arrived while the chat was open
      closeChat: () => { setChat(false); const here = placeAt(rider); if (here && rider.path.length === 0 && !puzzleOpen.current) setCardId(here); },
      ride: id => { setEnd(false); setChat(false); if (rider.target === id) return; /* already on the way there: keep riding */ rider = rideTo(rider, id); arrived = null; setCardId(null); say(words.onTheWay(place(id).name)); },
    };

    const frame = (now: number) => {
      if (gone) return;
      raf = requestAnimationFrame(frame);
      const raw = last ? (now - last) / 1000 : 0.016, dt = Math.min(raw, 0.05); last = now;
      if (puzzleOpen.current || document.hidden) return; // the town rests while the puzzle is open; those frames never count as slow
      const advice = watch(raw);
      msgs.current.tick(dt); if (msgs.current.current() !== shownText) { shownText = msgs.current.current(); setMessage(shownText); }
      if (advice === 'lower') { scene!.lowerQuality(); lowered = true; } else if (advice === 'offer-list') setSlow(true);
      if (import.meta.env.VITE_SHOW_FPS === '1') {
        acc += raw; accFrames++;
        if (acc >= 0.5) { const now = accFrames / acc; if (drawn && performance.now() - began > (ready + 1) * 1000) low = Math.min(low, now); /* the first second after the controls appear is loading, not riding */ setFps({ now, low: low === Infinity ? now : low, ready, lowered, calls: scene!.stats().calls }); acc = 0; accFrames = 0; }
      }
      try {
        let forward: -1 | 0 | 1 = 0, turn: -1 | 0 | 1 = 0;
        for (const k of keys) { const v = KEYS[k]; if (v) { forward = Math.max(-1, Math.min(1, forward + v[0])) as -1 | 0 | 1; turn = Math.max(-1, Math.min(1, turn + v[1])) as -1 | 0 | 1; } }
        const input: RideInput = { forward, turn, drag: pointer && Math.hypot(pointer.dx, pointer.dy) >= TAP ? { dx: pointer.dx, dy: pointer.dy } : null, cameraYaw: scene!.cameraYaw() };
        rider = stepRider(rider, input, dt);
        if (root.current) { const at = `${rider.x.toFixed(1)},${rider.z.toFixed(1)},${rider.heading.toFixed(2)}`; if (root.current.dataset.rider !== at) root.current.dataset.rider = at; } // where the scooter is, for the checks that steer it
        const surprise = findSurprise(rider, foundSet); if (surprise) discover(surprise);
        const heading = rider.target ?? null; if (heading !== shownTarget) { shownTarget = heading; setTarget(heading); }
        if (forward || turn || input.drag) { setEnd(false); setChat(false); }
        if (cardId && (forward || turn || input.drag)) setCardId(null); // as soon as the visitor steers, the card goes
        const here = placeAt(rider);
        if (here && here !== arrived && rider.path.length === 0) {
          arrived = here;
          if (!woken.has(here)) {
            woken.add(here); setAwake(new Set(woken));
            const all = woken.size === IDS.length;
            say(all ? words.allAwake : words.awake(place(here).name));
            sound.current?.play(all ? 'allAwake' : 'wake');
            if (all) { partyOn = true; setParty(true); shower(); }
          } else say(words.youAreAt(place(here).name));
          lastPlace.current = here; if (!chatOpen.current) setCardId(here); // with the chat open the card waits until the chat is closed
        } else if (!here) arrived = null;
        if (cardId && here !== cardId) setCardId(null); // riding away closes the card
        scene!.draw({ rider, awake: woken, card: cardId ?? (chatOpen.current && rider.path.length === 0 ? here : null), found: foundSet, party: partyOn, shower: showerCount.current }, dt);
        if (!drawn) { drawn = true; ready = (performance.now() - began) / 1000; setStep(3); }
      } catch { fail(); }
    };
    raf = requestAnimationFrame(frame);

    on(window, 'keydown', (e: KeyboardEvent) => {
      if (puzzleOpen.current) return;
      if (e.key === 'Escape') { setEnd(false); if (chatOpen.current) cmd.current.closeChat(); else setCardId(null); return; }
      if (e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return; // typing never steers
      if (KEYS[e.key]) { keys.add(e.key); if (e.key.startsWith('Arrow')) e.preventDefault(); }
    });
    on(window, 'keyup', (e: KeyboardEvent) => keys.delete(e.key));
    on(window, 'blur', releaseInput);
    on(document, 'visibilitychange', releaseInput);
    on(window, 'resize', () => { releaseInput(); scene?.resize(el.clientWidth, el.clientHeight); });
    on(el, 'webglcontextlost', (e: Event) => { e.preventDefault(); fail(); });
    on(el, 'pointerdown', (e: PointerEvent) => {
      if (pointer) return; // a second finger is ignored
      pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
      try { el.setPointerCapture(e.pointerId); } catch { /* not supported */ }
    });
    on(el, 'pointermove', (e: PointerEvent) => { if (pointer && pointer.id === e.pointerId) { pointer.dx = e.clientX - pointer.x; pointer.dy = e.clientY - pointer.y; } });
    const lift = (e: PointerEvent) => {
      if (!pointer || pointer.id !== e.pointerId) return;
      const tap = e.type === 'pointerup' && Math.hypot(pointer.dx, pointer.dy) < TAP;
      const at = { x: pointer.x, y: pointer.y };
      pointer = null;
      if (tap) { const id = scene?.pick(at.x, at.y); if (id === 'chip') cmd.current.openChat(); else if (id === 'kite') discover('kite'); else if (id) cmd.current.ride(id); }
    };
    on(el, 'pointerup', lift); on(el, 'pointercancel', lift); on(el, 'lostpointercapture', lift);

    return () => { if (!gone) stop(); };
  }, [calm, create, onFail]);

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (typeof d.showModal === 'function') { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
  }, [puzzle]);
  // on a short screen the form scrolls; its lower edge fades while there is more below (as on the cards)
  useEffect(() => {
    const el = writeBody.current;
    if (!el || !wrote) return;
    const fade = () => el.style.setProperty('--fade-bottom', el.scrollHeight - el.clientHeight > 1 && el.scrollTop < el.scrollHeight - el.clientHeight - 1 ? '2rem' : '0px');
    fade();
    el.addEventListener('scroll', fade, { passive: true }); window.addEventListener('resize', fade);
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(fade) : null; ro?.observe(el);
    return () => { el.removeEventListener('scroll', fade); window.removeEventListener('resize', fade); ro?.disconnect(); };
  }, [wrote, writing]);
  useEffect(() => {
    const d = writeDialog.current;
    if (!d || !writing) return;
    if (typeof d.showModal === 'function') { if (!d.open) d.showModal(); } else d.setAttribute('open', '');
  }, [writing]);

  // The end sign appears once, after the ninth place is awake and nothing else is open.
  useEffect(() => {
    if (end) endHead.current?.focus();
    else if (wasEnd.current) root.current?.querySelector<HTMLElement>(`[data-place="${lastPlace.current}"]`)?.focus();
    wasEnd.current = end;
  }, [end]);
  useEffect(() => {
    if (!chat && wasChat.current) root.current?.querySelector<HTMLElement>('[data-chip]')?.focus();
    wasChat.current = chat;
  }, [chat]);
  const all = awake.size === IDS.length;
  useEffect(() => { if (all && !endSeen.current && !card && !puzzle && !writing && !chat) { endSeen.current = true; showerCount.current++; setEnd(true); } }, [all, card, puzzle, writing, chat]);

  const n = awake.size;
  return (
    <div className={`town${card || chat ? ' has-card' : ''}`} ref={root} tabIndex={-1} role="dialog" aria-modal="true" aria-label={`${person.name}'s town`}>
      <canvas ref={canvas} className="town-canvas" aria-hidden="true" />
      {step >= 3 && <div className="town-top">
        <span className="town-name">{person.name}</span>
        <span className="town-count"><span aria-hidden="true">{n} of {IDS.length}<span className="long"> awake</span></span><span className="sr-only">{words.count(n, IDS.length)}</span></span>
        {soundOk && (
          <button className="button light sound-button" aria-label={soundOn ? words.soundOn : words.soundOff} onClick={toggleSound}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" width="22" height="22"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />{soundOn ? <path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /> : <path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />}</svg>
          </button>
        )}
        <button className="button light" aria-label={words.readList} onClick={() => onClose('experience')}><span aria-hidden="true" className="rl-long">{words.readList}</span><span aria-hidden="true" className="rl-short">List</span></button>
      </div>}
      <p className={`town-tip${tipGone || end ? ' gone' : ''}`} aria-hidden="true">{message}</p>
      <div className="sr-only" role="status" aria-live="polite">{message}</div>
      {card && <Card id={card} onClose={() => { cmd.current.closeCard(); root.current?.querySelector<HTMLElement>(`[data-place="${card}"]`)?.focus(); }} onSeeAll={() => onClose('experience')} onPuzzle={() => setPuzzle(true)} onWrite={() => { setWrote(true); setWriting(true); }} />}
      {chat && <Chat lines={lines} touch={coarse} onAsk={q => setLines(l => ask(l, q))} onRide={id => cmd.current.ride(id)} onClose={() => cmd.current.closeChat()} />}
      {step >= 3 && <PlaceBar awake={awake} target={target} onRide={id => cmd.current.ride(id)} onChip={() => cmd.current.openChat()} />}
      {step < 3 && <Loading step={step} onList={() => onClose('experience')} />}
      {slow && (
        <div className="town-slow" role="status">
          <p>{words.slow}</p>
          <button className="button coral" onClick={() => setSlow(false)}>{words.keepRiding}</button>
          <button className="button light" onClick={() => onClose('experience')}>{words.readList}</button>
        </div>
      )}
      {import.meta.env.VITE_SHOW_FPS === '1' && <p className="town-fps">{fps.now.toFixed(0)} fps, lowest {fps.low.toFixed(0)}, ready in {fps.ready.toFixed(1)} s, quality: {fps.lowered ? 'lowered' : 'normal'}, {fps.calls} draw calls</p>}
      {end && (
        <section className="town-end" aria-label={words.endHeading}>
          <h2 ref={endHead} tabIndex={-1}>{words.endHeading}</h2>
          <p>{words.endText}</p>
          <button className="button coral" onClick={() => { setEnd(false); cmd.current.ride('talk'); }}>{words.sayHello}</button>
          <button className="button light" onClick={() => setEnd(false)}>{words.keepRiding}</button>
        </section>
      )}
      {wrote && (
        <dialog ref={writeDialog} className="town-message" aria-label={words.writeMessage} onClose={() => setWriting(false)}>
          <div className="town-message-body" ref={writeBody}>
          <div className="town-message-head"><h2>{words.writeMessage}</h2>
          <button className="button light" onClick={() => { const d = writeDialog.current; if (d && typeof d.close === 'function') d.close(); else { d?.removeAttribute('open'); setWriting(false); } }}>{words.close}</button></div>
          <Contact send={send} />
          </div>
        </dialog>
      )}
      {puzzle && (
        <dialog ref={dialog} className="town-puzzle" aria-label={place('puzzle').name} onClose={() => setPuzzle(false)}>
          <button className="button light" onClick={() => dialog.current?.close()}>{words.close}</button>
          <Puzzle />
        </dialog>
      )}
    </div>
  );
}
