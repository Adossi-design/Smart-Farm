# Toumaï Market

A marketplace where farmers, fishers and food producers sell directly to buyers. Buyers browse and order, sellers manage listings and orders, both sides chat in real time, and an AI assistant helps people find products. Payment is **cash on delivery** for now — there is no online payment step.

## Features

- **Marketplace**: a storefront home (categories, fresh listings, top-rated producers), search with category, price, location and in-stock filters, sorting, and one-tap "add to cart" from any product card.
- **Product and seller pages**: large photos, stock levels, seller profile with rating breakdown, orders delivered and reviews, "more from this seller" and similar products.
- **Accounts**: buyer and seller sign-up, profiles with photos, password change. Admin accounts can only be created from the command line.
- **Cart and checkout**: a slide-over cart, one checkout for items from several sellers (split into one order per seller) and a confirmation screen. The server calculates every price and reserves stock inside a transaction, so buyers can't change prices or order more than exists.
- **Orders**: sellers accept, mark ready and mark delivered; either side can cancel early, which returns the stock. Each order has a timeline with the time of every step, and both sides see changes live.
- **Seller dashboard**: new orders to accept in one tap, 30-day sales chart, and listings with inline stock editing and a live/hidden switch. The listing form shows a live preview of the product card.
- **Reviews**: buyers can rate a seller once per delivered order; seller ratings update automatically.
- **Messaging**: real-time chat with photo messages, typing indicators, online status, read ticks, quick replies, drafts, and a side panel showing the orders between the two people and the listings discussed.
- **Moderation**: users report listings or sellers; admins review reports, remove listings and suspend accounts.
- **AI assistant**: Google Gemini (free API tier) answers farming questions and searches the live catalog, showing matching products as cards. When Gemini is busy or out of quota, it still answers product questions with a plain catalog search.
- **Mobile**: designed for phones first — bottom tab bar, bottom-sheet filters and dialogs, full-screen chat and a sticky "Add to cart" bar.

## Tech stack

| Part | Technology |
| --- | --- |
| Web client | React 18, Vite, Tailwind CSS, React Router 7, TanStack Query, Socket.IO client |
| API | Node.js 20+, Express 5, Sequelize, Zod validation, Socket.IO, JWT, Multer |
| Database | SQLite for local development, Postgres in production; schema managed by migrations (Umzug) |
| AI | Google Gemini REST API with function calling (`gemini-3.6-flash`, falling back to other Flash models when it is busy) |
| Images | Local disk in development, Supabase Storage in production |

## Project layout

```
client/              React web app
  src/pages/         One file per screen (marketplace, product, messages, seller dashboard, admin, …)
  src/components/    Shared UI (ui.jsx primitives, Botanical illustrations, OrderCard, Assistant, …)
  src/context/       Auth, cart, toast and real-time (presence, typing) state
  src/lib/           API client, constants, formatting
  src/assets/        Hero and category photos
server/              Express API
  src/routes/        One router per resource (auth, products, orders, conversations, admin, …)
  src/models/        Sequelize models and associations
  src/migrations/    Database schema changes — add new files, never edit shipped ones
  src/services/      Gemini assistant, image storage, real-time events
  src/scripts/       seed, migrate, create-admin
  seed-data/         Demo product photos used by the seed
  test/              API and real-time tests (node:test + supertest + socket.io-client)
render.yaml          One-click deployment to Render
```

## Run it locally

Requires Node.js 20.17 or newer.

```bash
npm install                          # installs client and server
cp server/.env.example server/.env   # then set JWT_SECRET (see the comment in the file)
npm run seed                         # optional: demo accounts and listings
npm run dev                          # API on :5000, web app on http://localhost:5173
```

The web app proxies `/api` to the API in development, so no client configuration is needed.

**Demo data** (`npm run seed`, password `demo-password`): five sellers with 23 photographed listings, three buyers, a month of delivered orders and reviews, a few open orders and two chats. Re-running the seed is safe; it never touches accounts you create yourself.

| Email | Role |
| --- | --- |
| `buyer@demo.test` (also `mahamat@`, `zenaba@`) | Buyer |
| `amina@demo.test` (vegetables), `moussa@` (grains), `fatime@` (fish and dairy), `oumar@` (livestock), `achta@` (Sahel products) | Sellers |
| `admin@demo.test` | Admin |

Demo photos are openly licensed; see [server/seed-data/CREDITS.md](server/seed-data/CREDITS.md) and [client/src/assets/CREDITS.md](client/src/assets/CREDITS.md).

