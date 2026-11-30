# Toumaï Market

Toumaï Market is a web marketplace for Chad, where farmers, fishers and other food producers sell directly to the people who buy their food. Sellers list what they have, buyers order and talk with them in a live chat, and payment happens in cash when the order is delivered.

It is a working prototype. Everything described here works and can be tried with demo data, but a few things still stand between it and real customers. They are listed under [Current stage](#current-stage).

## Why I built it

I built Toumaï Market for my country, Chad. We have many sellers, but there is no easy way for them to sell their products across the country. A business can succeed when people see it, but most sellers are not seen, so they struggle to sell, and many cannot get a fair price because the market is hard for them to reach.

For buyers, it is not always easy to get up and go to the market just to buy a product, and once you are there, you may not know where the thing you want is sold.

I have noticed that in countries like China and the United States, people order what they need directly from their phones without going out. The same is already true in parts of Africa: in Rwanda, for example, I have seen that people can stay at home and order what they want. So I decided to build a website where people in Chad can see products online from their house and order them if they want.

The idea is that a seller in any city can show their products to people across the country, reach more customers and get a fair price. A buyer can type the name of what they want, see who sells it and at what price, compare many sellers' products from their phone, choose the best option, and contact the seller directly to buy it.

The first version of the project also set four goals that still guide it: bring producers and buyers onto one platform, build trust through profiles, ratings, reviews and reporting, make ordering quick with clear listings and a simple checkout, and let people use the app in the language they are most comfortable with. This version covers the first three, and translations are the next step.

## How the app approaches the problem

**Being seen from any town.** Sellers create listings with a photo, a price per unit, the quantity they have and the town the product comes from. Once a listing is published, buyers anywhere in the country can find it, not only people who live nearby.

**Finding and comparing.** Instead of walking around a market without knowing where a product is sold, a buyer types what they want and sees every matching listing with its price, stock and town. Results can be filtered by category, price, town and availability, and sorted by price or by the seller's rating, so it is easy to compare and choose. Buyers can also ask the assistant in their own words, for example "fish under 3 000 CFA".

**Trust.** Every seller has a public page with their listings, rating, number of delivered orders and reviews. A review can only come from a buyer whose order was delivered, and only once per order, so ratings reflect real sales. Anyone can report a listing or a seller, and admins can take listings down or suspend accounts. Phone numbers stay private until two people have an order together.

**Talking before and after buying.** Buyers and sellers chat in real time, with photos, typing indicators, online status and read receipts. Each conversation also shows the listings being discussed and the orders between the two people, so a question about delivery stays next to the order it is about.

**Ordering from home.** A buyer can order without leaving home, even from several sellers in one checkout. Each seller receives a separate order, accepts it, marks it ready and then delivered, and the buyer sees every step as it happens. The buyer can cancel until the seller accepts, and the seller can cancel until the order is ready; in both cases the stock goes back on sale. Payment is cash on delivery, because online payment was deliberately left out of this version.

**Selling.** The seller dashboard shows new orders waiting for an answer, sales over the last 30 days, and every listing with its stock, which the seller can change in place. While writing a listing, the seller sees a preview of how it will look to buyers.

**Asking the assistant.** The assistant uses Google's Gemini API to answer questions about products and farming, and it searches the live catalog to show matching listings. It runs on Gemini's free tier, which is slow at busy times and allows only a small number of requests per day, so when Gemini is unavailable, the assistant still answers product questions with a plain catalog search.

**Phones first.** Since the point is that people can order from their phone, the screens were designed for a phone before a computer: a bottom tab bar, filters and dialogs that slide up from the bottom, a full-screen chat, and an "Add to cart" button that stays within reach.

## The first version, and why I rebuilt it

This is the second version of the project. The first one is still in this repository's history on the `main` branch. It already had listings, chat, reviews, reports, an admin dashboard, an AI assistant, and French and Arabic translations. Looking at it again as an app that real people would rely on showed that it worked as a demo but was not ready for real users. Account roles and the live chat were not properly protected, the server accepted prices sent by the browser, stock never went down after an order, sellers could not see what had been ordered, and the hosting setup could not keep live chat connections or uploaded photos.

I rebuilt it from scratch with the same technologies. In this version:

- admin accounts can only be created from the command line;
- every live connection has to prove who it is;
- the server calculates prices and reserves stock itself;
- orders move through clear steps that both sides can follow;
- reviews require a delivered order;
- the app runs on a host that supports live connections.

## Current stage

Toumaï Market is a prototype that runs on free hosting with demo data. Before it could serve real buyers and sellers, it needs:

- online payment, since every order is currently paid in cash on delivery;
- French and Arabic, Chad's official languages, which the first version had and this one does not have yet;
- email verification and password reset by email;
- paid hosting and a paid Gemini key. Free Render services go to sleep after 15 minutes without visitors, free Supabase projects are paused after a period without activity, and the free Gemini tier only answers a few dozen questions a day.

## How it is built

The project is one repository with two npm workspaces: a React web app in `client/` and an Express API in `server/`. In production, one Node server hosts the website, the API and the live chat together, so the whole app runs as a single service. Data is stored in Postgres (SQLite during development). The database schema changes through migrations, so an update never has to wipe existing data.

| Part | Technology |
| --- | --- |
| Web app | React 18, Vite, Tailwind CSS, React Router 7, TanStack Query, Socket.IO client |
| API | Node.js 20+, Express 5, Sequelize, Zod, Socket.IO, JWT, Multer |
| Database | Postgres in production, SQLite locally, migrations with Umzug |
| AI assistant | Google Gemini REST API with function calling (`gemini-3.6-flash`, with fallback models) |
| Images | Supabase Storage when configured, otherwise the server's disk |
| Tests | node:test, supertest and socket.io-client |

Several technical decisions come directly from the problems above:

- **The server decides prices and stock.** The browser only sends which listings and how many. The server reads the prices from the database and reserves stock inside a transaction, so nobody can change a price and two buyers cannot both buy the last item.
- **Orders keep their history.** Each order copies the product's name, price and unit, and records when it was accepted, made ready, delivered or cancelled. Editing or removing a listing later does not change past orders.
- **Ratings come from real orders.** Reviews are linked to delivered orders, one per order, and a seller's rating is recalculated from them.
- **Private details stay private.** Email addresses never appear on public pages. A seller's phone number is only shown to buyers who ordered from them, and a buyer's delivery phone only to those sellers.
- **Live updates are authenticated.** Messages, typing indicators and order updates travel over Socket.IO. Every connection must present a valid login token, and each user only receives their own events.
- **The assistant expects a slow free tier.** If Gemini has not answered after 12 seconds, a second model is asked in parallel and the first answer is used. If nothing answers within 75 seconds, or the daily quota is used up, a catalog search answers instead.
- **Uploads are checked by their content.** Photos must really be JPEG, PNG or WebP (the server reads the file itself, not only its name) and at most 5 MB.

Passwords are hashed with bcrypt, and login tokens expire after 7 days. Every request is validated. Signing in, using the assistant, and creating listings, orders, messages or reports are rate-limited.

## Project layout

```
client/              React web app
  src/pages/         One file per screen (marketplace, product, messages, seller dashboard, admin, …)
  src/components/    Shared interface pieces and the botanical illustrations
  src/context/       Sign-in, cart, notifications and live (presence, typing) state
  src/lib/           API client, constants and formatting
  src/assets/        Hero and category photos
server/              Express API
  src/routes/        One router per resource (auth, products, orders, conversations, admin, …)
  src/models/        Database models
  src/migrations/    Database schema changes (add new files, never edit ones already shipped)
  src/services/      Gemini assistant, image storage, live events
  src/scripts/       seed, migrate, create-admin
  seed-data/         Photos used by the demo data
  test/              API and live-event tests
render.yaml          Deployment to Render, with Supabase
```

## Running it locally

You need Node.js 20.17 or newer.

```bash
npm install                          # installs the client and the server
cp server/.env.example server/.env   # then set JWT_SECRET (see the comment in the file)
npm run seed                         # optional: demo accounts and listings
npm run dev                          # API on :5000, web app on http://localhost:5173
```

During development, the web app forwards `/api` requests to the API, so the client needs no configuration.

### Demo data

`npm run seed` creates five sellers with 146 listings (with photos), three buyers, a month of delivered orders and reviews, a few open orders and two conversations. The demo sellers are based in towns in Chad, and prices are in CFA francs. Locally, every demo account uses the password `demo-password`. Running the seed again is safe, because it never touches accounts that people created themselves.

| Email | Role |
| --- | --- |
| `buyer@demo.test` (also `mahamat@`, `zenaba@`) | Buyer |
| `amina@demo.test` (vegetables), `moussa@` (grains), `fatime@` (fish and dairy), `oumar@` (livestock), `achta@` (Sahel products) | Seller |
| `admin@demo.test` | Admin |

### The assistant

To try the assistant, get a free key from [Google AI Studio](https://aistudio.google.com/apikey) and set `GEMINI_API_KEY` in `server/.env`. Without a key, the rest of the app works normally and the assistant answers with a catalog search.

The free tier is fine for trying the assistant, but not for real users. When this was written, a free key allowed about 20 requests per model per day, and a product question uses two of them (one to search, one to answer). Replies often take 10 to 60 seconds at busy times. Under Google's [Gemini API terms](https://ai.google.dev/gemini-api/terms), prompts and replies on the free tier may also be used to improve Google's products. Before launch, enable billing for the key's Google Cloud project. Current limits are listed at https://ai.google.dev/gemini-api/docs/rate-limits.

## Scripts

Run these from the repository root:

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the API and the web app, reloading on changes |
| `npm test` | Runs the API tests |
| `npm run lint` | Checks the web app's code |
| `npm run build` | Builds the web app into `client/dist` |
| `npm run seed` | Adds or refreshes the demo data (on a production database, it requires `SEED_PASSWORD`) |

Server-only commands:

- `npm run migrate -w server` applies database migrations.
- `npm run create-admin -w server -- you@example.com "Your Name"` creates an admin account, or makes an existing account an admin. A new account takes its password from the `ADMIN_PASSWORD` environment variable, which needs at least 12 characters:

  ```bash
  ADMIN_PASSWORD='a-long-password' npm run create-admin -w server -- you@example.com "Your Name"      # macOS, Linux, Git Bash
  ```
  ```powershell
  $env:ADMIN_PASSWORD = 'a-long-password'; npm run create-admin -w server -- you@example.com "Your Name"   # Windows PowerShell
  ```

The tests use an in-memory SQLite database by default. To run them against Postgres, set `DATABASE_URL` to an empty database before running `npm test`.

## Deploying to Render

[render.yaml](render.yaml) describes the deployment: one web service in Render's Frankfurt region for the website, API and live chat. The database and uploaded photos are kept in [Supabase](https://supabase.com).

1. Create a Supabase project, or use one you already have. The app talks to Postgres directly, so turn off the project's **Data API** to keep the tables from being readable through it.
2. In **Storage**, create a public bucket, for example `uploads`, or pick a public one you already have.
3. Sign in to [Render](https://render.com) with GitHub.
4. Click **New**, choose **Blueprint**, then select this repository and the branch to deploy.
5. When Render asks, enter:
   - `DATABASE_URL`: the **Session pooler** connection string from Supabase's **Connect** button, with the database password filled in;
   - `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`: from the Supabase project's API settings;
   - `SUPABASE_STORAGE_BUCKET`: the bucket's name;
   - `GEMINI_API_KEY`: your Gemini key;
   - `SEED_PASSWORD`: at least 12 characters. It becomes the password of every demo account, including `admin@demo.test`, so keep it private.
6. Wait for the first deploy, which takes a few minutes, then open the service's `onrender.com` address.

The server applies database migrations every time it starts. Before real users arrive:

- set `SEED_DEMO_DATA` to `false`;
- create your own admin account by running `create-admin` from your computer against the production database.

To create the admin account, use the same Supabase connection string and run the following in the repository folder (PowerShell shown; see [Scripts](#scripts) for Bash):

```powershell
$env:DATABASE_URL = 'postgres://…Supabase connection string…'; $env:DATABASE_SSL = 'true'; $env:ADMIN_PASSWORD = 'a-long-password'
npm run create-admin -w server -- you@example.com "Your Name"
```

Close that terminal afterwards so that later commands do not point at the production database.

**Railway** works the same way: create one service from this repository, with the build command `npm ci --include=dev && npm run build -w client`, the start command `npm start -w server`, and the same variables.

## Configuration

Server settings live in `server/.env`, and every option is explained in [server/.env.example](server/.env.example).

| Variable | Required | Purpose |
| --- | --- | --- |
| `JWT_SECRET` | Yes | Signs login tokens. Use at least 32 random characters in production. |
| `DATABASE_URL` | In production | Postgres connection string. Leave it empty locally to use SQLite. |
| `DATABASE_SSL` | No | Set to `true` if your Postgres provider requires SSL. |
| `CLIENT_URL` | Only if the website is hosted separately | The website's address, allowed by CORS. Separate several addresses with commas. |
| `GEMINI_API_KEY` | For the assistant | Google AI Studio key. |
| `GEMINI_MODEL`, `GEMINI_FALLBACK_MODELS` | No | The main model and the fallbacks tried when it is busy, out of free quota or retired. Google retires models over time, so if the assistant stops answering, check the server log and update these. |
| `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET` | For real users | Where uploaded photos are stored. The bucket must be public. Without it, uploads are kept on the server's disk, which Render wipes on every restart. |
| `SEED_DEMO_DATA`, `SEED_PASSWORD` | No | With `SEED_DEMO_DATA=true`, the server adds any missing demo sellers, listings and orders when it starts, and keeps changes that testers made. The demo accounts use `SEED_PASSWORD` (at least 12 characters). |

When `client/dist` exists (after `npm run build`), the server also hosts the website. To host the website somewhere else instead, build it with `VITE_API_URL` set to the API's public address, and set `CLIENT_URL` on the server.

## Photo credits

All photos are openly licensed. See [server/seed-data/CREDITS.md](server/seed-data/CREDITS.md) for the demo product photos and [client/src/assets/CREDITS.md](client/src/assets/CREDITS.md) for the photos used in the interface.

## Author

Designed and built by Adossi Fred William ([Adossi-design](https://github.com/Adossi-design) on GitHub).
