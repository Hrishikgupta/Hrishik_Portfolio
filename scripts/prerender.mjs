// Writes the rendered page into dist/index.html so the content is there without scripts.
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const serverDir = path.resolve('dist-server');
const entry = (await readdir(serverDir)).find(f => /^entry-server\.(m?js)$/.test(f));
if (!entry) throw new Error('Server build not found in dist-server');
const { render } = await import(pathToFileURL(path.join(serverDir, entry)).href);

const file = path.resolve('dist/index.html');
const html = await readFile(file, 'utf8');
const marker = '<div id="root"></div>';
if (!html.includes(marker)) throw new Error('Empty root element not found in dist/index.html');
await writeFile(file, html.replace(marker, () => `<div id="root">${render()}</div>`));
console.log('Prerendered dist/index.html');
