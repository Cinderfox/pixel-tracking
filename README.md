# PixelTrack

Simple, dark-themed, password-protected email pixel tracker and HTML template injector built with plain HTML, CSS, JavaScript, and an Express.js backend—ready to run on a single port locally and deploy to Vercel.

## Features

- **Pure HTML / CSS / JS Frontend**: Zero frameworks or build steps required.
- **Single-Port Express Backend**: Serves both the UI (`public/`) and APIs (`/api/*`) on port `3000` locally, and maps to Vercel serverless functions via `vercel.json`.
- **Hardcoded Backend Password**: Configured in `lib/auth.js` (`pxtrk-admin-2026` by default, or override with `ADMIN_PASSWORD` env var) using HMAC-SHA256 signed HTTP-only cookies.
- **Rich Mail & HTML Injector**: Paste directly from Outlook/Gmail (or raw HTML), copy 1:1 back into Outlook/Gmail with an invisible 1x1 tracking pixel, and optionally track per-person opens.
- **Strict JSON Storage**: Stores campaigns and open events (`recipient` and `timestamp`) in `.data/store.json` locally (`/tmp/pxtrk-store.json` on Vercel).

## Quick Start (Local)

```bash
npm install
npm start
```

Open `http://localhost:3000` and unlock with the default password: `pxtrk-admin-2026`.

## Changing the Hardcoded Password

Edit `lib/auth.js`:

```js
const HARDCODED_PASSWORD = process.env.ADMIN_PASSWORD || "pxtrk-admin-2026";
```

You can also set `ADMIN_PASSWORD` and `AUTH_SECRET` in your Vercel project Environment Variables.
