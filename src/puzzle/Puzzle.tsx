import { useEffect, useMemo, useRef, useState } from 'react';
import type { KeyboardEvent, MouseEvent } from 'react';
import { puzzleText } from '../facts';
import { COLS, ROWS, FIRST_SEED, START_CARTS, makeTown, averageWalk, bestThree, cornerXY } from './logic';

const U = 60, MG = 38;
const TALL_BELOW = 520; // px; keep in step with `@container (max-width: 519.98px)` in styles.css
const ROOF = ['#d9512f', '#0f7175', '#c43d57', '#3b5a8c'];
const START_MSG = 'Tap a street corner to move the nearest cart there.';

function Cart({ x, y, best }: { x: number; y: number; best?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cy="17" rx="21" ry="5" fill="#0b2f3a" opacity=".35" />
      <path d="M-15-4h30v15h-30z" fill="#fff" /><path d="M4-4h11v15H4z" fill="#e3ded0" />
      <path d="M-20-19h40l3 13H-23z" fill={best ? '#0f7175' : '#ff6a47'} /><path d="M-7-19H3l1 13H-8z" fill="#fff" />
      <circle cx="-8" cy="13" r="5" fill="#0b2f3a" /><circle cx="8" cy="13" r="5" fill="#0b2f3a" />
    </g>
  );
}

