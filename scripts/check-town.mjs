// Whole-town checks. Serves dist with Vite's preview server and drives Microsoft Edge.
// Checks run one after another. Every request to EmailJS is blocked, so no real message can be sent.
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { countRider } from './png.mjs';

const require = createRequire(import.meta.url);
const BASE = 'http://localhost:4174/Hrishik_Portfolio/';
const SIZES = { wide: { viewport: { width: 1280, height: 800 } }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } };
// All nine places, in a tour that never rides far between two of them.
const PLACES = ['Experience', "Let's talk", 'Clayworks AI', 'Greener routes', 'Free roadmaps', 'Project Jarvis', 'Home Guardian', 'Coffee puzzle', 'My story'];
const IDS = ['experience', 'talk', 'clayworks', 'routes', 'roadmaps', 'jarvis', 'guardian', 'puzzle', 'story'];
// `node scripts/check-town.mjs ride-wide|ride-phone|visit-wide|visit-phone|fit|steer|page|edge` runs one group (`ride` and `visit` run both sizes); no argument runs everything. Each group takes under about a minute.
const GROUP = process.argv[2];
if (GROUP && !['ride', 'ride-wide', 'ride-phone', 'visit', 'visit-wide', 'visit-phone', 'fit', 'steer', 'page', 'edge'].includes(GROUP)) { console.log('Use: node scripts/check-town.mjs [ride-wide|ride-phone|visit-wide|visit-phone|fit|steer|page|edge]'); process.exit(2); }
const inGroup = (g, size) => !GROUP || GROUP === g || (size !== undefined && GROUP === `${g}-${size}`);
const results = [];
let browser, server;

async function check(name, fn) {
  try { const d = await fn(); results.push(true); console.log(`PASS ${name}: ${d ?? 'ok'}`); }
  catch (e) { results.push(false); console.log(`FAIL ${name}: ${e instanceof Error ? e.message.split('\n')[0] : e}`); }
}
const fail = m => { throw new Error(m); };

async function session(opts, prepare) {
  const ctx = await browser.newContext(opts);
  await ctx.route(/emailjs\.com/, r => r.abort()); // never send a real message
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push(String(e)));
  if (prepare) await prepare(ctx, page);
  return { ctx, page, errors };
}
async function withSession(opts, fn, prepare) {
  const s = await session(opts, prepare);
  try { return await fn(s); } finally { await s.ctx.close(); }
}
const open = async (page, url = BASE) => { await page.goto(url); await page.getByRole('button', { name: /Start riding|Try the town anyway/ }).first().waitFor({ timeout: 8000 }); };
const startTown = async page => { await page.getByRole('button', { name: /Start riding|Try the town anyway/ }).first().click(); await page.getByRole('button', { name: 'Coffee puzzle', exact: true }).waitFor({ timeout: 15000 }); };
const goPlace = async (page, name) => { await page.getByRole('button', { name, exact: true }).click(); await page.getByRole('region', { name, exact: true }).waitFor({ timeout: 25000 }); };

