import { useEffect, useId, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { person } from '../facts';
import type { Message } from '../contact/send';

type Status = 'idle' | 'sending' | 'sent' | 'failed' | 'slow';
type Field = 'name' | 'email' | 'message';

const EMPTY: Message = { name: '', email: '', company: '', message: '' };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function check(v: Message): Partial<Record<Field, string>> {
  const e: Partial<Record<Field, string>> = {};
  if (v.name.trim() === '') e.name = 'Please enter your name.';
  if (!EMAIL.test(v.email.trim())) e.email = 'Please enter a valid email address.';
  if (v.message.trim() === '') e.message = 'Please write a message.';
  return e;
}

const SLOW_AFTER_MS = 15000;

export function Contact({ send }: { send: (m: Message) => Promise<void> }) {
  const [v, setV] = useState<Message>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [status, setStatus] = useState<Status>('idle');
  const sending = useRef(false);
  const latest = useRef(v);       // what is in the fields right now
  latest.current = v;
  const attempt = useRef(0);      // which send is the current one
  const slowTimer = useRef<number | undefined>(undefined);
  const uid = useId();
  const refs = { name: useRef<HTMLInputElement>(null), email: useRef<HTMLInputElement>(null), message: useRef<HTMLTextAreaElement>(null) };
  useEffect(() => () => window.clearTimeout(slowTimer.current), []);

  const readOnly = status === 'sending';
  const set = (k: keyof Message) => (e: { target: { value: string } }) => {
    const next = { ...v, [k]: e.target.value };
    setV(next);
    if (k !== 'company' && errors[k]) {
      if (!check(next)[k]) setErrors(({ [k]: _gone, ...rest }) => rest); // this field is fine now
    }
    if (status === 'sent' || status === 'failed' || status === 'slow') setStatus('idle'); // an old result no longer describes this text
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (sending.current) return; // a second click while sending does nothing
    const found = check(v);
    setErrors(found);
    const first = (['name', 'email', 'message'] as Field[]).find(f => found[f]);
    if (first) { refs[first].current?.focus(); return; }
    sending.current = true;
    const mine = ++attempt.current;
    setStatus('sending');
    const payload: Message = { name: v.name.trim(), email: v.email.trim(), company: v.company.trim(), message: v.message.trim() };
    const sameAsSent = () => (Object.keys(v) as (keyof Message)[]).every(k => latest.current[k].trim() === payload[k]);
    // No answer after 15 seconds: unlock the form and keep the text.
    slowTimer.current = window.setTimeout(() => {
      if (attempt.current !== mine) return;
      sending.current = false;
      setStatus('slow');
    }, SLOW_AFTER_MS);
    try {
      await send(payload);
      window.clearTimeout(slowTimer.current);
      if (attempt.current === mine) {
        if (sending.current || sameAsSent()) { setV(EMPTY); setStatus('sent'); } // never wipe text typed since the timeout
        sending.current = false;
      }
    } catch {
      window.clearTimeout(slowTimer.current);
      if (attempt.current === mine && sending.current) { setStatus('failed'); sending.current = false; } // everything typed stays where it is
    }
  }

  const err = (f: Field) => errors[f] ? { 'aria-invalid': true as const, 'aria-describedby': `${uid}-${f}-err` } : {};
  const errText = (f: Field) => errors[f] && <p className="field-error" id={`${uid}-${f}-err`}>{errors[f]}</p>;

  return (
    <form className="contact-form" onSubmit={onSubmit} noValidate>
      <div className="field">
        <label htmlFor={`${uid}-name`}>Your name</label>
        <input id={`${uid}-name`} ref={refs.name} type="text" autoComplete="name" value={v.name} readOnly={readOnly} onChange={set('name')} {...err('name')} />
        {errText('name')}
      </div>
      <div className="field">
        <label htmlFor={`${uid}-email`}>Email</label>
        <input id={`${uid}-email`} ref={refs.email} type="email" autoComplete="email" value={v.email} readOnly={readOnly} onChange={set('email')} {...err('email')} />
        {errText('email')}
      </div>
      <div className="field wide">
        <label htmlFor={`${uid}-company`}>Company or role (optional)</label>
        <input id={`${uid}-company`} type="text" autoComplete="organization" value={v.company} readOnly={readOnly} onChange={set('company')} />
      </div>
      <div className="field wide">
        <label htmlFor={`${uid}-message`}>Message</label>
        <textarea id={`${uid}-message`} ref={refs.message} rows={5} value={v.message} readOnly={readOnly} onChange={set('message')} {...err('message')} />
        {errText('message')}
      </div>
      <div className="form-actions wide">
        <button type="submit" className="button coral big" disabled={status === 'sending'} aria-disabled={status === 'sending'}>{status === 'sending' ? 'Sending…' : 'Send message'}</button>
        <div className="form-status" role="status">
          {status === 'sent' && <p className="ok">Thank you. Your message is on its way.</p>}
        </div>
        {status === 'failed' && <p className="form-fail" role="alert">{`That did not send. Please email me at ${person.email}.`}</p>}
        {status === 'slow' && <p className="form-fail" role="alert">{`This is taking too long. Your message may not have been sent. Please email me at ${person.email}.`}</p>}
      </div>
    </form>
  );
}
