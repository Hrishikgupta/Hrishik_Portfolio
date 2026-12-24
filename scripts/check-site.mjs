// Whole-site checks. Serves dist with Vite's preview server and drives Microsoft Edge.
// Checks run one after another. Every request to EmailJS is blocked, so no real message can be sent.
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { readFile, readdir, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const BASE = 'http://localhost:4173/Hrishik_Portfolio/';
const results = [];

async function check(name, fn) {
  try {
    const detail = await fn();
    results.push(true);
    console.log(`PASS ${name}: ${detail ?? 'ok'}`);
  } catch (e) {
    results.push(false);
    console.log(`FAIL ${name}: ${e instanceof Error ? e.message : e}`);
  }
}
const fail = msg => { throw new Error(msg); };

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p); else yield p;
  }
}

// Scroll through the whole page so lazy pictures load, then come back to the top.
async function scrollThrough(page) {
  await page.evaluate(async () => {
    const h = document.documentElement.scrollHeight;
    for (let y = 0; y < h; y += 300) { window.scrollTo({ top: y, behavior: 'instant' }); await new Promise(r => setTimeout(r, 70)); }
    window.scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(700);
}

async function newContext(browser, opts = {}) {
  const ctx = await browser.newContext(opts);
  await ctx.route(/emailjs\.com/, r => r.abort()); // never send a real message
  return ctx;
}

const overflow = page => page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: window.innerWidth }));