// where the scooter is (the town writes it on its root element), and a closed-loop drive with the arrow keys
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const riderAt = async page => { const d = await page.locator('.town').getAttribute('data-rider'); const [x, z, hd] = d.split(',').map(Number); return { x, z, hd }; };
async function drive(page, waypoints, until) {
  const held = new Set();
  const hold = async (k, on) => { if (on && !held.has(k)) { held.add(k); await page.keyboard.down(k); } if (!on && held.has(k)) { held.delete(k); await page.keyboard.up(k); } };
  const release = async () => { for (const k of [...held]) await hold(k, false); };
  try {
    for (const [tx, tz] of waypoints) for (let i = 0; i < 400; i++) {
      const { x, z, hd } = await riderAt(page), dx = tx - x, dz = tz - z;
      if (until && await until()) return true;
      if (Math.hypot(dx, dz) < 3) break;
      const err = wrap(Math.atan2(-dx, -dz) - hd);
      await hold('ArrowUp', Math.abs(err) < 1.0); await hold('ArrowLeft', err > 0.08); await hold('ArrowRight', err < -0.08);
      await page.waitForTimeout(60);
    }
  } finally { await release(); }
  return until ? false : true;
}
const message = page => page.locator('.town [role="status"]').innerText();
// every control on the screen: inside the picture, not cut off, not on top of another. Returns the problems, if any.
const layoutProblems = page => page.evaluate(() => {
  const W = innerWidth, H = innerHeight, out = [];
  const rect = el => { const r = el.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, name: (el.getAttribute('aria-label') || el.textContent || el.className).trim().slice(0, 24) }; };
  const shown = el => { const r = el.getBoundingClientRect(), cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity > 0.5; };
  const items = [];
  for (const el of document.querySelectorAll('.town-top button, .town-bottom .chip-button, .town-card, .town-tip')) if (shown(el)) items.push(rect(el));
  const bar = document.querySelector('.place-bar'), br = bar.getBoundingClientRect(), scrolls = bar.scrollWidth > bar.clientWidth + 1;
  for (const el of bar.querySelectorAll('button')) {
    const r = rect(el), inside = r.l >= br.left - 1 && r.r <= br.right + 1, outside = r.r <= br.left + 1 || r.l >= br.right - 1;
    if (inside) items.push(r); else if (!scrolls) out.push(`${r.name} is cut off in a row that does not scroll`); else if (!outside) { /* a scrolling row fades its edge */ }
  }
  if (scrolls) { const fade = getComputedStyle(bar).getPropertyValue('--fade-left') + getComputedStyle(bar).getPropertyValue('--fade-right'); if (!/2rem/.test(fade)) out.push('the row scrolls but no edge fades'); }
  for (const r of items) if (r.l < -0.5 || r.t < -0.5 || r.r > W + 0.5 || r.b > H + 0.5) out.push(`${r.name} is outside the screen (${Math.round(r.l)},${Math.round(r.t)} to ${Math.round(r.r)},${Math.round(r.b)} in ${W}x${H})`);
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j];
    if (Math.min(a.r, b.r) - Math.max(a.l, b.l) > 1 && Math.min(a.b, b.b) - Math.max(a.t, b.t) > 1) out.push(`${a.name} overlaps ${b.name}`);
  }
  return out;
});
const nineInRow = page => page.evaluate(() => { const bar = document.querySelector('.place-bar'), br = bar.getBoundingClientRect(), bs = [...bar.querySelectorAll('button')]; return { cut: bs.filter(b => { const r = b.getBoundingClientRect(); return r.left < br.left - 1 || r.right > br.right + 1; }).map(b => b.textContent), dots: bar.querySelectorAll('.dot').length, count: bs.length }; });
const barHeight = page => page.evaluate(() => document.querySelector('.topbar').getBoundingClientRect().bottom);
const shot = (page, rect) => page.screenshot({ clip: rect });
const differs = (a, b) => !a.equals(b);

