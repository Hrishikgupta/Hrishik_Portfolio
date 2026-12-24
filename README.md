# Hrishik Gupta, portfolio

Live at https://hrishikgupta.github.io/Hrishik_Portfolio/

A one-page portfolio: a plain list of my work, with a small 3D town you can ride through if your device can handle it. Built with React, TypeScript and Vite. The page is written into plain HTML at build time, so it reads fine without scripts.

Visits are counted without cookies (Cloudflare Web Analytics), only on the live address.

## Run it

```
npm install
npm run dev
```

## Test it

```
npm test
npm run typecheck
```

## Build it

```
npm run build
```

The result is in `dist/`.

## Check it

```
npm run check
```

This runs the tests, types, build, size limits, whole-site checks and town checks in a real browser (Microsoft Edge). Run it on your own computer before publishing.

## Publish it

A push to `main` builds the site and publishes it to GitHub Pages. It can also be started by hand from the Actions tab.
