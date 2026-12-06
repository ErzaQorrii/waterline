# Waterline

[![CI](https://github.com/ErzaQorrii/waterline/actions/workflows/ci.yml/badge.svg)](https://github.com/ErzaQorrii/waterline/actions/workflows/ci.yml)

**Live: [waterline.erza.dev](https://waterline.erza.dev)** (mirror: [waterline.erzaq121.workers.dev](https://waterline.erzaq121.workers.dev))

![Waterline analysing a mascara ingredient list](docs/results.png)

![The product catalog with per-product eye verdicts](docs/catalog.png)

An eye-area ingredient analyzer and personal product catalog for makeup and skincare. Add brands and products, import ingredient lists in seconds, see which ingredients are risky specifically for the eyes, and track which products your eyes tolerate over time.

## What it does

- **Ocular risk analysis.** Every ingredient is classified into one of five eye-specific categories:
  - `sting_migration`: volatile oils, drying alcohols, acids and UV filters that travel into the eye and sting
  - `gland_tear_disruption`: retinoids near the lash line, heavy waxes and particles that clog meibomian glands or blur vision
  - `prostaglandin_analog`: lash-serum actives linked to lid and iris darkening and orbital fat loss
  - `contact_lens_risk`: film formers, silicones, glitter and preservatives that deposit on soft lenses
  - `known_allergen`: fragrance and the EU fragrance allergens, MI/MCI, formaldehyde releasers, colophony, carmine and more
- **Personal triggers.** Add trigger ingredients by INCI name, synonym (`Vitamin E` finds `Tocopherol`), chemical family (fragrance, retinoids, acrylates...) or any custom term. Matching products are marked "Avoid".
- **Starter presets.** One-tap profiles for *Contact lens wearer*, *Fragrance-sensitive* and *Lash line and dry eye* that raise the ingredients that matter for that group.
- **Brand and product catalog** with slug-based deduplication ("La Roche-Posay" and "la roche posay" are the same brand) and duplicate detection by barcode or brand plus name.
- **Three import flows** in one drawer with a searchable brand combobox:
  1. **Smart paste** with a live chip preview and instant eye-safety flags, tolerant of retailer headers, bullets, `May Contain [+/-]` sections and commas inside parentheses.
  2. **Search or barcode** against Open Beauty Facts, including camera barcode scanning, pre-filling brand, name, type and ingredients.
  3. **Bulk import** from CSV or JSON with per-row validation, a downloadable template and per-row results.
- **My shelf.** Mark products as safe, reaction, testing or wishlist, log symptoms (watery eyes, stinging, eyelid swelling...), and get a list of *possible triggers*: ingredients shared by the products you reacted to but absent from the ones that were fine.

## Stack

| Layer | Tech |
| --- | --- |
| Frontend | React 19, React Router 7, TanStack Query 5, Tailwind CSS v4, Headless UI, Motion, Phosphor icons |
| API | tRPC 11 (type-safe end to end) mounted in Hono, plus a small public REST API |
| Validation | Zod 4 schemas shared by client and server |
| Database | Cloudflare D1 (SQLite) with Drizzle ORM and drizzle-kit migrations |
| Hosting | Cloudflare Pages (static SPA plus a Pages Function for `/api/*`) on `waterline.erza.dev`, and the same app as a Worker on workers.dev |
| Tests | Vitest: parser and scoring engine, REST routes with a mocked upstream, tRPC routers against an in-memory SQLite database |
| CI/CD | GitHub Actions: typecheck, test and build on every push; optional deploy on `main` |

There is no sign-up. Each browser gets an anonymous device id, so triggers and the shelf are private to that browser.

```
shared/      ingredient catalog, INCI parser, matcher, scoring engine, presets, Zod domain schemas
worker/      Hono app, tRPC routers, Drizzle schema, Open Beauty Facts client, seed data
src/         React app: pages, import drawer, components
migrations/  generated SQL migrations for D1
pages/       Cloudflare Pages config and the Function that mounts the same API
```

## Run locally

```bash
npm install
npm run db:migrate:local   # create the local D1 database
npm run db:seed:local      # 18 brands and 136 ingredients
npm run dev                # http://localhost:5173
npm test
npm run typecheck
```

## Deploy to Cloudflare

```bash
npx wrangler login
npx wrangler d1 create waterline-db     # once; put the id in wrangler.jsonc
npm run deploy                          # build, apply remote migrations, publish the Worker and the Pages site
npm run db:seed:remote                  # once, or after catalog changes
```

To deploy from GitHub Actions, add the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, then set the repository variable `CLOUDFLARE_DEPLOY` to `true`.

## Public REST API

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/search?q=` | Search Open Beauty Facts by name, or look up an 8-14 digit barcode |
| GET | `/api/product/:code` | One Open Beauty Facts product |
| POST | `/api/analyze` | `{ ingredients, context: "eye" \| "face" \| "rinse-off", sensitivities?: family[], presets?: preset[] }` |
| GET | `/api/ingredients` | The ingredient catalog, families and presets |

The app itself talks to `/api/trpc`.

## Disclaimer

Educational tool, not medical advice. Ingredient data on Open Beauty Facts is community-contributed and may be incomplete. Product data is available under the Open Database License.
