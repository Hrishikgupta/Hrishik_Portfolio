import { jobs, places } from '../facts';
import { Panel } from './Panel';

const place = places.find(p => p.id === 'experience')!;
const current = jobs.slice(0, 2);
const earlier = jobs.slice(2);

export function Experience() {
  return (
    <Panel id="experience" tone="green" className="experience">
      <img className="strip" src={`${import.meta.env.BASE_URL}places/experience.webp`} alt="" width={960} height={720} loading="lazy" decoding="async" />
      <h2>{place.name}</h2>
      <p className="question">{place.question}</p>
      <div className="jobs">
        <div className="jobs-main">
          {current.map(j => (
            <article className="job big" key={j.title + j.dates}>
              <h3>{j.title}</h3>
              <p className="where"><span>{j.company}</span><span className="sep">, </span><span className="dates">{j.dates}</span></p>
              {j.title === 'Catalog Lead' && <p className="job-result"><strong>{place.result}</strong></p>}
              {j.points.length > 0 && <ul>{j.points.map(t => <li key={t}>{t}</li>)}</ul>}
            </article>
          ))}
        </div>
        <div className="jobs-earlier">
          {earlier.map(j => (
            <article className="job" key={j.title + j.dates}>
              <h3>{j.title}</h3>
              <p className="where"><span>{j.company}</span><span className="sep">, </span><span className="dates">{j.dates}</span></p>
              <ul>{j.points.map(t => <li key={t}>{t}</li>)}</ul>
            </article>
          ))}
        </div>
      </div>
    </Panel>
  );
}
