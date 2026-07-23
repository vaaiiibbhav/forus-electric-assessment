# Stockroom — Inventory Management

Full-stack inventory manager. Users sign up, log in, and manage a private parts
catalogue with SKU, quantity and category tracking, plus low-stock warnings.

TypeScript end to end: **React (Vite) + Tailwind CSS v4** on the front, **Express 5 +
Mongoose (MongoDB Atlas)** on the back, JWT auth with bcrypt-hashed passwords.

```
.
├── client/     React + Vite + Tailwind v4
├── server/     Express + Mongoose + Zod
└── package.json    runs both together
```

---

## Quick start

```bash
git clone <repo> && cd "ForusElectric Assesment"

npm run install:all          # root + client + server

cp server/.env.example server/.env    # then fill in MONGO_URI and JWT_SECRET
cp client/.env.example client/.env    # optional — defaults work for local dev

npm run seed                 # optional demo catalogue (see below)
npm run dev                  # API on :5000, client on :5173
```

Open <http://localhost:5173>.

The Vite dev server proxies `/api` to `http://localhost:5000`, so there is no CORS
setup to do locally.

### Environment

`server/.env` — see [server/.env.example](server/.env.example):

| Variable | Required | Notes |
| --- | --- | --- |
| `MONGO_URI` | yes | Atlas connection string. Whitelist your IP under Network Access. |
| `JWT_SECRET` | yes | 32+ characters. `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `PORT` | no | Defaults to `5000`. |
| `JWT_EXPIRES_IN` | no | Defaults to `7d`. |
| `CLIENT_URL` | no | Allowed CORS origin(s), comma-separated. Defaults to the Vite dev server. |

The server validates these at startup and exits with a message naming exactly what
is missing, rather than failing later on the first login.

`client/.env` only needs `VITE_API_URL` when the client and API are deployed to
different origins; locally the proxy handles it.

### Demo data

```bash
npm run seed
```

Creates 15 parts across four categories — several deliberately at or below their
reorder point so the warning panel is populated on first load — and an account:

```
demo@forus.dev  /  Demo1234
```

Re-runnable: it clears the previous demo account and its products first, leaving
any other accounts untouched.

---

## Scripts

Run from the repository root:

| Command | Does |
| --- | --- |
| `npm run dev` | Runs API and client together |
| `npm run build` | Type-checks and builds both for production |
| `npm test` | Server integration tests |
| `npm run seed` | Loads the demo catalogue |
| `npm run typecheck` | Type-checks both packages |

---

## Tests

```bash
npm test
```

48 integration tests drive the real Express app through supertest against
**`mongodb-memory-server`** — no Atlas connection, credentials or network access
needed, so they run on a clean checkout.

The first run downloads a small MongoDB binary (version pinned in
[server/vitest.config.ts](server/vitest.config.ts) for reproducibility, cached
in your home directory afterwards); later runs start in a second or two.

They cover the auth flow (hashing, duplicate emails, bad credentials, token
handling) and product CRUD, including the cases that matter most:

- a password is never returned, and is stored as a bcrypt hash
- login answers identically for an unknown email and a wrong password
- a duplicate SKU is rejected for its owner but **accepted for a different user**
- one user's products are invisible to another — `404`, not `403`, on read,
  update and delete

---

## API

Base URL `/api`. All responses use one envelope:

```jsonc
// success
{ "success": true, "data": { /* ... */ } }

// failure
{
  "success": false,
  "message": "Validation failed",
  "errors": [{ "field": "quantity", "message": "Quantity cannot be negative" }]
}
```

`errors` is a flat field → message list, which is what lets the client attach a
server-side failure to the exact input that caused it.

### Auth

| Method | Route | Auth | Success | Failures |
| --- | --- | --- | --- | --- |
| POST | `/auth/signup` | — | `201` `{ user, token }` | `400` validation · `409` email taken |
| POST | `/auth/login` | — | `200` `{ user, token }` | `400` validation · `401` bad credentials |
| GET | `/auth/me` | ✅ | `200` `{ user }` | `401` missing/expired/invalid token |

### Products — all routes require auth

| Method | Route | Success | Failures |
| --- | --- | --- | --- |
| GET | `/products` | `200` `{ products, count }` | `400` bad query |
| POST | `/products` | `201` `{ product }` | `400` · `409` duplicate SKU |
| GET | `/products/:id` | `200` `{ product }` | `404` |
| PUT | `/products/:id` | `200` `{ product }` | `400` · `404` · `409` |
| DELETE | `/products/:id` | `204` | `404` |

`GET /products` accepts optional query parameters:

| Param | Values | Notes |
| --- | --- | --- |
| `search` | any string | Case-insensitive, matches **name or SKU**. Regex metacharacters are escaped. |
| `category` | exact name | |
| `lowStock` | `true` / `false` | Items where `quantity <= lowStockThreshold` |
| `sort` | `name`, `quantity`, `createdAt` | Prefix with `-` to reverse. Default `-createdAt`. |

`PUT` takes a partial body, so adjusting stock is just `{ "quantity": 12 }`.

### Try it

```bash
# Sign up and keep the token
TOKEN=$(curl -s -X POST http://localhost:5000/api/auth/signup \
  -H 'Content-Type: application/json' \
  -d '{"name":"Alex Mercer","email":"alex@example.com","password":"Password123"}' \
  | node -pe 'JSON.parse(require("fs").readFileSync(0)).data.token')