try {
  server = await preview({ preview: { port: 4174, strictPort: true, open: false } });
  browser = await chromium.launch({ channel: 'msedge', headless: true });

  for (const [size, opts] of Object.entries(SIZES)) {
    // all nine places, cards, counter, close button, the button row, no console errors
    if (inGroup('ride', size)) await check(`ride to all nine places (${size})`, () => withSession(opts, async ({ page, errors }) => {
      await open(page); await startTown(page);
      for (const n of PLACES) {
        await goPlace(page, n);
        const result = await page.locator('.town-card .result').innerText();
        if (!result.trim()) fail(`${n} card has no result line`);
        const y = await page.evaluate(() => [...document.querySelectorAll('.town-bottom button')].map(b => Math.round(b.getBoundingClientRect().top)));
        if (new Set(y).size !== 1) fail(`the buttons are not in one row (${[...new Set(y)].join(', ')})`);
        if (n === 'Experience') {   // the row slides the nearest place still asleep into view (Clayworks AI)
          await page.waitForTimeout(700);
          const inView = await page.evaluate(() => { const bar = document.querySelector('.place-bar').getBoundingClientRect(), b = document.querySelector('[data-place="clayworks"]').getBoundingClientRect(); return b.left >= bar.left - 2 && b.right <= bar.right + 2; });
          if (!inView) fail('after the first arrival the next sleeping place is out of sight in the row');
        }
      }
      await page.getByText('9 of 9 awake').first().waitFor({ timeout: 2000 }).catch(() => fail('counter did not reach "9 of 9 awake"'));
      await page.getByRole('button', { name: 'Close' }).click();
      const focused = await page.evaluate(() => document.activeElement?.getAttribute('data-place'));
      if (focused !== 'story') fail(`after Close, focus is on ${focused ?? 'the page'}, not on the My story button`);
      if (await page.locator('.town-card').count()) fail('the card is still open after Close');
      if (errors.length) fail(`console errors: ${errors[0]}`);
      return 'nine cards with results, counter at 9 of 9, Close works, no console errors';
    }));


    // the whole visit: nine places, then the end sign and Say hello
    if (inGroup('visit', size)) await check(`the whole visit (${size}): nine places, the end sign, Say hello${size === 'wide' ? '; all nine fit with their dots' : ''}`, () => withSession(opts, async ({ page, errors }) => {
      await open(page); await startTown(page);
      for (const n of PLACES) { await goPlace(page, n); await page.getByRole('button', { name: 'Close' }).click(); }
      const end = page.getByRole('region', { name: 'Good morning!' });
      await end.waitFor({ timeout: 4000 }).catch(() => fail('the end sign did not appear after the ninth place'));
      const focus = await page.evaluate(() => document.activeElement?.textContent);
      if (focus !== 'Good morning!') fail(`focus is on "${focus}", not on the end sign heading`);
      const ar = await layoutProblems(page); if (ar.length) fail(`with the end sign: ${ar[0]}`);
      if (size === 'wide') {
        for (const w of [1280, 1200]) {
          await page.setViewportSize({ width: w, height: 800 }); await page.waitForTimeout(400);
          const row = await nineInRow(page);
          if (row.count !== 9 || row.dots !== 9 || row.cut.length) fail(`at ${w} px the row has ${row.count} buttons, ${row.dots} dots, cut off: ${row.cut.join(', ') || 'none'}`);
          const lp = await layoutProblems(page); if (lp.length) fail(`at ${w} px: ${lp[0]}`);
        }
        await page.setViewportSize({ width: 1100, height: 800 }); await page.waitForTimeout(400);
        const lp = await layoutProblems(page); if (lp.length) fail(`at 1100 px: ${lp[0]}`);
        await page.setViewportSize({ width: 1280, height: 800 }); await page.waitForTimeout(300);
      }
      await page.getByRole('button', { name: 'Say hello' }).click();
      await page.getByRole('region', { name: "Let's talk", exact: true }).waitFor({ timeout: 25000 }).catch(() => fail("Say hello did not open Let's talk"));
      if (errors.length) fail(`console errors: ${errors[0]}`);
      return 'nine cards, the end sign (heading has focus), Say hello opens Let\'s talk, no console errors';
    }));

    // the scooter really moves with keys and with a drag; frame rate measured while it moves
    // Reduced motion keeps the picture still while nobody steers (no jumping, spinning or drifting), so any change is the scooter.
    if (inGroup('ride', size)) await check(`riding moves the scooter and stays smooth (${size})`, () => withSession({ ...opts, reducedMotion: 'reduce' }, async ({ page }) => {
      await open(page); await startTown(page);
      const rect = { x: 0, y: 70, width: opts.viewport.width, height: opts.viewport.height - 140 };
      await page.addStyleTag({ content: '.town-tip { visibility: hidden !important; }' }); // the tip fades by itself, which is not the scooter
      await page.waitForTimeout(800);
      const still1 = await shot(page, rect); await page.waitForTimeout(1200); const still2 = await shot(page, rect);
      if (differs(still1, still2)) fail('the picture changes while nobody steers, so the check could not tell steering from other movement');
      await page.evaluate(() => { window.__f = 0; const t0 = performance.now(); const f = () => { window.__f++; window.__t = performance.now() - t0; requestAnimationFrame(f); }; requestAnimationFrame(f); });
      await page.keyboard.down('ArrowUp'); await page.waitForTimeout(2500); await page.keyboard.up('ArrowUp');
      const fps = await page.evaluate(() => window.__f / (window.__t / 1000));
      const afterKeys = await shot(page, rect);
      if (!differs(still2, afterKeys)) fail('arrow keys did not move the scooter');
      await page.waitForTimeout(2500); // it coasts to a stop and the camera settles
      const settled1 = await shot(page, rect); await page.waitForTimeout(800); const settled2 = await shot(page, rect);
      if (differs(settled1, settled2)) fail('the scooter was still moving after the key was released');
      const { width, height } = opts.viewport;
      await page.mouse.move(width / 2, height / 2); await page.mouse.down(); await page.mouse.move(width / 2 + 90, height / 2 - 70, { steps: 4 });
      await page.waitForTimeout(900); const dragging = await shot(page, rect); await page.mouse.up();
      if (!differs(settled2, dragging)) fail('a drag did not move the scooter');
      if (fps < 30) fail(`only ${fps.toFixed(0)} frames a second while riding`);
      return `still without steering; keys and drag move it; ${fps.toFixed(0)} frames a second while riding`;
    }));

    if (inGroup('page')) await check(`puzzle opens in the town and gives the best answer (${size})`, () => withSession(opts, async ({ page }) => {
      await open(page); await startTown(page); await goPlace(page, 'Coffee puzzle');
      await page.getByRole('button', { name: 'Play the puzzle' }).click();
      await page.locator('dialog').getByRole('button', { name: 'Show the best' }).click();
      await page.waitForFunction(() => /2\.1/.test(document.querySelector('dialog')?.innerText ?? ''), null, { timeout: 5000 }).catch(() => fail('"Show the best" gave no answer'));
      await page.keyboard.press('Escape');
      await page.waitForTimeout(300);
      if (await page.locator('dialog[open]').count()) fail('Escape did not close the puzzle');
      if (!(await page.getByRole('button', { name: 'Read as a list' }).isVisible())) fail('the town is not back after the puzzle');
      return 'puzzle answered, Escape returns to the town';
    }));

    if (inGroup('page')) await check(`Back shows the page; Read as a list lands on Experience (${size})`, () => withSession(opts, async ({ page }) => {
      await open(page); await startTown(page);
      await page.goBack(); await page.waitForTimeout(500);
      if (await page.locator('.town').count()) fail('the town is still open after Back');
      if (new URL(page.url()).hash === '#town') fail('the address still ends in #town');
      await startTown(page);
      await page.getByRole('button', { name: 'Read as a list' }).click(); await page.waitForTimeout(900);
      const top = await page.evaluate(() => document.querySelector('#experience h2').getBoundingClientRect().top);
      const bar = await barHeight(page);
      if (top < bar) fail(`the Experience heading (${Math.round(top)}px) is under the top bar (${Math.round(bar)}px)`);
      if (await page.locator('.town').count()) fail('the town is still open after Read as a list');
      return `Back works; Experience heading at ${Math.round(top)}px, below the ${Math.round(bar)}px bar`;
    }));
  }


  // in the town, no button or link whose words are wider than its box (plain, with a card, with the chat), at 320 and 393 px
  const wordsProblems = page => page.evaluate(() => [...document.querySelectorAll('.town button, .town a, dialog button, dialog a')].flatMap(el => {
    const box = el.getBoundingClientRect(); if (box.width === 0 || box.height === 0 || getComputedStyle(el).visibility === 'hidden') return [];
    const range = document.createRange(); range.selectNodeContents(el);
    const hidden = [...el.querySelectorAll('*')].filter(c => c.getBoundingClientRect().width <= 1).map(c => c.getBoundingClientRect()); // words kept only for screen readers
    for (const q of range.getClientRects()) if (q.width > 1 && !hidden.some(h => Math.abs(h.left - q.left) < 2 && Math.abs(h.top - q.top) < 2) && (q.left < box.left - 0.5 || q.right > box.right + 0.5)) return [`"${(el.getAttribute('aria-label') || el.textContent).trim().slice(0, 30)}" (${el.className || el.tagName})`];
    return [];
  }));
  if (inGroup('fit')) for (const [w, h] of [[320, 640], [393, 852]]) await check(`town buttons at ${w}x${h}: every button holds its words (plain, card, chat)`, () => withSession({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true }, async ({ page }) => {
    await open(page); await startTown(page);
    let bad = await wordsProblems(page); if (bad.length) fail(`plain: ${bad.slice(0, 3).join('; ')}`);
    await goPlace(page, 'Experience'); await page.waitForTimeout(300); bad = await wordsProblems(page); if (bad.length) fail(`card: ${bad.slice(0, 3).join('; ')}`);
    await page.getByRole('button', { name: 'Close' }).click();
    await page.locator('[data-chip]').click(); await page.locator('.town-chat').waitFor(); await page.waitForTimeout(300); bad = await wordsProblems(page); if (bad.length) fail(`chat: ${bad.slice(0, 3).join('; ')}`);
    return 'plain, card and chat';
  }));

  // the controls fit and never overlap, at four sizes, plain and with a card or the chat open
  if (inGroup('fit')) for (const [w, h, touch] of [[360, 640, true], [390, 844, true], [740, 360, true], [1280, 800, false]]) await check(`no button overlaps or is cut off at ${w}x${h}: plain, with a card, with the chat`, () => withSession({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }, async ({ page }) => {
    await open(page); await startTown(page);
    const states = [];
    let p = await layoutProblems(page); states.push(['plain', p]);
    await goPlace(page, 'Experience'); await page.waitForTimeout(300); p = await layoutProblems(page); states.push(['card', p]);
    await page.getByRole('button', { name: 'Close' }).click();
    await page.locator('[data-chip]').click(); await page.locator('.town-chat').waitFor(); await page.waitForTimeout(300); p = await layoutProblems(page); states.push(['chat', p]);
    const bad = states.filter(([, q]) => q.length);
    if (bad.length) fail(`${bad[0][0]}: ${bad[0][1][0]}`);
    // the message form: Send is in view without scrolling, except on the shortest screen where the form scrolls
    await page.locator('.town-chat').getByRole('button', { name: 'Close' }).click().catch(() => {});
    await goPlace(page, "Let's talk"); await page.getByRole('button', { name: 'Write a message' }).click(); await page.locator('dialog.town-message').waitFor(); await page.waitForTimeout(300);
    const form = await page.evaluate(() => { const b = document.querySelector('dialog.town-message button[type="submit"]').getBoundingClientRect(), body = document.querySelector('.town-message-body'); return { top: b.top, bottom: b.bottom, scrolls: body.scrollHeight > body.clientHeight + 1 }; });
    if (h >= 460 && form.bottom > h) fail(`the Send button is below the screen edge (${Math.round(form.bottom)} of ${h})`);
    if (h < 460 && !form.scrolls && form.bottom > h) fail('the form is cut off and does not scroll');
    return 'plain, card and chat are clear; the message form shows Send' + (h < 460 ? ' (it scrolls)' : '');
  }));

  // a surprise found by steering, and sound switched on and off
  if (inGroup('steer')) await check('steer to the kite and free it, with sound on; then sound off; no errors', () => withSession(SIZES.wide, async ({ page, errors }) => {
    await open(page); await startTown(page);
    await page.getByRole('button', { name: 'Sound off' }).click();
    await page.getByRole('button', { name: 'Sound on' }).waitFor({ timeout: 2000 }).catch(() => fail('the sound button did not change to "Sound on"'));
    const found = await drive(page, [[0, 18], [22, 18]], async () => /Surprise 1 of 3/.test(await message(page)));
    if (!found) fail(`steering past the kite did not find it (scooter at ${JSON.stringify(await riderAt(page))}, message "${await message(page)}")`);
    if (!/kite/i.test(await message(page))) fail('the first surprise was not the kite');
    await page.getByRole('button', { name: 'Sound on' }).click();
    await page.getByRole('button', { name: 'Sound off' }).waitFor({ timeout: 2000 }).catch(() => fail('the sound button did not change back to "Sound off"'));
    await page.getByRole('button', { name: 'Sound off' }).click(); await page.waitForTimeout(300); await page.getByRole('button', { name: 'Sound on' }).click();
    if (errors.length) fail(`console errors: ${errors[0]}`);
    return 'the kite was freed by steering; sound switched on, off, on, off with no errors';
  }));

  // what really reaches the speaker: the output is recorded through a ScriptProcessor connected beside the destination
  if (inGroup('steer')) await check('sound on: the real output is loud enough (peak 0.2 to 0.8) and audible for at least 0.3 s', () => withSession(SIZES.wide, async ({ page }) => {
    await open(page); await startTown(page);
    await page.getByRole('button', { name: 'Sound off' }).click();
    await page.waitForTimeout(1800);
    const r = await page.evaluate(() => { const a = window.__heard; return { state: a?.ctx?.state, peak: a?.peak ?? 0, audible: a?.loud ?? 0 }; });
    if (r.state !== 'running') fail(`the audio context is "${r.state}", not running`);
    if (r.peak < 0.2 || r.peak > 0.8) fail(`the peak is ${r.peak.toFixed(3)}, outside 0.2 to 0.8`);
    if (r.audible < 0.3) fail(`audible (above 1%) for only ${r.audible.toFixed(2)} s`);
    await page.getByRole('button', { name: 'Sound on' }).click();
    return `peak ${r.peak.toFixed(2)}, audible ${r.audible.toFixed(2)} s`;
  }, async (ctx) => {
    await ctx.addInitScript(() => {
      const heard = window.__heard = { peak: 0, loud: 0, ctx: null }, orig = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (to, ...rest) {
        if (to instanceof AudioDestinationNode && !this.__tap) {
          const c = this.context; heard.ctx = c;
          if (!c.__proc) { c.__proc = c.createScriptProcessor(1024, 1, 1); c.__proc.__tap = true; orig.call(c.__proc, c.destination);
            c.__proc.onaudioprocess = e => { const x = e.inputBuffer.getChannelData(0); let k = 0; for (const v of x) k = Math.max(k, Math.abs(v)); heard.peak = Math.max(heard.peak, k); if (k > 0.01) heard.loud += x.length / c.sampleRate; }; }
          orig.call(this, c.__proc);
        }
        return orig.call(this, to, ...rest);
      };
    });
  }));

  if (inGroup('page')) await check('sideways phone (740x360): card in the left half, buttons in the right, building in view; the puzzle works', () => withSession({ viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true }, async ({ page }) => {
    await open(page); await startTown(page); await goPlace(page, 'Experience'); await page.waitForTimeout(1500);
    await page.screenshot({ path: '.checks/town-740x360.png' });
    const card = await page.locator('.town-card').boundingBox();
    if (card.x + card.width > 740 / 2 + 2) fail(`the card is wider than half the screen (${Math.round(card.x + card.width)}px)`);
    if (card.y + card.height > 360 + 1) fail('the card runs off the bottom');
    { const row = await page.locator('.town-bottom').boundingBox(); if (row.x < card.x + card.width - 1) fail('the button row is under the card'); if (row.y + row.height > 360 + 1) fail('the button row runs off the bottom');
      const tops = await page.evaluate(() => [...document.querySelectorAll('.town-bottom button')].map(b => Math.round(b.getBoundingClientRect().top))); if (new Set(tops).size !== 1) fail('the buttons are not in one row');
      const tall = await page.evaluate(() => [...document.querySelectorAll('.town-bottom button')].filter(b => b.getBoundingClientRect().height < 44).length); if (tall) fail('a button is lower than 44 px'); }
    { const tip = await page.locator('.town-tip').boundingBox(); if (tip && tip.x < card.x + card.width - 1) fail('the arrival message is over the card'); }
    await goPlace(page, 'Coffee puzzle'); await page.getByRole('button', { name: 'Play the puzzle' }).click();
    await page.locator('dialog').getByRole('button', { name: 'Show the best' }).click();
    await page.waitForFunction(() => /2\.1/.test(document.querySelector('dialog')?.innerText ?? ''), null, { timeout: 5000 }).catch(() => fail('the puzzle gave no answer'));
    return 'card, buttons and puzzle fit';
  }));

  if (inGroup('edge')) await check('reduced motion: the picture is still 6 s after arriving, with a card open', () => withSession({ ...SIZES.wide, reducedMotion: 'reduce' }, async ({ page }) => {
    await open(page); await startTown(page); await page.addStyleTag({ content: '.town-tip { visibility: hidden !important; }' });
    await goPlace(page, 'Experience'); await page.waitForTimeout(6000);
    const rect = { x: 440, y: 70, width: 840, height: 660 };
    const a = await shot(page, rect); await page.waitForTimeout(1200); const b = await shot(page, rect);
    if (differs(a, b)) fail('the picture still changes 6 s after arriving');
    return 'still';
  }));

  // The camera never moves for buildings, so whatever hides the scooter must be see-through. A hook on the page (data-town-see-through="off")
  // switches that off, to prove the check can tell. Reduced motion makes the view cut, so the turn-round is the same every time.
  for (const [size, opts] of Object.entries(SIZES)) {
    if (inGroup('edge')) await check(`scooter stays visible when a building is in the way (${size})`, () => withSession({ ...opts, reducedMotion: 'reduce' }, async ({ page }) => {
      await open(page); await startTown(page); await goPlace(page, 'Clayworks AI');
      await page.getByRole('button', { name: 'Close' }).click();
      await page.addStyleTag({ content: '.town-tip { visibility: hidden !important; }' });
      await page.keyboard.down('ArrowLeft'); await page.waitForTimeout(1350); await page.keyboard.up('ArrowLeft'); await page.waitForTimeout(2000);
      const { width, height } = opts.viewport, box = { x: Math.round(width * 0.4), y: Math.round(height * 0.3), w: Math.round(width * 0.2), h: Math.round(height * 0.5) };
      const on = countRider(await page.screenshot(), box);
      await page.evaluate(() => { document.documentElement.dataset.townSeeThrough = 'off'; }); await page.waitForTimeout(400);
      const off = countRider(await page.screenshot(), box);
      if (on < 400) fail(`the scooter is not visible with see-through on (${on} jacket pixels)`);
      if (size === 'wide' && off > on * 0.5) fail(`with see-through off the scooter is still visible (${off} against ${on}), so the check cannot tell`);
      return `${on} scooter pixels with see-through on, ${off} with it off`;
    }));
  }

  // Chip: a suggested question, its answer, a ride from the answer, and axe with the chat open
  if (inGroup('page')) await check('Chip: ask a suggested question, read the answer, ride from it; axe is clean with the chat open', () => withSession(SIZES.wide, async ({ page }) => {
    await open(page); await startTown(page);
    await page.getByRole('button', { name: 'Ask Hrishik' }).click();
    await page.getByRole('button', { name: 'What is your day job?' }).click();
    await page.getByText('I am a Business Analyst at Amazon Now.', { exact: false }).waitFor({ timeout: 4000 });
    await page.addScriptTag({ content: await readFile(require.resolve('axe-core/axe.min.js'), 'utf8') });
    const bad = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => `${v.id} (${v.impact})`));
    if (bad.length) fail(`axe: ${bad.join(', ')}`);
    await page.getByRole('button', { name: 'Ride to Experience' }).click();
    await page.getByRole('region', { name: 'Experience', exact: true }).waitFor({ timeout: 25000 });
    if (await page.getByRole('region', { name: 'Hi, I am Hrishik!' }).count()) fail('the chat is still open after arriving');
    return 'answer shown, ride arrived at Experience, chat closed, no serious axe problems';
  }));

  if (inGroup('page')) await check('open and close three times: no canvas is left', () => withSession(SIZES.wide, async ({ page }) => {
    await open(page);
    for (let i = 0; i < 3; i++) {
      await startTown(page);
      if (await page.locator('canvas').count() !== 1) fail('no single canvas while riding');
      await page.goBack(); await page.waitForTimeout(400);
      if (await page.locator('canvas').count()) fail(`a canvas is left after closing (round ${i + 1})`);
    }
    return 'no canvas left after three rounds';
  }));

  if (inGroup('page')) await check('reduced motion offers "Try the town anyway", which opens the town', () => withSession({ ...SIZES.wide, reducedMotion: 'reduce' }, async ({ page }) => {
    await page.goto(BASE); await page.getByRole('button', { name: 'Try the town anyway' }).waitFor({ timeout: 8000 });
    if (await page.getByRole('button', { name: 'Start riding' }).count()) fail('Start riding shown with reduced motion');
    await page.getByRole('button', { name: 'Try the town anyway' }).click();
    await page.getByRole('button', { name: 'Coffee puzzle' }).waitFor({ timeout: 15000 });
    return 'button shown and the town opened';
  }));

  if (inGroup('page')) await check('"Try the town anyway" is in view on a sideways phone (740x360)', () => withSession({ viewport: { width: 740, height: 360 }, reducedMotion: 'reduce' }, async ({ page }) => {
    await page.goto(BASE); const b = page.getByRole('button', { name: 'Try the town anyway' }); await b.waitFor({ timeout: 8000 });
    const r = await b.boundingBox();
    if (!r || r.y < 0 || r.y + r.height > 360) fail(`the button is outside the screen (y ${r && Math.round(r.y)})`);
    return `button at y ${Math.round(r.y)}`;
  }));

  if (inGroup('page')) await check('no WebGL in the browser: no town button, normal first screen', () => withSession(SIZES.wide, async ({ page }) => {
    await page.goto(BASE); await page.waitForTimeout(1500);
    if (await page.getByRole('button', { name: /Start riding|Try the town/ }).count()) fail('a town button is shown');
    if (!(await page.getByRole('link', { name: "Let's talk" }).first().isVisible())) fail("the normal buttons are missing");
    return 'normal first screen only';
  }, ctx => ctx.addInitScript(() => { delete window.WebGL2RenderingContext; delete window.WebGLRenderingContext; })));

  if (inGroup('page')) await check('a graphics context that cannot be created: the note, and the page still works', () => withSession(SIZES.wide, async ({ page }) => {
    await open(page);
    await page.getByRole('button', { name: 'Start riding' }).click();
    await page.getByText(/could not open on this device/).waitFor({ timeout: 8000 });
    if (!(await page.getByRole('heading', { level: 1 }).isVisible())) fail('the page is blank');
    if (await page.locator('[inert]').count()) fail('the page is still locked');
    return 'note shown, page kept';
  }, ctx => ctx.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); }; })));

  if (inGroup('edge')) await check('Start riding is there within 0.5 s of load and the first screen buttons never change after', () => withSession(SIZES.phone, async ({ page }) => {
    await page.goto(BASE, { waitUntil: 'load' });
    await page.getByRole('button', { name: 'Start riding' }).waitFor({ timeout: 500 }).catch(() => fail('no Start riding within 0.5 s of the load event'));
    const read = () => page.evaluate(() => [...document.querySelectorAll('.hero .row .button')].map(b => { const r = b.getBoundingClientRect(); return `${b.textContent}@${Math.round(r.x)},${Math.round(r.y)}`; }).join(' | '));
    const first = await read(); await page.waitForTimeout(3000); const later = await read();
    if (first !== later) fail(`the buttons changed: "${first}" became "${later}"`);
    return first;
  }));

  if (inGroup('edge')) await check('town download blocked: note below the bar, page intact, next press tries again', () => withSession(SIZES.wide, async ({ page, errors }) => {
    let blocked = true;
    await page.route(/Town-.*\.js/, r => (blocked ? r.abort() : r.continue()));
    await open(page);
    await page.getByRole('button', { name: 'Start riding' }).click();
    await page.getByText(/could not open on this device/).waitFor({ timeout: 8000 });
    const note = await page.locator('.town-note').boundingBox(), bar = await barHeight(page);
    if (note.y < bar - 1) fail(`the note (${Math.round(note.y)}px) is under the top bar (${Math.round(bar)}px)`);
    if (!(await page.getByRole('heading', { level: 1 }).isVisible())) fail('the page is blank');
    if (await page.locator('[inert]').count()) fail('the page is still locked');
    blocked = false;
    await startTown(page);
    void errors;
    return 'note shown below the bar, page kept, retry opened the town';
  }));

  if (inGroup('edge')) await check('slow download: loading view at once, with Read as a list', () => withSession(SIZES.phone, async ({ page }) => {
    await page.route(/Town-.*\.js/, async r => { await new Promise(res => setTimeout(res, 3500)); await r.continue(); });
    await page.goto(BASE); await page.getByRole('button', { name: 'Start riding' }).waitFor({ timeout: 8000 });
    await page.getByRole('button', { name: 'Start riding' }).click();
    await page.getByText('Getting the scooter ready').waitFor({ timeout: 800 }).catch(() => fail('nothing on screen within 0.8 s'));
    await page.getByRole('button', { name: 'Read as a list' }).click(); await page.waitForTimeout(500);
    if (await page.getByText('Getting the scooter ready').count()) fail('the loading view stays after Read as a list');
    if (await page.locator('[inert]').count()) fail('the page is still locked');
    return 'loading view within 0.8 s and it can be left';
  }, ctx => ctx.route(/Town-.*\.js/, r => r.continue())));

  if (inGroup('edge')) await check('a link or reload ending in #town: normal page, Back and Read as a list work', () => withSession(SIZES.wide, async ({ page }) => {
    await page.goto(BASE + '#town'); await page.getByRole('button', { name: 'Start riding' }).waitFor({ timeout: 8000 });
    if (await page.locator('.town').count()) fail('the town opened from the address');
    if (new URL(page.url()).hash === '#town') fail('the address was not cleaned');
    await startTown(page); await page.goBack(); await page.waitForTimeout(500);
    if (await page.locator('.town').count()) fail('Back did not close the town');
    await startTown(page); await page.reload(); await page.getByRole('button', { name: 'Start riding' }).waitFor({ timeout: 8000 });
    if (await page.locator('.town').count()) fail('a reload reopened the town');
    await startTown(page); await page.getByRole('button', { name: 'Read as a list' }).click(); await page.waitForTimeout(700);
    if (await page.locator('.town').count()) fail('Read as a list did not close the town');
    return 'town never stuck open';
  }));

  if (inGroup('edge')) await check('accessibility with a card open (axe), and no sideways scrolling at 360 px', () => withSession(SIZES.wide, async ({ page }) => {
    await open(page); await startTown(page); await goPlace(page, 'Experience');
    await page.addScriptTag({ content: await readFile(require.resolve('axe-core/axe.min.js'), 'utf8') });
    const bad = await page.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations.filter(v => ['serious', 'critical'].includes(v.impact)).map(v => `${v.id} (${v.impact})`));
    if (bad.length) fail(`axe: ${bad.join(', ')}`);
    await page.setViewportSize({ width: 360, height: 640 }); await page.waitForTimeout(300);
    const o = await page.evaluate(() => ({ s: document.documentElement.scrollWidth, w: innerWidth }));
    if (o.s > o.w) fail(`sideways scrolling at 360 px (${o.s}px wide)`);
    return 'no serious or critical problems; no sideways scrolling';
  }));
} catch (e) {
  results.push(false); console.log(`FAIL setup: ${e instanceof Error ? e.message : e}`);
} finally {
  await browser?.close().catch(() => {});
  await server?.close().catch(() => {});
}
const failed = results.filter(r => !r).length;
console.log(failed === 0 ? `ALL ${results.length} TOWN CHECKS PASSED` : `${failed} of ${results.length} TOWN CHECKS FAILED`);
process.exit(failed === 0 ? 0 : 1);
