import '@fontsource/overpass/latin-400.css';
import '@fontsource/overpass/latin-600.css';
import '@fontsource/overpass/latin-800.css';
import '@fontsource/overpass/latin-900.css';
import './styles.css';
import { hydrateRoot, createRoot } from 'react-dom/client';
import App from './App';
import { countVisits } from './visits';

const root = document.getElementById('root')!;
if (root.hasChildNodes()) hydrateRoot(root, <App />);
else createRoot(root).render(<App />);

// Count the visit once the browser is idle, so the first screen is never slowed down.
const idle = (fn: () => void) => ('requestIdleCallback' in window ? window.requestIdleCallback(fn, { timeout: 5000 }) : setTimeout(fn, 2000));
idle(() => countVisits());