let server, browser;
try {
  // 0. Static scan of dist (no browser needed)
  await check('dist contents', async () => {
    const bad = [
      [/\+\d{1,3}[\s-]?\d{5,}|(?<![\d.])[6-9]\d{9}(?!\d)|\(\d{3}\)\s?\d{3}[-\s]\d{4}|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b/, 'phone number'],
      [/workers\.dev/, 'workers.dev'],
      [/Hire me/, '"Hire me"'],
      [/[A-Za-z]:[\\/](?:Users|ClayworksProjects|Claude Works)|\/Users\/|ClayworksProjects/, 'file path from this computer'],
    ];
    let scanned = 0; const hits = [];
    for await (const f of walk(path.resolve('dist'))) {
      if (!/\.(html|js|css|svg|json|txt|map)$/.test(f)) continue;
      const text = await readFile(f, 'utf8'); scanned++;
      for (const [re, label] of bad) if (re.test(text)) hits.push(`${label} in ${path.relative('dist', f)}`);
    }
    if (hits.length) fail(hits.join('; '));
    return `${scanned} text files scanned, none contain a phone number, workers.dev, "Hire me" or a local path`;
  });

  // Sharing preview: the tags are in the built page, and share.jpg is in dist at 1200x630 and under 200 KB
  await check('sharing preview: tags in the built page, share.jpg is 1200x630 and under 200 KB', async () => {
    const html = await readFile('dist/index.html', 'utf8'), site = 'https://hrishikgupta.github.io/Hrishik_Portfolio/';
    const need = [`<meta property="og:url" content="${site}"`, `<meta property="og:image" content="${site}share.jpg"`, '<meta property="og:image:width" content="1200"', '<meta property="og:image:height" content="630"', '<meta property="og:image:alt" content="', '<meta name="twitter:card" content="summary_large_image"', `<link rel="canonical" href="${site}"`];
    const missing = need.filter(t => !html.includes(t)); if (missing.length) fail(`missing in dist/index.html: ${missing.join('; ')}`);
    const jpg = await readFile('dist/share.jpg').catch(() => null); if (!jpg) fail('dist/share.jpg is missing');
    if (jpg[0] !== 0xff || jpg[1] !== 0xd8) fail('share.jpg is not a JPEG');
    let i = 2, w = 0, h = 0; while (i + 9 < jpg.length) { if (jpg[i] !== 0xff) { i++; continue; } const m = jpg[i + 1]; if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { h = jpg.readUInt16BE(i + 5); w = jpg.readUInt16BE(i + 7); break; } i += 2 + jpg.readUInt16BE(i + 2); }
    if (w !== 1200 || h !== 630) fail(`share.jpg is ${w}x${h}, not 1200x630`);
    if (jpg.length > 200 * 1024) fail(`share.jpg is ${(jpg.length / 1024).toFixed(0)} KB, over 200 KB`);
    return `all tags present; share.jpg ${w}x${h}, ${(jpg.length / 1024).toFixed(0)} KB`;
  });

  server = await preview({ preview: { port: 4173, strictPort: true, open: false } });
  browser = await chromium.launch({ channel: 'msedge', headless: true });
  await mkdir('.checks', { recursive: true });

  // Visits are counted only on the live address: on the local build nothing goes to cloudflareinsights.com
  await check('no visit counting on the local build: no request to cloudflareinsights.com, no beacon script', async () => {
    const ctx = await newContext(browser, { viewport: { width: 1280, height: 800 } });
    try {
      const page = await ctx.newPage(), seen = []; page.on('request', r => { if (/cloudflareinsights\.com/.test(r.url())) seen.push(r.url()); });
      await page.goto(BASE); await page.waitForTimeout(7000); // the count would start when the browser is idle, at most about 5 s after load
      if (seen.length) fail(`${seen.length} request(s) to ${seen[0]}`);
      if (await page.locator('script[data-cf-beacon]').count()) fail('a beacon script is on the page');
      return 'nothing sent, no beacon script';
    } finally { await ctx.close(); }
  });

  // The resume: the link answers, and the file is the approved PDF, unchanged
  await check('Resume link: answers 200, is a PDF, 141044 bytes, opens in a new tab', async () => {
    const ctx = await newContext(browser, { viewport: { width: 1280, height: 800 } });
    try {
      const page = await ctx.newPage(); await page.goto(BASE);
      const link = page.getByRole('link', { name: 'Resume' });
      const [href, target, rel] = [await link.getAttribute('href'), await link.getAttribute('target'), await link.getAttribute('rel')];
      if (target !== '_blank' || !/noopener/.test(rel ?? '')) fail(`the link has target "${target}" and rel "${rel}"`);
      const res = await fetch(new URL(href, BASE));
      if (res.status !== 200) fail(`the Resume link answers ${res.status}`);
      const bytes = Buffer.from(await res.arrayBuffer());
      if (bytes.subarray(0, 4).toString('latin1') !== '%PDF') fail('the file does not start with %PDF');
      if (bytes.length !== 141044) fail(`the file is ${bytes.length} bytes, not 141044`);
      return 'link answers 200, starts with %PDF, 141044 bytes, new tab with noopener';
    } finally { await ctx.close(); }
  });

  // The top bar, measured by its words (a Range around each link's contents), not by its boxes: neighbouring words are at least 10 px apart,
  // and every word is inside its own box and inside the bar. Boxes can shrink under their words, so boxes alone prove nothing.
  for (const w of [320, 360, 375, 390, 393, 412, 430, 480, 520, 600, 700, 768]) {
    await check(`top bar at ${w}px: words clear of each other and inside their boxes, one line, Resume at least 44 px high`, async () => {
      const ctx = await newContext(browser, { viewport: { width: w, height: 800 }, hasTouch: true, isMobile: true });
      try {
        const page = await ctx.newPage(); await page.goto(BASE); await page.waitForTimeout(500);
        const r = await page.evaluate(() => {
          const barEl = document.querySelector('.topbar'), bar = barEl.getBoundingClientRect(), cs = getComputedStyle(barEl);
          const items = [...document.querySelectorAll('.topbar a')].filter(a => a.getBoundingClientRect().width > 0).map(a => {
            const box = a.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(a); const word = range.getBoundingClientRect();
            return { name: a.textContent.trim(), box: { l: box.left, r: box.right, t: box.top, h: box.height }, word: { l: word.left, r: word.right, t: (word.top + word.bottom) / 2 } };
          }).sort((x, y) => x.word.l - y.word.l);
          return { bar: { l: bar.left, r: bar.right, il: bar.left + parseFloat(cs.paddingLeft), ir: bar.right - parseFloat(cs.paddingRight) }, items, scroll: document.documentElement.scrollWidth, w: innerWidth };
        });
        if (r.scroll > r.w) fail(`sideways scrolling (${r.scroll}px in ${r.w}px)`);
        for (const it of r.items) {
          if (it.word.l < it.box.l - 0.5 || it.word.r > it.box.r + 0.5) fail(`the words "${it.name}" spill out of their box (${it.word.l.toFixed(0)}-${it.word.r.toFixed(0)} in ${it.box.l.toFixed(0)}-${it.box.r.toFixed(0)})`);
          if (it.word.l < r.bar.l - 0.5 || it.word.r > r.bar.r + 0.5) fail(`the words "${it.name}" are outside the bar`);
          if (it.box.l < r.bar.il - 0.5 || it.box.r > r.bar.ir + 0.5) fail(`"${it.name}" ends at ${it.box.r.toFixed(0)}, past the bar's inner edge ${r.bar.ir.toFixed(0)}`);
        }
        for (let i = 1; i < r.items.length; i++) { const gap = r.items[i].word.l - r.items[i - 1].word.r; if (gap < 10) fail(`only ${gap.toFixed(0)} px between "${r.items[i - 1].name}" and "${r.items[i].name}"`); }
        if (Math.max(...r.items.map(x => x.word.t)) - Math.min(...r.items.map(x => x.word.t)) > 8) fail('the top bar wraps to more than one line');
        const resume = r.items.find(x => x.name === 'Resume'); if (!resume || resume.box.h < 44) fail(`Resume is ${resume ? resume.box.h.toFixed(0) : 'missing'} px high`);
        return `${r.items.map(x => x.name).join(', ')}; smallest gap ${Math.min(...r.items.slice(1).map((x, i) => x.word.l - r.items[i].word.r)).toFixed(0)} px`;
      } finally { await ctx.close(); }
    });
  }

  // Everywhere else on the page: no link or button whose words are wider than its box
  for (const w of [320, 393]) {
    await check(`page at ${w}px: no link or button whose words are wider than its box`, async () => {
      const ctx = await newContext(browser, { viewport: { width: w, height: 800 }, hasTouch: true, isMobile: true });
      try {
        const page = await ctx.newPage(); await page.goto(BASE); await scrollThrough(page);
        const bad = await page.evaluate(() => [...document.querySelectorAll('a, button')].flatMap(el => {
          const box = el.getBoundingClientRect(); if (box.width === 0 || box.height === 0 || getComputedStyle(el).visibility === 'hidden') return [];
          const range = document.createRange(); range.selectNodeContents(el);
          for (const q of range.getClientRects()) if (q.width > 0 && (q.left < box.left - 0.5 || q.right > box.right + 0.5)) return [`"${el.textContent.trim().slice(0, 30)}" (${el.className || el.tagName})`];
          return [];
        }));
        if (bad.length) fail(bad.slice(0, 4).join('; '));
        return 'every link and button holds its words';
      } finally { await ctx.close(); }
    });
  }

  // 1. Widths: no sideways scrolling, no console errors, no broken pictures
  for (const w of [360, 390, 768, 1280, 1920]) {
    await check(`width ${w}px`, async () => {
      const ctx = await newContext(browser, { viewport: { width: w, height: 900 } });
      try {
        const page = await ctx.newPage();
        const errors = [];
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
        page.on('pageerror', e => errors.push(String(e)));
        page.on('response', r => { if (r.status() >= 400 && !/emailjs/.test(r.url())) errors.push(`${r.status()} ${r.url()}`); });
        await page.goto(BASE); await scrollThrough(page);
        const o = await overflow(page);
        if (o.scroll > o.width) fail(`page is ${o.scroll}px wide in a ${o.width}px window (sideways scrolling)`);
        const broken = await page.evaluate(() => [...document.images].filter(i => !i.complete || i.naturalWidth === 0).map(i => i.src));
        if (broken.length) fail(`pictures not loaded: ${broken.join(', ')}`);
        if (errors.length) fail(`console errors: ${errors.join(' | ')}`);
        if (w === 390 || w === 1280) await page.screenshot({ path: `.checks/page-${w}.png`, fullPage: true });
        return `no sideways scrolling, no console errors, all pictures loaded${w === 390 || w === 1280 ? ', picture saved' : ''}`;
      } finally { await ctx.close(); }
    });
  }

  // 2. Scripts turned off
  await check('scripts off', async () => {
    const ctx = await newContext(browser, { viewport: { width: 1280, height: 900 }, javaScriptEnabled: false });
    try {
      const page = await ctx.newPage(); await page.goto(BASE);
      for (const t of ['21.8% less energy', 'thedevhrishikg@gmail.com']) {
        const vis = await page.getByText(t).first().isVisible().catch(() => false);
        if (!vis) fail(`"${t}" is not visible without scripts`);
      }
      const hidden = await page.evaluate(() => [...document.querySelectorAll('main .panel')].filter(p => getComputedStyle(p).opacity !== '1').length);
      if (hidden) fail(`${hidden} panels are see-through without scripts`);
      return 'proof line and email address are visible, no panel is hidden';
    } finally { await ctx.close(); }
  });

  // 3. Direct links land below the bar
  for (const w of [390, 1280]) {
    await check(`direct link #jarvis at ${w}px`, async () => {
      const ctx = await newContext(browser, { viewport: { width: w, height: 800 } });
      try {
        const page = await ctx.newPage(); await page.goto(`${BASE}#jarvis`); await page.waitForTimeout(1500);
        const r = await page.evaluate(() => {
          const h = document.querySelector('#jarvis h2').getBoundingClientRect();
          const barEl = document.querySelector('.topbar'), bar = barEl.getBoundingClientRect(), cs = getComputedStyle(barEl);
          return { top: h.top, bottom: h.bottom, barBottom: bar.bottom, vh: innerHeight };
        });
        if (r.top < r.barBottom) fail(`heading starts at ${Math.round(r.top)}px, under the bar that ends at ${Math.round(r.barBottom)}px`);
        if (r.bottom > r.vh) fail('heading is below the bottom of the window');
        return `heading is at ${Math.round(r.top)}px, bar ends at ${Math.round(r.barBottom)}px`;
      } finally { await ctx.close(); }
    });
  }

  // 4. 200% text size
  await check('200% text size at 640px', async () => {
    const ctx = await newContext(browser, { viewport: { width: 640, height: 900 } });
    try {
      const page = await ctx.newPage(); await page.goto(BASE);
      await page.addStyleTag({ content: 'html { font-size: 200% }' }); await scrollThrough(page);
      const o = await overflow(page);
      if (o.scroll > o.width) fail(`page is ${o.scroll}px wide in a ${o.width}px window`);
      return 'no sideways scrolling';
    } finally { await ctx.close(); }
  });

  // 5. Keyboard
  await check('keyboard (Tab)', async () => {
    const ctx = await newContext(browser, { viewport: { width: 1280, height: 900 } });
    try {
      const page = await ctx.newPage(); await page.goto(BASE); await page.waitForTimeout(500);
      const seen = [];
      for (let i = 0; i < 120; i++) {
        await page.keyboard.press('Tab');
        seen.push(await page.evaluate(() => {
          const el = document.activeElement; const cs = getComputedStyle(el);
          const label = el.getAttribute('aria-label') || el.labels?.[0]?.textContent || el.textContent || '';
          return { tag: el.tagName, role: el.getAttribute('role'), cls: el.className?.baseVal ?? el.className, label: label.trim().slice(0, 40), outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0 };
        }));
      }
      const need = {
        'top bar name': s => s.cls === 'who',
        'top bar Projects': s => s.label === 'Projects',
        'top bar Let\'s talk': s => s.label === "Let's talk" && /coral/.test(s.cls) && s.tag === 'A',
        'See my work': s => s.label === 'See my work',
        'hero second button (Let\'s talk, or Start riding when the town is offered)': s => (s.label === "Let's talk" && /light/.test(s.cls)) || s.label === 'Start riding',
        'puzzle map': s => s.role === 'application',
        'Show the best': s => s.label === 'Show the best',
        'form: name': s => s.label === 'Your name', 'form: email': s => s.label === 'Email',
        'form: company': s => s.label.startsWith('Company'), 'form: message': s => s.label === 'Message',
        'Send message': s => s.label === 'Send message',
      };
      const missing = [], noRing = [];
      for (const [n, f] of Object.entries(need)) {
        const hit = seen.filter(f);
        if (!hit.length) missing.push(n); else if (!hit.every(h => h.outline)) noRing.push(n);
      }
      if (missing.length) fail(`Tab never reached: ${missing.join(', ')}`);
      if (noRing.length) fail(`no visible focus outline on: ${noRing.join(', ')}`);
      return `Tab reached all ${Object.keys(need).length} required controls, each with a visible outline`;
    } finally { await ctx.close(); }
  });

  // 6. axe
  await check('accessibility (axe)', async () => {
    const ctx = await newContext(browser, { viewport: { width: 1280, height: 900 } });
    try {
      const page = await ctx.newPage(); await page.goto(BASE); await scrollThrough(page);
      await page.addScriptTag({ content: await readFile(require.resolve('axe-core/axe.min.js'), 'utf8') });
      const res = await page.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
      const bad = res.violations.filter(v => v.impact === 'serious' || v.impact === 'critical');
      if (bad.length) fail(bad.map(v => `${v.id} (${v.impact}, ${v.nodes.length} places, e.g. ${v.nodes[0].target.join(' ')})`).join('; '));
      return `no serious or critical problems (${res.violations.length} minor ones)`;
    } finally { await ctx.close(); }
  });

  // 7. Reduced motion
  await check('reduced motion', async () => {
    const ctx = await newContext(browser, { viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
    try {
      const page = await ctx.newPage(); await page.goto(BASE); await page.waitForTimeout(1000);
      const r = await page.evaluate(() => ({ running: document.getAnimations().filter(a => a.playState === 'running').length, scroll: getComputedStyle(document.documentElement).scrollBehavior }));
      if (r.running) fail(`${r.running} animations still running after one second`);
      if (r.scroll !== 'auto') fail(`scroll behaviour is "${r.scroll}", not instant`);
      return 'nothing is moving and scrolling is instant';
    } finally { await ctx.close(); }
  });

  // 8. Contact form with sending blocked
  await check('contact form, sending blocked', async () => {
    const ctx = await newContext(browser, { viewport: { width: 390, height: 900 } });
    try {
      const page = await ctx.newPage(); await page.goto(BASE);
      const talk = page.locator('section#talk');
      await talk.getByLabel('Your name').fill('Test Person'); await talk.getByLabel('Email').fill('test@example.com');
      await talk.getByLabel('Message').fill('Hello there');
      await talk.getByRole('button', { name: 'Send message' }).click();
      await talk.getByText(/That did not send\. Please email me at/).waitFor({ timeout: 8000 });
      const kept = await talk.getByLabel('Message').inputValue(), name = await talk.getByLabel('Your name').inputValue();
      if (kept !== 'Hello there' || name !== 'Test Person') fail('typed text was lost after the failure');
      return 'failure message shown and the typed text is still there';
    } finally { await ctx.close(); }
  });

  // 9. Phone held sideways: the first screen is complete without scrolling
  for (const [w, h] of [[740, 360], [568, 320]]) {
    await check(`first screen at ${w}x${h} (sideways phone)`, async () => {
      const ctx = await newContext(browser, { viewport: { width: w, height: h } });
      try {
        const page = await ctx.newPage(); await page.goto(BASE); await page.waitForTimeout(600);
        const r = await page.evaluate(() => {
          const out = {};
          for (const [k, sel] of [['name', '.hero h1'], ['line', '.hero .line'], ['proofs', '.hero .proof'], ['See my work', '.hero .button.coral'], ["Let's talk", '.hero .button.light']]) {
            const b = document.querySelector(sel).getBoundingClientRect(); out[k] = [Math.round(b.top), Math.round(b.bottom)];
          }
          return { out, vh: innerHeight, bar: Math.round(document.querySelector('.topbar').getBoundingClientRect().bottom), scrollY: scrollY };
        });
        const hidden = Object.entries(r.out).filter(([, [t, b]]) => b > r.vh || t < r.bar).map(([k, [t, b]]) => `${k} (${t}-${b}px)`);
        if (hidden.length) fail(`not fully in view in a ${r.vh}px tall window: ${hidden.join(', ')}`);
        return `name, line, proofs and both buttons are in view (buttons end at ${r.out['Let\'s talk'][1]}px of ${r.vh}px)`;
      } finally { await ctx.close(); }
    });
  }
  await check('puzzle map fits the height of a sideways phone', async () => {
    const ctx = await newContext(browser, { viewport: { width: 740, height: 360 } });
    try {
      const page = await ctx.newPage(); await page.goto(BASE);
      const svg = page.locator('section#puzzle svg[role=application]'); await svg.scrollIntoViewIfNeeded(); await page.waitForTimeout(500);
      const b = await svg.boundingBox();
      if (b.height > 360) fail(`map is ${Math.round(b.height)}px tall in a 360px tall window`);
      return `map is ${Math.round(b.width)}x${Math.round(b.height)}px, whole map fits in 360px`;
    } finally { await ctx.close(); }
  });

  // 10. Printing and forced colours
  await check('print view', async () => {
    const ctx = await newContext(browser, { viewport: { width: 1000, height: 900 } });
    try {
      const page = await ctx.newPage(); await page.goto(BASE); await page.emulateMedia({ media: 'print' });
      const r = await page.evaluate(() => {
        const shown = sel => [...document.querySelectorAll(sel)].some(e => getComputedStyle(e).display !== 'none');
        const dark = el => { const m = getComputedStyle(el).color.match(/\d+/g).map(Number); return m[0] + m[1] + m[2] < 200; };
        return {
          bar: shown('.topbar'), game: shown('.game'), form: shown('.contact-form'),
          bg: getComputedStyle(document.body).backgroundColor,
          panelBg: [...document.querySelectorAll('.panel')].filter(p => getComputedStyle(p).backgroundColor !== 'rgb(255, 255, 255)').length,
          lightText: [...document.querySelectorAll('main p, main h2, main li, .hero-sign')].filter(e => e.getClientRects().length > 0 && !dark(e)).length,
          split: [...document.querySelectorAll('.job')].every(e => getComputedStyle(e).breakInside === 'avoid'),
        };
      });
      const bad = [];
      if (r.bar) bad.push('top bar is printed'); if (r.game) bad.push('puzzle game is printed'); if (r.form) bad.push('form is printed');
      if (r.bg !== 'rgb(255, 255, 255)') bad.push(`page background is ${r.bg}`); if (r.panelBg) bad.push(`${r.panelBg} panels are not white`);
      if (r.lightText) bad.push(`${r.lightText} elements have light text`); if (!r.split) bad.push('jobs can split across pages');
      if (bad.length) fail(bad.join('; '));
      return 'no top bar, game or form; white page, dark text; jobs and projects are kept whole';
    } finally { await ctx.close(); }
  });
  await check('forced colours', async () => {
    const ctx = await newContext(browser, { viewport: { width: 1280, height: 900 }, forcedColors: 'active' });
    try {
      const page = await ctx.newPage(); await page.goto(BASE); await scrollThrough(page);
      const bad = await page.evaluate(() => [...document.querySelectorAll('.hero .button, #talk .button, .contact-form input, .contact-form textarea, .contact-form button, .game button')]
        .filter(e => parseFloat(getComputedStyle(e).borderTopWidth) < 1 || getComputedStyle(e).borderTopStyle === 'none').map(e => e.textContent || e.tagName));
      if (bad.length) fail(`no border on: ${bad.join(', ')}`);
      return 'buttons and fields keep a visible border';
    } finally { await ctx.close(); }
  });
} catch (e) {
  results.push(false);
  console.log(`FAIL setup: ${e instanceof Error ? e.message : e}`);
} finally {
  await browser?.close().catch(() => {});
  await server?.close().catch(() => {});
}

const failed = results.filter(r => !r).length;
console.log(failed === 0 ? `ALL ${results.length} SITE CHECKS PASSED` : `${failed} of ${results.length} SITE CHECKS FAILED`);
process.exit(failed === 0 ? 0 : 1);