export function Puzzle() {
  const [seed, setSeed] = useState(FIRST_SEED);
  const [carts, setCarts] = useState<number[]>(START_CARTS);
  const [cursor, setCursor] = useState(34);
  const [focused, setFocused] = useState(false);
  const [shown, setShown] = useState(false);
  const [win, setWin] = useState<number[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(START_MSG);
  const [tall, setTall] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const cache = useRef<{ seed: number; win: number[] } | null>(null);
  const timer = useRef<number | undefined>(undefined);

  const town = useMemo(() => makeTown(seed), [seed]);
  const D = town.distances;

  // The map turns upright when narrower than 520px.
  useEffect(() => {
    const el = boxRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    // Must agree with the container query in styles.css (the same width, measured on the same box).
    const ro = new ResizeObserver(() => { const w = el.getBoundingClientRect().width; setTall(w > 0 && w < TALL_BELOW); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  const xy = (x: number, y: number): [number, number] => (tall ? [MG + y * U, MG + x * U] : [MG + x * U, MG + y * U]);
  const W = MG * 2 + U * (tall ? ROWS - 1 : COLS - 1);
  const H = MG * 2 + U * (tall ? COLS - 1 : ROWS - 1);
  const cxy = (k: number) => xy(...cornerXY(k));

  function put(k: number) {
    // A cart moved while the answer is pending: drop that answer so the message matches the carts.
    window.clearTimeout(timer.current); setBusy(false);
    setShown(false);
    const at = carts.indexOf(k);
    if (at >= 0) {
      setCarts(carts.filter(c => c !== k));
      setMsg('Cart picked up. Tap a corner to put it down.');
      return;
    }
    let next = carts;
    if (carts.length > 2) {
      const [cx, cy] = cornerXY(k);
      const dist = (a: number) => { const [ax, ay] = cornerXY(a); return Math.abs(ax - cx) + Math.abs(ay - cy); };
      const nearest = carts.reduce((a, b) => (dist(b) < dist(a) ? b : a));
      next = carts.filter(c => c !== nearest);
    }
    next = [...next, k];
    setCarts(next);
    setMsg(next.length < 3 ? `${3 - next.length} more to place.` : 'Keep moving carts, or see the best answer.');
  }

  function onClick(e: MouseEvent<SVGSVGElement>) {
    const r = e.currentTarget.getBoundingClientRect();
    if (r.width === 0) return;
    const vx = ((e.clientX - r.left) / r.width) * W, vy = ((e.clientY - r.top) / r.height) * H;
    let a = Math.round((vx - MG) / U), b = Math.round((vy - MG) / U);
    if (tall) [a, b] = [b, a];
    if (a < 0 || b < 0 || a >= COLS || b >= ROWS) return;
    const k = b * COLS + a;
    setCursor(k);
    put(k);
  }

  function onKeyDown(e: KeyboardEvent<SVGSVGElement>) {
    const dirs: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    let d = dirs[e.key];
    if (d) {
      e.preventDefault();
      if (tall) d = [d[1], d[0]];
      const [cx, cy] = cornerXY(cursor);
      setCursor(Math.max(0, Math.min(ROWS - 1, cy + d[1])) * COLS + Math.max(0, Math.min(COLS - 1, cx + d[0])));
      setFocused(true);
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      put(cursor);
    } // Tab and everything else are left alone, so focus can always leave the map.
  }

  function showBest() {
    if (carts.length < 3) { setMsg('Place all three carts first.'); return; }
    if (busy) return;
    setBusy(true);
    setMsg('Working out the best answer…');
    // Let the page repaint first; the search is only run the first time it is needed.
    timer.current = window.setTimeout(() => {
      if (!cache.current || cache.current.seed !== seed) cache.current = { seed, win: bestThree(D) };
      const w = cache.current.win;
      const diff = averageWalk(D, carts)! - averageWalk(D, w)!;
      setWin(w); setShown(true); setBusy(false);
      setMsg(diff < 0.005 ? 'You found the best answer. Nicely done.' : `The green carts show the best spots. You were ${diff < 0.05 ? 'less than 0.1' : diff.toFixed(1)} minutes away.`);
    }, 20);
  }

  function tryAgain() { window.clearTimeout(timer.current); setBusy(false); setCarts(START_CARTS); setShown(false); setMsg('Carts are back at the start.'); }
  function newTown() { window.clearTimeout(timer.current); setBusy(false); setSeed(s => s + 1); setCarts(START_CARTS); setShown(false); setWin(null); setMsg('A new town. Where would the carts help most?'); }

  const showing = shown && win ? win : null;
  const lines = showing ?? carts;
  const you = averageWalk(D, carts);
  const bestScore = showing ? averageWalk(D, showing)! : null;
  const [fx, fy] = cxy(cursor);

  return (
    <div className="game">
      <div className="game-map" ref={boxRef}>
        <svg
          ref={svgRef} viewBox={`0 0 ${W} ${H}`} tabIndex={0} role="application"
          aria-label="Town map. Arrow keys move between street corners. Enter places or picks up a cart."
          onClick={onClick} onKeyDown={onKeyDown} onFocus={e => setFocused(e.currentTarget.matches(':focus-visible'))} onBlur={() => setFocused(false)}
        >
          <rect width={W} height={H} fill="#5a667b" />
          {Array.from({ length: 63 }, (_, b) => {
            const [px, py] = xy(b % 9, Math.floor(b / 9)); const park = town.parks.includes(b);
            return (
              <g key={b}>
                <rect x={px + 7} y={py + 7} width="46" height="46" rx="5" fill={park ? '#4f9e62' : '#b9d6a8'} />
                {park && [[20, 22], [38, 20], [30, 38]].map(([tx, ty], i) => <circle key={i} cx={px + tx} cy={py + ty} r="8" fill="#2f7d4c" />)}
              </g>
            );
          })}
          {lines.length > 0 && town.homes.map((h, i) => {
            const c = lines.reduce((a, b) => (D[b][i] < D[a][i] ? b : a));
            const [cx, cy] = cornerXY(c);
            const [ax, ay] = xy(h[0], h[1]), [bx, by] = xy(cx, h[1]), [dx, dy] = xy(cx, cy);
            return <path key={i} d={`M${ax} ${ay}L${bx} ${by}L${dx} ${dy}`} fill="none" stroke={showing ? '#0f7175' : '#ff6a47'} strokeWidth="2.5" opacity=".6" />;
          })}
          {Array.from({ length: COLS * ROWS }, (_, k) => { const [px, py] = cxy(k); return <circle key={k} cx={px} cy={py} r="4" fill="#ffcf4d" />; })}
          {town.homes.map((h, i) => {
            const [px, py] = xy(h[0], h[1]);
            return <g key={i} transform={`translate(${px} ${py})`}><path d="M-7-1h14v9h-14z" fill="#fff" /><path d="M-9 0L0-9L9 0z" fill={ROOF[i % 4]} /></g>;
          })}
          {carts.map(k => { const [px, py] = cxy(k); return <Cart key={k} x={px} y={py} />; })}
          {showing && showing.filter(k => !carts.includes(k)).map(k => { const [px, py] = cxy(k); return <Cart key={`b${k}`} x={px} y={py} best />; })}
          {focused && <circle cx={fx} cy={fy} r="26" fill="none" stroke="#0b2f3a" strokeWidth="6" />}
          {focused && <circle cx={fx} cy={fy} r="26" fill="none" stroke="#ffcf4d" strokeWidth="3" />}
        </svg>
        <p className="sr-only" aria-live="polite">Corner {cursor}</p>
      </div>
      <div className="game-side">
        <div className="score">
          <div><strong>{you === null ? '–' : you.toFixed(1)}</strong><span>minutes, your average walk</span></div>
          <div className="best"><strong>{bestScore === null ? '?' : bestScore.toFixed(1)}</strong><span>minutes, the best possible</span></div>
        </div>
        <p className="game-msg" role="status">{msg}</p>
        <div className="row">
          <button type="button" className="button coral" onClick={showBest} disabled={busy}>{busy ? 'Working…' : 'Show the best'}</button>
          <button type="button" className="button" onClick={tryAgain}>Try again</button>
          <button type="button" className="button" onClick={newTown}>New town</button>
        </div>
        <p className="game-note">{puzzleText.speed}</p>
        {puzzleText.explain.map(t => <p className="game-note" key={t}>{t}</p>)}
        <p className="game-note">{puzzleText.label}</p>
      </div>
    </div>
  );
}
