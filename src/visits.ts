// Counts visits with Cloudflare Web Analytics (no cookies), only on the live address.
// The token below is public by design: it only says where to send the counts, and it ships in the page for anyone to read.
const LIVE_HOST = 'hrishikgupta.github.io';
const BEACON = 'https://static.cloudflareinsights.com/beacon.min.js';
// `spa: false` so that opening the town (a change inside the same page) is not counted as another visit.
const SETTINGS = JSON.stringify({ token: 'dbccace534184a99b4e2c9bf9db73851', spa: false });

const done = new WeakSet<object>();

export function countVisits(host: string = location.hostname, doc: Document = document): void {
  try {
    if (host !== LIVE_HOST || done.has(doc)) return;
    done.add(doc);
    const script = doc.createElement('script');
    script.type = 'module'; script.src = BEACON; script.setAttribute('data-cf-beacon', SETTINGS);
    script.addEventListener('error', () => script.remove()); // blocked by the browser or an ad blocker: leave the page as it was
    doc.head.appendChild(script);
  } catch { /* counting must never break the page */ }
}
