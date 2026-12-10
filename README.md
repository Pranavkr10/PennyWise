# PennyWise

A MERN personal-finance tracker that **warns you the moment an expense pushes a category over its monthly budget**.

Most people only notice they've overspent at the end of the month. PennyWise lets you record income and expenses, set a monthly limit per category (Food, Travel, Rent…), and get an immediate warning when a new or edited expense crosses that limit. The expense is still saved: PennyWise warns, it doesn't block.

| | |
|---|---|
| **Frontend** | React 19, Vite, React Router, Tailwind CSS v4, Recharts, Axios, react-hot-toast |
| **Backend** | Node.js, Express 5, Mongoose 9, JWT, bcrypt, express-validator, helmet, rate limiting |
| **Database** | MongoDB (Atlas in production; an in-memory MongoDB for local dev and tests) |
| **Tests** | `node:test` + Supertest against a real in-memory MongoDB, 26 API tests |

Live demo: _add the Vercel and Render URLs here after deploying (see [Deployment](#deployment))._

---

## Features and user workflows

1. **Sign up / log in.** You get a JWT. The session survives a page refresh, and an expired or tampered token logs you out.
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

**`server/.env`**

| Variable | Example | Notes |
|---|---|---|
| `PORT` | `5000` | Render/Railway inject this automatically |
| `MONGO_URI` | `mongodb+srv://…/pennywise` | or `memory` for local dev |
| `JWT_SECRET` | 96 random hex chars | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | `7d` | |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin(s), comma-separated |
| `NODE_ENV` | `development` / `production` | Production hides internal error messages |

**`client/.env`**

| Variable | Example | Notes |
|---|---|---|
| `VITE_API_URL` | `https://pennywise-api.onrender.com/api` | Leave unset in dev: Vite proxies `/api` to `localhost:5000` |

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
│   │   ├── middleware/            auth (JWT), validate, error/notFound, rate limit
│   │   ├── controllers/           Thin HTTP layer: parse → call model/service → respond
│   │   ├── services/              budgetAlert, spending, dashboard, analytics (aggregations)
│   │   ├── routes/                One router per resource, mounted under /api
│   │   └── utils/                 AppError, date ranges, money rounding, JWT signing
│   ├── tests/                     API integration tests
│   └── scripts/seed.js            Demo data
└── client/
    └── src/
        ├── api/                   Axios instance + interceptors, one module per resource
        ├── context/               AuthContext (useReducer), PeriodContext (selected month)
        ├── hooks/                 useAsync, useDebounce, useSaveTransaction
        ├── components/            Layout, route guards, forms, banner, charts
        │   └── ui/                Button, Field, Modal, Card, StatCard, States, …
        ├── pages/                 Login, Register, Dashboard, Transactions, Budgets, Analytics, 404
        └── utils/                 Formatting (₹, dates), constants, error helpers
```

---

## How the budget alert works

The logic lives in [`server/src/services/budgetAlert.service.js`](server/src/services/budgetAlert.service.js), not in the controller. Both `POST /api/transactions` and `PUT /api/transactions/:id` call it **after** the transaction has been saved:

1. **Only expenses count.** Income returns `null`.
2. **Find the month.** The month and year come from the transaction's date. Dates are calendar dates stored at UTC midnight, so the month is always the one the user picked.
3. **Look up the budget** for `{ userId, category, month, year }`. If there is none, return `null`.
4. **Add up the month's spend in that category** with an aggregation pipeline (`$match` on the user, type, category and month, then `$group`/`$sum`).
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

🔒 = requires `Authorization: Bearer <token>`.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register` | `{ name, email, password }` → `{ token, user }`. Password needs 8+ chars with a letter and a number. 409 if the email is taken |
| POST | `/auth/login` | `{ email, password }` → `{ token, user }`. 401 with a generic message for a wrong email or password |
| GET 🔒 | `/auth/me` | The current user (used to restore the session on refresh) |
| GET 🔒 | `/transactions` | Query: `type, category, from, to` (YYYY-MM-DD, inclusive), `q` (description search), `page`, `limit` (≤100). Returns `meta: { page, limit, total, totalPages }` |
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
| GET | `/meta/categories` | `{ income: [...], expense: [...] }` |
| GET | `/health` | 200 when the DB is connected, 503 otherwise |

**Status codes:** 400 (validation, bad id, malformed JSON), 401 (missing, invalid or expired token), 404 (not found *or not yours*), 409 (duplicate), 429 (too many login/register attempts), 500.

### Security decisions

- **Ownership is part of every query.** The code uses `findOne({ _id, userId })` and `findOneAndUpdate({ _id, userId }, …)`, never `findById` followed by a check. Another user's id returns **404**, so the API doesn't even confirm the record exists.
- **The user id comes only from the verified JWT** (`req.user.id`). A `userId` in the body or query string is ignored, because controllers read only the fields that passed validation (`matchedData`). Tests cover both cases.
- **Every aggregation starts with `$match: { userId }`.**
- Passwords are hashed with bcrypt (10 rounds). The password field has `select: false`, and the JSON transform strips it as well.
- Other protections: helmet, a CORS allow-list, a 20 kB JSON body limit, and rate limiting on login and register. Search text is regex-escaped, and Express 5's simple query parser blocks `?a[$ne]=` operator injection.

---

## Testing

```bash
npm test          # 26 API integration tests, about 12 s, no external DB needed
npm run lint      # client ESLint
```

The tests start a real in-memory MongoDB, so the aggregation pipelines and unique indexes run for real. The suites are:

- **auth**: register/login, no password leaks, duplicate email, validation, missing/tampered/foreign-secret tokens, JSON 404, malformed JSON.
- **transactions**: CRUD, 10 invalid-input cases, a smuggled `userId` is ignored, filters (type/category/date range/text), regex escaping, pagination.
- **budgets**: no budget, under, exactly at the limit, over, further over; edit recalculation without double counting; warning clears after a delete; income, other categories and other months are ignored; month-boundary dates; one budget per category per month (409).
- **dashboard / analytics**: month totals, floating-point rounding (0.1 + 0.2 = 0.3), empty month, 12 monthly buckets, category split.
- **isolation**: a second user sees empty lists and aggregates, gets 404 on read/edit/delete of the first user's records, and is not affected by the first user's budgets.

### Manual end-to-end check (local, Dec 2026)

These were run by hand in the browser against the local dev build. Rows marked *(API tests)* are covered by the automated suite.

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
| 17 | Tampered JWT in localStorage | ✅ 401, token cleared, redirected to login |
| 18 | 375px mobile viewport | ✅ No horizontal scroll; bottom nav; modals become bottom sheets |

---

## Deployment

**Backend → Render.** You can use the included [`render.yaml`](render.yaml) blueprint, or set it up by hand:

1. Create a MongoDB Atlas M0 cluster. Add a database user, allow network access from `0.0.0.0/0` (Render has no fixed IPs on the free tier), and copy the connection string.
2. Create a Render Web Service with root directory `server`, build command `npm ci --omit=dev` and start command `npm start`. Set health check path to `/api/health`.
3. Set the env vars `NODE_ENV=production`, `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN=7d` and `CLIENT_URL` (the Vercel URL, set after step 5).
4. Check it: `GET https://<api>.onrender.com/api/health` should return `{"success":true,…}`.

**Frontend → Vercel:**

5. Import the repo with root directory `client` (Vite preset). Set `VITE_API_URL=https://<api>.onrender.com/api`.
6. [`client/vercel.json`](client/vercel.json) rewrites every path to `index.html`, so refreshing `/budgets` doesn't 404. For Netlify, `client/public/_redirects` does the same.
7. Set the backend's `CLIENT_URL` to the Vercel URL and redeploy the backend. Without this, CORS blocks the app.

**Smoke test in an incognito window:** register, set a budget, add an expense that exceeds it, and confirm the warning appears.

---

## Known limitations

- **Single currency (₹ INR).** Dates are calendar dates without time of day.
- **Budgets don't roll over.** Each month's budgets are set separately; there is no "copy last month's budgets" yet.
- **Fixed categories.** They are hard-coded on both server and client; users can't add their own.
- **Alerts are per request.** The warning appears in the response to the create or edit that caused it, and on the dashboard and budgets pages. There are no email or push notifications.
- **JWT in `localStorage`.** This keeps the SPA and API easy to host on separate domains, but an XSS bug could read the token. An httpOnly cookie with CSRF protection would be stronger. There are no refresh tokens: after `JWT_EXPIRES_IN` the user logs in again.
- **Rate limiting is per instance.** The limiter keeps its counts in memory, so with several API instances each has its own counter. A shared store such as Redis would fix this.
- **Cold starts.** Render's free tier sleeps when idle, so the first request after a while can take about 30–50 s.
- **No frontend tests.** The UI was checked by hand (table above); automated tests cover the API only.
- **Amounts are stored as JavaScript numbers** (validated to 2 decimal places, with totals rounded to 2 decimals). Storing integer paise or `Decimal128` would be stricter.