To try the assistant, get a free key at [Google AI Studio](https://aistudio.google.com/apikey) and set `GEMINI_API_KEY` in `server/.env`. Without it, the rest of the app works and the assistant falls back to a plain catalog search.

About Google's free tier — fine for trying the assistant, not enough for real users:

- **Very low limits.** At the time of writing, free keys get about 20 requests per model per day. A product question uses 2 requests (one to search, one to answer), so that is roughly 10 questions a day per model. The assistant spreads load over the fallback models, but expect it to report its usage limit after a few dozen questions a day.
- **Slow at busy times.** Free-tier replies often take 10–60 seconds, and models are sometimes "experiencing high demand". The assistant asks a second model in parallel after 12 seconds and gives up after 75.
- **Data use.** Under Google's [Gemini API terms](https://ai.google.dev/gemini-api/terms), free-tier prompts and replies may be used to improve Google's products.

Before launch, enable billing for the key's Google Cloud project; Flash models are inexpensive, and paid keys get far higher limits and priority. Current limits: https://ai.google.dev/gemini-api/docs/rate-limits

## Scripts

Run from the repository root:

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the API and the web app with live reload |
| `npm test` | Runs the API test suite |
| `npm run lint` | Lints the web app |
| `npm run build` | Builds the web app into `client/dist` |
| `npm run seed` | Adds demo data (refuses to run in production) |

Server-only commands:

- `npm run migrate -w server` applies database migrations.
- `npm run create-admin -w server -- you@example.com "Your Name"` creates an admin account, or promotes an existing account to admin. A new account takes its password from the `ADMIN_PASSWORD` environment variable (at least 12 characters):

  ```bash
  ADMIN_PASSWORD='a-long-password' npm run create-admin -w server -- you@example.com "Your Name"      # macOS, Linux, Git Bash
  ```
  ```powershell
  $env:ADMIN_PASSWORD = 'a-long-password'; npm run create-admin -w server -- you@example.com "Your Name"   # Windows PowerShell
  ```

Tests run against in-memory SQLite by default. To run them against Postgres, set `DATABASE_URL` to an empty database before `npm test`.

## Configuration

Server settings live in `server/.env`. All options are documented in [server/.env.example](server/.env.example).

| Variable | Required | Purpose |
| --- | --- | --- |
| `JWT_SECRET` | Yes | Signs login tokens. At least 32 random characters in production. |
| `DATABASE_URL` | In production | Postgres connection string. Leave empty locally to use SQLite. |
| `DATABASE_SSL` | No | Set `true` if your Postgres provider requires SSL. |
| `CLIENT_URL` | Only if the site is hosted separately | The web app's URL, allowed by CORS. Comma-separate several. Not needed when the server hosts the site. |
| `GEMINI_API_KEY` | For the assistant | Google AI Studio key. |
| `GEMINI_MODEL`, `GEMINI_FALLBACK_MODELS` | No | The main model and the fallbacks tried when it is overloaded, out of free quota or retired. Google retires models over time; if the assistant stops answering, check the server log and update these. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | For real users | Where uploaded photos are stored. The bucket must be public. Without it, uploads are kept on the server's disk, which Render wipes on every restart. |
| `SEED_DEMO_DATA`, `SEED_PASSWORD` | No | With `SEED_DEMO_DATA=true`, the server adds the demo sellers, listings and orders at start-up (only what is missing, so testers' changes are kept). The demo accounts use `SEED_PASSWORD` (12+ characters). Turn it off before real users arrive. |

When `client/dist` exists (after `npm run build`), the server also hosts the web app, so the whole app runs as a single service on one address. To host the site elsewhere instead, build it with `VITE_API_URL` set to the API's public URL and set `CLIENT_URL` on the server.

## Deploying to Render

[render.yaml](render.yaml) describes the whole deployment: one web service (website, API and live chat) and a free Postgres database, in Render's Frankfurt region.

1. Sign in to [Render](https://render.com) (signing in with GitHub is easiest).
2. Choose **New → Blueprint**, select this repository and the branch to deploy.
3. When asked, enter `GEMINI_API_KEY` and a `SEED_PASSWORD` of your choice (12+ characters; it's the password of the demo accounts, including `admin@demo.test`, so keep it private).
4. Wait for the first deploy (a few minutes), then open the service's `onrender.com` address.

The server applies database migrations every time it starts. When you are ready for real users: set `SEED_DEMO_DATA` to `false`, add the `SUPABASE_*` variables so photos persist, and create your own admin account by running `create-admin` against the production database from your computer. In Render, copy the database's **External Database URL**, then in the repository folder run (PowerShell shown; see [Scripts](#scripts) for Bash):

```powershell
$env:DATABASE_URL = 'postgres://…external URL…'; $env:DATABASE_SSL = 'true'; $env:ADMIN_PASSWORD = 'a-long-password'
npm run create-admin -w server -- you@example.com "Your Name"
```

Close that terminal afterwards so later commands don't point at production.

Render's free tier is fine for trying things out but not for real users: free web services sleep after 15 minutes without traffic (the next visit takes up to a minute to wake them), and free Postgres databases are deleted after a limited period (30 days at the time of writing).

**Railway** works the same way: create a Postgres database and one service from this repository with build command `npm ci --include=dev && npm run build -w client`, start command `npm start -w server`, and the same variables.

## Security notes

- Passwords are hashed with bcrypt. Tokens expire after 7 days.
- Every request body and query is validated. Prices, totals and stock are computed on the server.
- Anyone can register as a buyer or seller, but admin accounts only come from `create-admin`.
- Real-time connections require a valid token, and each user only receives their own events.
- Sign-in, the assistant, and creating listings, orders, messages and reports are rate-limited.
- Uploads are limited to 5 MB and must really be JPEG, PNG or WebP images; the server checks the file contents, not just the file name.
- Email addresses and phone numbers never appear on public pages. A seller's phone number is only shared with buyers who have ordered from them, and a buyer's delivery phone only with the sellers they ordered from.

## Not included yet

- Online payments (orders are cash on delivery)
- Email verification and password reset by email
- Translations (the interface is English only)
