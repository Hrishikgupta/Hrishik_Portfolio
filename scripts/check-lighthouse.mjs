// Runs Lighthouse (mobile, performance and accessibility) once against the built site and prints the scores.
import { preview } from 'vite';
import { spawn } from 'node:child_process';
import { readFile, mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';

const require = createRequire(import.meta.url);
const URL_ = 'http://localhost:4173/Hrishik_Portfolio/';
const OUT = '.checks/lighthouse.json';
const TARGETS = { performance: 90, accessibility: 95 };

await mkdir('.checks', { recursive: true });
let server, code = 1;
try {
  server = await preview({ preview: { port: 4173, strictPort: true, open: false } });
  const cli = path.join(path.dirname(require.resolve('lighthouse/package.json')), 'cli', 'index.js');
  const exit = await new Promise(resolve => {
    const p = spawn(process.execPath, [cli, URL_, '--only-categories=performance,accessibility', '--chrome-flags=--headless=new', '--output=json', `--output-path=${OUT}`, '--quiet'], {
      stdio: 'inherit',
      env: { ...process.env, CHROME_PATH: process.env.CHROME_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe' },
    });
    p.on('exit', resolve);
  });
  if (exit !== 0) throw new Error(`lighthouse exited with code ${exit}`);
  const r = JSON.parse(await readFile(OUT, 'utf8'));
  code = 0;
  for (const [k, target] of Object.entries(TARGETS)) {
    const score = Math.round(r.categories[k].score * 100);
    if (score < target) code = 1;
    console.log(`${score >= target ? 'PASS' : 'FAIL'} lighthouse ${k}: ${score} (target ${target}+)`);
  }
  const a = r.audits;
  console.log(`  FCP ${a['first-contentful-paint'].displayValue}, LCP ${a['largest-contentful-paint'].displayValue}, TBT ${a['total-blocking-time'].displayValue}, CLS ${a['cumulative-layout-shift'].displayValue}`);
} catch (e) {
  console.log(`FAIL lighthouse: ${e instanceof Error ? e.message : e}`);
} finally {
  await server?.close().catch(() => {});
}
process.exit(code);
