import { person, resumeUrl } from '../facts';

export function TopBar() {
  return (
    <header className="topbar">
      <a className="who" href="#top">{person.name}</a>
      <nav aria-label="Main">
        <a href="#clayworks">Projects</a>
        <a className="wide-only" href="#experience">Experience</a>
        <a className="wide-only" href="#puzzle">Puzzle</a>
        <a href={resumeUrl} target="_blank" rel="noopener">Resume</a>
        <a className="button coral" href="#talk">Let's talk</a>
      </nav>
    </header>
  );
}
