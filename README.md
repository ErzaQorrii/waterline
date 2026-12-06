# Waterline

[![CI](https://github.com/ErzaQorrii/waterline/actions/workflows/ci.yml/badge.svg)](https://github.com/ErzaQorrii/waterline/actions/workflows/ci.yml)

**Live demo: [waterline.erzaq121.workers.dev](https://waterline.erzaq121.workers.dev)**

![Waterline analysing a mascara ingredient list](docs/results.png)

Check whether a makeup or skincare product contains ingredients known to irritate the eyes or cause eyelid allergy.

Search any product (by name or barcode) from the [Open Beauty Facts](https://world.openbeautyfacts.org) database, or paste an ingredient list from the packaging. Waterline parses the INCI list, matches it against a curated knowledge base of ~70 eye irritants and allergens, and returns a 0-100 eye concern score with a plain-language explanation for each flagged ingredient.

## Features

- **Product search** proxied through the Worker, with edge caching (Cache API, 6 h).
- **Barcode scanning** with the phone camera. Uses the native `BarcodeDetector` API where available and lazy-loads a WebAssembly (ZXing) fallback for Safari and Firefox. Frames are decoded on the device.
- **Robust INCI parser** that handles parentheses, `+/-` / "may contain" shade lists, missing spaces in CI numbers and noisy scraped labels.
- **Scoring engine** weighted by evidence strength, position on the label (concentration) and where the product is used (eye area, face, rinse-off).
- **Personal sensitivity profile** (fragrance, MI/MCI, nickel, carmine, latex...) stored in `localStorage`. A match overrides the score and marks the product as "Avoid".
- **Ingredient index** you can filter and search, with regulatory notes (EU 1223/2009, FDA).
- **Shareable result links** (`?product=<barcode>` or `?ingredients=...&area=eye`).
- Light and dark mode, reduced-motion support, mobile layout.

## Stack

| Layer | Tech |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS v4, Motion, Phosphor icons, Geist |
| API | Hono on Cloudflare Workers |
| Hosting | One Cloudflare Worker serving the API and the static assets (SPA) |
| Tests | Vitest (parser, scoring engine and API routes with a mocked upstream) |
| CI/CD | GitHub Actions: typecheck, test and build on every push; optional deploy on `main` |

```
shared/   ingredient knowledge base, parser, scoring engine (used by the Worker, unit tested)
worker/   Hono API: /api/search, /api/product/:code, /api/analyze, /api/ingredients
src/      React app
```

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173 (Worker runs in workerd through the Cloudflare Vite plugin)
npm test         # unit and API tests
npm run typecheck
```

## Deploy to Cloudflare

```bash
npx wrangler login
npm run deploy   # builds, then publishes to <name>.workers.dev
```

The free Workers plan is enough. No database or secrets are required.

To deploy automatically from GitHub Actions, add the repository secrets `CLOUDFLARE_API_TOKEN` (template "Edit Cloudflare Workers") and `CLOUDFLARE_ACCOUNT_ID`, then set the repository variable `CLOUDFLARE_DEPLOY` to `true`.

## API

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/search?q=` | Search products by name, or look one up by an 8-14 digit barcode |
| GET | `/api/product/:code` | One product |
| POST | `/api/analyze` | `{ ingredients, context: "eye" \| "face" \| "rinse-off", sensitivities: string[] }` |
| GET | `/api/ingredients` | The knowledge base and sensitivity groups |

## Disclaimer

Educational tool, not medical advice. Ingredient data on Open Beauty Facts is community-contributed and may be incomplete. Product data is available under the Open Database License.
