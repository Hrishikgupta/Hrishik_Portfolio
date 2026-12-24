// Adds up the gzip size of every JS and CSS file in dist and fails above the limit.
import { readdir, readFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import path from 'node:path';

const dist = path.resolve('dist');

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p); else yield p;
  }
}

// The town is a separate download (files named Town-*), counted on its own.
const sizes = { page: { kb: 0, files: 0, limit: 200 }, town: { kb: 0, files: 0, limit: 400 } };
for await (const f of walk(dist)) {
  if (!/\.(js|css)$/.test(f)) continue;
  const part = path.basename(f).startsWith('Town-') ? sizes.town : sizes.page;
  part.kb += gzipSync(await readFile(f)).length / 1024; part.files++;
}
let allOk = sizes.page.files > 0;
for (const [name, p] of Object.entries(sizes)) {
  const ok = p.kb <= p.limit && (name === 'town' || p.files > 0);
  allOk &&= ok;
  console.log(`${ok ? 'PASS' : 'FAIL'} size ${name}: ${p.files} JS/CSS files, ${p.kb.toFixed(1)} KB gzip (limit ${p.limit} KB)`);
}
process.exit(allOk ? 0 : 1);
