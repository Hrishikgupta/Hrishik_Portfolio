import { useEffect, useRef, useState } from 'react';
import { places } from '../../facts';
import type { TownPlaceId } from '../layout';
import { words } from '../words';
import { answer, SUGGESTED } from './answers';

export interface Line { from: 'you' | 'chip'; text: string; ride?: TownPlaceId }
const MAX = 160;
const name = (id: TownPlaceId) => places.find(p => p.id === id)!.name;

/** What Chip says, and what is asked. Kept by the town while it is open, so the talk is still there when the panel opens again. */
export function ask(lines: Line[], question: string): Line[] {
  const q = question.trim().slice(0, MAX);
  if (!q) return lines;
  const a = answer(q);
  return [...lines, { from: 'you', text: q }, { from: 'chip', text: a.text, ride: a.ride }];
}

interface Props { lines: Line[]; onAsk: (q: string) => void; onRide: (id: TownPlaceId) => void; onClose: () => void; touch: boolean }

export function Chat({ lines, onAsk, onRide, onClose, touch }: Props) {
  const [text, setText] = useState('');
  const heading = useRef<HTMLHeadingElement>(null), input = useRef<HTMLInputElement>(null), log = useRef<HTMLDivElement>(null), lastQuestion = useRef<HTMLDivElement>(null);
  useEffect(() => { (touch ? heading.current : input.current)?.focus(); }, [touch]);
  // after an answer, the visitor's own question is at the top of the log and the answer starts right below it
  useEffect(() => {
    const el = log.current, q = lastQuestion.current;
    if (el && q) el.scrollTop = q.offsetTop;
  }, [lines.length]);

  const asked = new Set(lines.filter(l => l.from === 'you').map(l => l.text));
  const left = SUGGESTED.filter(q => !asked.has(q));
  const lastYou = lines.map(l => l.from).lastIndexOf('you');
  const submit = (q: string) => { if (q.trim()) { onAsk(q); setText(''); } };
  return (
    <section className={`town-card town-chat${lines.length ? " asked" : ""}`} aria-label={words.chipHeading}>
      <div className="chat-head">
        <h2 ref={heading} tabIndex={-1}>{words.chipHeading}</h2>
        <button className="button light" onClick={onClose}>{words.close}</button>
      </div>
      <div className="chat-log" ref={log} role="log" aria-live="polite">
        <p className="bubble chip">{words.chipFirst}</p>
        {lines.map((l, i) => (
          <div key={i} ref={i === lastYou ? lastQuestion : undefined} className={`bubble-row ${l.from}`}>
            <p className={`bubble ${l.from}`}>{l.text}</p>
            {l.ride && <button className="button coral" onClick={() => onRide(l.ride!)}>{words.rideTo(name(l.ride))}</button>}
          </div>
        ))}
      </div>
      {left.length > 0 && <div className="chat-suggest">{left.map(q => <button key={q} className="button light" onClick={() => submit(q)}>{q}</button>)}</div>}
      <form onSubmit={e => { e.preventDefault(); submit(text); }}>
        <div className="chat-row">
          <input ref={input} value={text} maxLength={MAX} autoComplete="off" enterKeyHint="send" aria-label={words.chipLabel} placeholder={words.chipLabel} onChange={e => setText(e.target.value)} />
          <button className="button coral" type="submit">{words.chipSend}</button>
        </div>
      </form>
      {lines.length === 0 && <p className="small">{words.chipSmall}</p>}
    </section>
  );
}
