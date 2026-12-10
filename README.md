# PennyWise

A MERN personal-finance tracker that **warns you the moment an expense pushes a category over its monthly budget**.

Most people only notice they've overspent at the end of the month. PennyWise lets you record income and expenses, set a monthly limit per category (Food, Travel, Rent…), and get an immediate warning when a new or edited expense crosses that limit. The expense is still saved: PennyWise warns, it doesn't block.

**Live demo:** https://penny-wise-umber.vercel.app. Log in with the demo account `demo@pennywise.test` / `Demo1234` (fake data). The API runs on Render's free tier (https://pennywise-api-w93d.onrender.com/api/health), so the first request after it has been idle can take about 50 seconds.

| | |
|---|---|
| **Frontend** | React 19, Vite, React Router, Tailwind CSS v4, Recharts, Axios, react-hot-toast |
| **Backend** | Node.js, Express 5, Mongoose 9, JWT in an httpOnly cookie, bcrypt, express-validator, helmet, MongoDB-backed rate limiting |
| **Database** | MongoDB (Atlas in production; an in-memory MongoDB for local dev and tests) |
| **Tests** | API: `node:test` + Supertest against a real in-memory MongoDB, 52 tests. Client: Vitest + React Testing Library, 26 tests |

Live demo: _add the Vercel and Render URLs here after deploying (see [Deployment](#deployment))._

---

## Features and user workflows

1. **Sign up / log in.** The API sets an httpOnly session cookie, which JavaScript cannot read. The session survives a page refresh and renews itself while you're active. Logging out revokes it on the server. If that request fails, you stay signed in and can retry: the browser can't clear an httpOnly cookie itself, so pretending to log out would be misleading.
2. **Record transactions.** Add, edit and delete income or expenses with an amount, category, date and description. You can filter by type, category, date range and description text, and results are paginated.
3. **Set monthly budgets.** Each category can have one limit per month. Progress bars are green under 80%, amber from 80% to 100%, and red when over.
4. **Get a budget alert.** If an expense (new or edited) takes its category over the month's limit, the API returns a `budgetWarning`. The UI shows it as a toast and as an inline banner: *"Food budget exceeded by ₹500. You've spent ₹5,500 of your ₹5,000 Food budget for December 2026."*
5. **Dashboard.** Balance, income and expenses for the selected month. It also shows spending by category, the 5 most recent transactions, and a banner listing any exceeded budgets.
6. **Analytics.** Income vs expenses for each month of a year (with a table view), and the category split for a whole year or a single month.

Every page has its own loading (skeleton), empty and error (with retry) state. The layout works from 375px phones (bottom nav, card lists) up to desktop (sidebar, tables).

---

## Getting started

**Prerequisites:** Node.js 20 or later. MongoDB is **optional** for local development.

```bash
npm run install:all                       # installs server/ and client/
cp server/.env.example server/.env        # then edit it (see below)
npm run dev:api                           # API on http://localhost:5000
npm run dev:client                        # app on http://localhost:5173 (in a second terminal)
```

**No MongoDB installed?** Set `MONGO_URI=memory` in `server/.env`. The API then starts a throwaway in-memory MongoDB. The first run downloads the `mongod` binary, and the data is lost when the API stops. Production refuses this setting.

**Demo data:** with `MONGO_URI` pointing at a real database, `npm run seed --prefix server` creates `demo@pennywise.test` / `Demo1234` with three months of transactions and budgets. Re-running the seed resets that account only.

### Environment variables

**`server/.env`** (see [`server/.env.example`](server/.env.example))

| Variable | Default | Notes |
|---|---|---|
| `PORT` | `5000` | Render/Railway inject this automatically |
| `MONGO_URI` | (required) | Atlas connection string, or `memory` for local dev |
| `JWT_SECRET` | (required) | **At least 32 random characters.** Production refuses to start with a short or placeholder secret. Generate one with `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | `2h` | Session token lifetime. Active sessions are renewed after half of it |
| `JWT_ISSUER` / `JWT_AUDIENCE` | `pennywise-api` / `pennywise-web` | Claims checked on every token |
| `COOKIE_SAME_SITE` | `strict` | `strict` when the app reaches the API on its own origin (the default setup). `none` only for a cross-site API |
| `TRUST_PROXY` | `1` | Proxy hops in front of the API, used to find the client IP for rate limiting |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origins, comma-separated |
| `NODE_ENV` | `development` | `production` hides internal error messages, enforces the secret rules and sets `Secure` on the cookie |

**`client/.env`**: leave `VITE_API_URL` unset. The browser calls `/api` on the app's own origin; Vite proxies that in dev and `vercel.json` rewrites it in production, which keeps the session cookie first-party. See [`client/.env.example`](client/.env.example).

---

## Project structure

```
pennywise/
├── server/
│   ├── src/
│   │   ├── app.js                 Express app (middleware, routes, error handling)
│   │   ├── server.js              Connects to MongoDB, starts listening, graceful shutdown
│   │   ├── config/                env loading/validation, DB connection, category constants
│   │   ├── models/                User, Transaction, Budget (indexes defined in the schema)
│   │   ├── validators/            express-validator rules per resource
│   │   ├── middleware/            auth (cookie/JWT), CSRF guard, validate, error/notFound,
│   │   │                          rate limit + its MongoDB store
│   │   ├── controllers/           Thin HTTP layer: parse → call model/service → respond
│   │   ├── services/              budgetAlert, spending, dashboard, analytics (aggregations)
│   │   ├── routes/                One router per resource, mounted under /api
│   │   └── utils/                 AppError, date ranges, money (paise), tokens, session cookie
│   ├── tests/                     API integration + unit tests
│   └── scripts/seed.js            Demo data
└── client/
    └── src/
        ├── api/                   Axios instance + interceptors, one module per resource
        ├── context/               AuthContext (useReducer), MetaContext (API contract),
        │                          PeriodContext (selected month)
        ├── hooks/                 useAsync, useDebounce, useSaveTransaction
        ├── components/            Layout, route guards, forms, banner, charts
        │   └── ui/                Button, Field, Modal, Card, StatCard, States, …
        ├── pages/                 Login, Register, Dashboard, Transactions, Budgets, Analytics, 404
        ├── test/                  Vitest setup, fixtures, render helper (tests sit next to their code)
        └── utils/                 Formatting (₹, dates), contract-driven validation, error helpers
```

---

## How the budget alert works

The logic lives in [`server/src/services/budgetAlert.service.js`](server/src/services/budgetAlert.service.js), not in the controller. Both `POST /api/transactions` and `PUT /api/transactions/:id` call it **after** the transaction has been saved:

1. **Only expenses count.** Income returns `null`.
2. **Find the month.** The month and year come from the transaction's date. Dates are calendar dates stored at UTC midnight, so the month is always the one the user picked.
3. **Look up the budget** for `{ userId, category, month, year }`. If there is none, return `null`.
4. **Add up the month's spend in that category** with an aggregation pipeline (`$match` on the user, type, category and month, then `$group`/`$sum`). Amounts are integer paise, so the sum is exact.
5. **Compare.** If `spent > monthlyLimit`, return `{ exceeded, category, month, year, limit, spent, overspentBy }`. Exactly hitting the limit is not a warning.

**Why check after saving, not before?** The saved transaction is already in the total, and on an edit its *old* amount is already gone. So create and edit share one code path, and an edited expense is never double-counted. (The usual alternative is "existing spend minus the edited row plus the new amount".) The transaction is never blocked or rolled back. The API reports, and the user decides.

Example response from `POST /api/transactions`:

```json
{
  "success": true,
  "data": { "id": "…", "type": "expense", "amount": 2500, "category": "Food", "date": "2026-12-10T00:00:00.000Z" },
  "budgetWarning": { "exceeded": true, "category": "Food", "month": 12, "year": 2026, "limit": 5000, "spent": 5500, "overspentBy": 500 }
}
```

---

## API reference

Base URL: `/api`. Every response uses one of two shapes:

```json
{ "success": true,  "data": … , "meta": { … } }
{ "success": false, "message": "Human readable", "errors": [{ "field": "amount", "message": "…" }] }
```

Amounts are sent and returned in rupees with at most 2 decimals, up to ₹100 crore. Dates are **calendar days in exactly `YYYY-MM-DD` form**, years 2000–2100. Times and timezone offsets are rejected rather than converted, because converting could move an expense into another month and change its budget alert. Impossible days such as `2026-02-29` are rejected too.

🔒 = requires a session. Browsers use the `pw_session` httpOnly cookie that login/register set. Scripts can send the same token as `Authorization: Bearer <token>`.

**CSRF:** every `POST`/`PUT`/`DELETE` that isn't Bearer-authenticated must send `X-Requested-With: XMLHttpRequest`. Otherwise the API returns 403. In Postman, add that header and let the cookie jar keep the session.

| Method | Endpoint | Description |
|---|---|---|
| GET | `/meta` | The validation contract: `categories { income, expense }` and `rules` (amount, description, name, password, year). The client builds its dropdowns and form checks from it |
| POST | `/auth/register` | `{ name, email, password }` → `{ user }` and sets the session cookie. 409 if the email is taken |
| POST | `/auth/login` | `{ email, password }` → `{ user }` and sets the cookie. 401 with a generic message for a wrong email or password |
| POST | `/auth/logout` | Revokes all of the user's sessions and clears the cookie. Safe to call when already logged out |
| GET 🔒 | `/auth/me` | The current user (used to restore the session on refresh) |
| GET 🔒 | `/transactions` | Query: `type, category, from, to` (YYYY-MM-DD, inclusive; 400 if `from` is after `to`), `q` (description search), `page`, `limit` (≤100). Returns `meta: { page, limit, total, totalPages }` |
| POST 🔒 | `/transactions` | `{ type, amount, category, date, description? }` → `{ data, budgetWarning }` |
| GET 🔒 | `/transactions/:id` | One transaction |
| PUT 🔒 | `/transactions/:id` | Full replacement (same body as POST) → `{ data, budgetWarning }` |
| DELETE 🔒 | `/transactions/:id` | → `{ id }` |
| GET 🔒 | `/budgets?month=&year=` | Budgets for that month (defaults to the current month), each with `spent, remaining, percentUsed, exceeded` |
| POST 🔒 | `/budgets` | `{ category, monthlyLimit, month, year }`. 409 if that category already has a budget for that month |
| PUT 🔒 | `/budgets/:id` | `{ monthlyLimit }` |
| DELETE 🔒 | `/budgets/:id` | → `{ id }` |
| GET 🔒 | `/dashboard/summary?month=&year=` | `totalIncome, totalExpenses, balance, savingsRate, overallBalance, transactionCount, categoryBreakdown[], recentTransactions[], budgets: { total, exceeded[] }` |
| GET 🔒 | `/analytics/monthly?year=` | 12 buckets `{ month, income, expense, net }` + yearly totals |
| GET 🔒 | `/analytics/categories?year=&month=` | Expense split by category for a year, or for one month if `month` is given |
| GET | `/health` | 200 when the DB is connected, 503 otherwise |

**Status codes:** 400 (validation, bad id, bad date or reversed date range, malformed JSON), 401 (no session, invalid/expired/revoked token), 403 (missing CSRF header), 404 (not found *or not yours*), 409 (duplicate), 429 (rate limited), 500.

### Security decisions

**Sessions**
- **The token is never readable by JavaScript.** It lives in an `HttpOnly` cookie with `SameSite=Strict`, `Path=/api`, and `Secure` in production. An XSS bug can't steal it.
- **The cookie is first-party.** In production, Vercel rewrites `/api/*` to Render, so the browser only ever talks to the app's own origin. This avoids the third-party-cookie blocking in Safari that a cross-site API would hit.
- **CSRF:** `SameSite=Strict`, plus a required `X-Requested-With` header on state-changing requests (the OWASP custom-header pattern). A cross-site form can't add that header, and a cross-site `fetch` that tries triggers a CORS preflight, which the allow-list rejects. This also blocks login CSRF.
- **Tokens are short-lived (2h) with sliding renewal.** An active user gets a fresh cookie after half the lifetime, so nobody is logged out mid-session.
- **Logout revokes on the server.** It bumps `tokenVersion` on the user, which invalidates every token issued so far, including any copy taken from another device.
- **Tokens are strictly verified.** The algorithm is pinned to HS256 (`alg: none` and HS512 are rejected), and `iss`, `aud` and `exp` are checked. Production refuses to start with a `JWT_SECRET` shorter than 32 characters or a placeholder value.
- **The client sends a CSP** (`script-src 'self'`, `connect-src 'self'`, `frame-ancestors 'none'`, …) and other security headers from `vercel.json`. They were tested against the production build with `vite preview`.

**Data isolation**
- **Ownership is part of every query.** The code uses `findOne({ _id, userId })`, never `findById` followed by a check. Another user's id returns **404**, so the API doesn't even confirm the record exists.
- **The user id comes only from the verified token** (`req.user.id`). A `userId` in the body or query string is ignored, because controllers read only validated fields (`matchedData`). Every aggregation starts with `$match: { userId }`.

**Data integrity**
- **Money is integer paise** (`amountPaise`, `monthlyLimitPaise`), so sums are exact. The API still speaks rupees; conversion happens only at the boundary.
- **The schema enforces the same rules as the validators:** category enums (including the type ↔ category match), integer paise within bounds, dates in 2000–2100, and lengths. A script or future endpoint that bypasses HTTP still can't store bad data. Updates go through `document.save()` so every check runs, and a budget's category, month and year can't be changed.
- **Indexes match the query shapes:** `{userId, date}` for lists and month totals, `{userId, type, date}` for expense aggregations, and `{userId, type, category, date}` for the budget alert. A test checks with `explain()` that each shape uses its index and never a collection scan.

**Abuse limits**
- **Rate limits are shared across instances.** Counts live in a MongoDB collection (atomic update, TTL cleanup), so every API instance sees the same numbers without a Redis to run.
- **Separate limits:** login allows 10 *failed* attempts per 15 minutes per IP + email; registration allows 5 per hour per IP.
- **Other protections:** helmet, a CORS allow-list, a 20 kB JSON body limit, regex-escaped search text, and Express 5's simple query parser, which blocks `?a[$ne]=` operator injection.

## Testing

```bash
npm test                     # API: 52 tests, about 15 s, no external DB needed
npm test --prefix client     # Client: 26 tests (Vitest + React Testing Library)
npm run lint                 # client ESLint
```

**API** (a real in-memory MongoDB, so aggregations, indexes and the rate-limit store run for real):

- **auth**: httpOnly cookie attributes; no token or hash in response bodies; cookie session; logout revokes old tokens; CSRF header required, including on login; tampered, foreign-secret, wrong-issuer, wrong-audience, HS512, `alg:none` and expired tokens rejected; sliding renewal.
- **rate limiting**: lockout after 10 failed logins, scoped to one email; successful logins not counted; counts shared between two app instances; window expiry; 20 concurrent increments counted exactly.
- **calendar dates**: timestamps and offsets rejected, including `2026-03-31T23:30:00-05:00`, which would otherwise count toward April; impossible days rejected; leap day accepted; dates stored at UTC midnight and counted in their own month; year edges; list filters reject datetimes, repeated params and reversed ranges, and a one-day range includes that day.
- **transactions**: CRUD, invalid input cases, a smuggled `userId` is ignored, filters, regex escaping, pagination.
- **budgets / alert**: no budget, under, exactly at the limit, over, further over; edit recalculation without double counting; warning clears after a delete; income, other categories and other months are ignored; month-boundary dates; 409 on duplicates.
- **models**: schema rejects unknown or mismatched categories, fractional paise, out-of-range amounts and dates; budget key is immutable; paise stored, rupees served.
- **dates / money**: December and leap-February month ranges, 2000/2100 boundaries, the inclusive "to" day, paise conversion (0.29 → 29, 0.1 + 0.2 = 0.3).
- **indexes**: `explain()` shows each query shape uses its intended index.
- **dashboard / analytics** and **isolation** (a second user can't see or modify the first user's data).

**Client:**

- **route guards**: spinner while restoring the session, redirect when logged out, bounce away from `/login` when logged in.
- **AuthContext / Layout**: restores the session via `/auth/me`; nothing in localStorage; signs out on a 401 event; signs out only after the server confirms logout. A failed logout keeps you signed in, shows an error and allows a retry; the button is disabled while the request runs.
- **TransactionFormModal**: inline errors block submit; numeric payload; categories from the contract; server field errors shown; pre-filled when editing.
- **Transactions page**: error state with a working retry; empty state; budget-warning banner after an over-budget save; filters reset to page 1; a reversed date range is flagged inline and never sent.
- **PeriodContext**: rolls over year boundaries and stays inside 2000–2100.
- **validation helpers**: driven by the contract's rules.

### Manual end-to-end check (local, Dec 2026)

These were run by hand in the browser against the local dev build. After the cookie-auth change, rows 1, 3, 8 and 17 were re-run, plus: `document.cookie` and localStorage are empty while logged in; a request without the CSRF header gets 403; logout makes `/auth/me` return 401; and the production build runs under the CSP with no violations. Rows marked *(API tests)* are covered by the automated suite.

| # | Flow | Result |
|---|---|---|
| 1 | Register a new user | ✅ Lands on the dashboard with empty states |
| 2 | Log in with a wrong password | ✅ "Invalid email or password", no token stored |
| 3 | Refresh while logged in | ✅ Stays logged in |
| 4 | Open `/dashboard` while logged out | ✅ Redirects to `/login` |
| 5 | Add an expense with no budget set | ✅ No warning *(API tests)* |
| 6 | Set a Food budget of ₹5000 | ✅ Appears with a 0% green bar |
| 7 | Add a ₹3000 Food expense | ✅ No warning |
| 8 | Add a ₹2500 Food expense | ✅ **Banner and toast: "Food budget exceeded by ₹500"**, transaction saved |
| 9 | Add a ₹100 Food expense | ✅ ₹600 over *(API tests)* |
| 10 | Edit the ₹2500 expense to ₹1500 | ✅ Saved, no warning (₹4500 of ₹5000) |
| 11 | Delete a transaction | ✅ Totals update, warning clears *(API tests)* |
| 12 | Add income | ✅ Balance updates; expense charts unaffected |
| 13 | Filters | ✅ *(API tests)* |
| 14 | Analytics vs data | ✅ ₹1,30,000 income / ₹77,200 expenses match the entered data |
| 15 | Different month | ✅ Budgets and dashboard are scoped by month *(API tests)* |
| 16 | Second user | ✅ Cannot see or modify the first user's data *(API tests)* |
| 17 | Tampered or revoked session | ✅ 401 → redirected to login (cookie tampering is covered by API tests) |
| 18 | 375px mobile viewport | ✅ No horizontal scroll; bottom nav; modals become bottom sheets |

---

## Deployment

**Backend → Render.** You can use the included [`render.yaml`](render.yaml) blueprint, or set it up by hand:

1. Create a MongoDB Atlas M0 cluster. Add a database user, allow network access from `0.0.0.0/0` (Render has no fixed IPs on the free tier), and copy the connection string.
2. Create a Render Web Service with root directory `server`, build command `npm ci --omit=dev` and start command `npm start`. Set health check path to `/api/health`.
3. Set the env vars `NODE_ENV=production`, `MONGO_URI`, a strong `JWT_SECRET` (the blueprint generates one), `CLIENT_URL` (the Vercel URL) and `TRUST_PROXY=2` (Vercel's proxy plus Render's).
4. Check it: `GET https://<api>.onrender.com/api/health` should return `{"success":true,…}`.

**Frontend → Vercel:**

5. **Edit [`client/vercel.json`](client/vercel.json): replace `https://YOUR-API.onrender.com` with your Render URL.** The rewrite serves the API on the app's own origin, which keeps the session cookie first-party. The same file adds the SPA fallback (so refreshing `/budgets` doesn't 404) and the CSP and security headers.
6. Import the repo with root directory `client` (Vite preset). Leave `VITE_API_URL` unset.

**Smoke test in an incognito window:** register, set a budget, add an expense that exceeds it, and confirm the warning appears. Then refresh (you stay logged in) and log out.

> Not verified here: the deployment itself, and how Vercel's rewrite forwards the client IP. `TRUST_PROXY=2` assumes Vercel passes the client address in `X-Forwarded-For`. If the rate limiter appears to treat all users as one IP, adjust it. The login limit is also keyed by email, so account protection doesn't depend on it.

## Known limitations

- **Single currency (₹ INR).** Dates are calendar dates without time of day.
- **Budgets don't roll over.** Each month's budgets are set separately; there is no "copy last month's budgets" yet.
- **Fixed categories.** They are defined once on the server and served to the client via `/api/meta`, but users can't add their own.
- **Alerts are per request.** The warning appears in the response to the create or edit that caused it, and on the dashboard and budgets pages. There are no email or push notifications.
- **Logout is global and needs the server.** It ends the session on every device, and it can't complete offline: you stay signed in until the request succeeds. There is no per-device session list.
- **The CSP keeps `style-src 'unsafe-inline'`.** react-hot-toast injects its styles at runtime. Scripts stay locked to `'self'`.
- **Cold starts.** Render's free tier sleeps when idle, so the first request after a while can take about 30–50 s.
- **No full end-to-end tests.** API and component tests are automated. The full browser flow was checked by hand (table above); a Playwright suite would be the next step.