# Create a product
curl -s -X POST http://localhost:5000/api/products \
  -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"sku":"ELC-1001","name":"ESP32 Module","quantity":6,"category":"Electronics","lowStockThreshold":40}'

# Without a token — 401
curl -s -i -X POST http://localhost:5000/api/products \
  -H 'Content-Type: application/json' -d '{}' | head -1
```

---

## How it works

### Data model

**User** — `name`, `email` (unique, lowercased), `password`, timestamps. The
password field is `select: false`, so it is never loaded unless a query opts in,
and a `toJSON` transform strips it on the way out. Hashing happens in a
`pre('save')` hook, so it cannot be forgotten at a call site.

**Product** — `sku`, `name`, `quantity` (≥ 0, integer), `category`,
`lowStockThreshold` (default 10), `userId`, timestamps.

```ts
productSchema.index({ userId: 1, sku: 1 }, { unique: true })
```

SKUs are unique **per owner**, so two users can each stock `SKU-001`. Every query
filters on `userId`, and a product owned by someone else is reported as `404`
rather than `403` — a `403` would confirm that the id exists.

### Request pipeline

```
route → validate(zodSchema) → protect → controller → service → model
                    ↓                                    ↓
              400 + field errors                   ApiError / Mongo error
                                                          ↓
                                                    errorHandler
```

Controllers stay thin — parse, delegate, respond. All business logic and every
database access lives in `services/`, which is the seam new endpoints extend.

Validation runs before the controller, so controllers only ever see well-formed,
fully typed input. One error handler maps `ApiError`, Mongo duplicate-key (11000),
Mongoose validation and cast errors onto status codes; anything unrecognised
becomes a generic `500` so internals never leak.

### Auth on the client

`AuthContext` holds `{ user, status }` where status is
`loading | authenticated | anonymous`.

The `loading` state is the important one. On boot the app has a token in
`localStorage` but no user object, so it calls `GET /auth/me` to trade one for the
other. Until that resolves, `ProtectedRoute` renders a spinner instead of deciding
— without it, the first render sees `user === null` and bounces you to `/login`
every time you refresh the dashboard.

An Axios response interceptor turns any `401` into a full logout, so an expired
token cannot leave the UI half-authenticated. Requests to the login and signup
endpoints are exempt: a `401` there means "wrong password", and belongs to the
form.

### The stock gauge

Each row carries a small gauge, and the reorder mark sits at the **same
x-position on every row**. The marks line up into a single vertical line, so any
bar stopping short of it is a part that needs ordering — readable at a glance
without comparing numbers row by row.

The fill is scaled against each item's own threshold rather than a shared maximum,
because the useful comparison is "how does this part stand against its own reorder
point", not "how does a reel of resistors compare to a box of calipers".

Stock state is defined once, in `features/products/stock.ts`, so the warning
panel, the badge and the gauge can never disagree.

---

## Notes on scope

Tier 1. The structure leaves room for the obvious next features without a refactor:

| Next feature | Where it attaches |
| --- | --- |
| Pagination | `listProducts` in `server/src/services/product.service.ts` + `listProductsSchema` |
| Stock movement history | New `StockMovement` model; write to it from `updateProduct` in the service |
| CSV import/export | New route + service; reuse `createProductSchema` per row |
| Roles / teams | `protect` already loads the full user document, so a `requireRole` guard composes onto it |
| Category as a collection | `category` is a plain string today; swapping in a ref only touches the model and service |

Deliberately left out: dark mode, refresh-token rotation, and rate limiting — all
worth adding before this went to production, none of them Tier 1.
