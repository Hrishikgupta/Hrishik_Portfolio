import { words } from './words';

/** The loading view. It is part of the page's own code, so it appears at once, before the town has downloaded. */
export function Loading({ step, onList }: { step: number; onList: () => void }) {
  const tall = typeof matchMedia === 'function' && matchMedia('(max-width: 699px)').matches;
  const picture = `${import.meta.env.BASE_URL}${tall ? 'town-dusk-tall.webp' : 'town-dusk-wide.webp'}`;
  return (
    <div className="town-loading" role="status" style={{ backgroundImage: `url(${picture})` }}>
      <p>{words.getting}</p>
      <progress max={3} value={step} aria-label={words.getting} />
      <p className="steps">{words.steps.map((s, i) => <span key={s} className={i < step ? 'done' : ''}>{s}</span>)}</p>
      <button className="button light" autoFocus onClick={onList}>{words.readList}</button>
    </div>
  );
}
