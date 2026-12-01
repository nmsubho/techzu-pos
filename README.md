# Techzu POS — Multi-Outlet F&B Platform

One company, many outlets. HQ owns the master menu, assigns items to outlets with optional price overrides and watches sales. Each outlet sells only its assigned items, holds its own inventory and issues its own receipt sequence.

```
Company HQ ──► Master menu ──► Outlet assignment (+ price override)
                                      │
                       Outlet POS ──► Sale (transaction) ──► stock ↓, receipt #
                                      │
                       HQ reports ◄── revenue by outlet, top 5 items per outlet
```

- **Stack:** PostgreSQL 17 · Sequelize 6 · Node.js 24 · Express 5 · TypeScript · React 19 (Vite)
- **Architecture doc (ERD, scaling plan, microservices, offline POS/KDS):** [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)

## Contents

1. [Quick start (Docker)](#quick-start-docker)
2. [Local development](#local-development)
3. [Deployment](#deployment)
4. [API](#api)
5. [Schema](#schema)
6. [Architecture](#architecture)
7. [Concurrency and correctness](#concurrency-and-correctness)
8. [Scaling strategy](#scaling-strategy)

## Quick start (Docker)

```sh
docker compose up --build
```

Open http://localhost:8080. The container runs the migrations, loads demo data (3 outlets, 10 menu items, 45 sales), then serves both the API (`/api`) and the React app.

| Variable         | Default    | Purpose                              |
| ---------------- | ---------- | ------------------------------------ |
| `APP_PORT`       | `8080`     | Host port for the app                |
| `DB_PORT`        | `5432`     | Host port for PostgreSQL             |
| `POSTGRES_*`     | `postgres` | Database user, password and name     |
| `SEED_DEMO_DATA` | `true`     | Load demo data on start (idempotent) |

## Local development

Requirements: Node.js 22+, Yarn 1.x, PostgreSQL 13+ (or `docker compose up db`).

```sh
# API
cd backend
cp .env.example .env          # set DATABASE_URL
yarn install
yarn migrate                  # apply SQL migrations
yarn seed                     # optional demo data
yarn dev                      # http://localhost:5001/api

# Web
cd ../frontend
yarn install
yarn dev                      # http://localhost:5173 (proxies /api to :5001)
```

### Backend environment

| Variable            | Required | Default       | Description                                |
| ------------------- | -------- | ------------- | ------------------------------------------ |
| `DATABASE_URL`      | yes      |               | PostgreSQL connection string               |
| `DATABASE_SSL`      | no       | `false`       | Use TLS for the database connection        |
| `DATABASE_POOL_MAX` | no       | `10`          | Connection pool size                       |
| `PORT`              | no       | `5001`        | HTTP port                                  |
| `NODE_ENV`          | no       | `development` | `development` or `production`              |
| `CORS_ORIGINS`      | no       | any origin    | Comma-separated allowed origins            |
| `STATIC_DIR`        | no       |               | Serve the built React app from this folder |

Environment variables are validated on boot with Zod; the process exits with a clear message if any are invalid.

### Scripts

| Location   | Command      | Description                     |
| ---------- | ------------ | ------------------------------- |
| `backend`  | `yarn dev`   | Run the API with reload         |
| `backend`  | `yarn lint`  | ESLint + Prettier               |
| `backend`  | `yarn build` | Compile to `dist/`              |
| `frontend` | `yarn dev`   | Vite dev server                 |
| `frontend` | `yarn build` | Type-check and build to `dist/` |

## Deployment

The repository includes a [Render blueprint](render.yaml) that provisions PostgreSQL and the Docker web service. In Render choose **New → Blueprint**, select this repository, and apply. Any container host works the same way: build the root `Dockerfile` and set `DATABASE_URL` (plus `DATABASE_SSL=true` for managed databases that require TLS).

## API

Base path `/api`. Every response uses the same envelope:

```json
{ "success": true, "message": "Sale recorded", "meta": null, "data": { } }
{ "success": false, "message": "Validation failed", "details": [{ "location": "body", "path": "items.0.quantity", "message": "Too small" }] }
```

### HQ — master menu and outlets

| Method   | Path                                        | Description                                                                                        |
| -------- | ------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `GET`    | `/menu-items?search=&category=&isActive=`   | List master menu items                                                                             |
| `POST`   | `/menu-items`                               | Create `{ sku, name, basePrice, category?, description? }`                                         |
| `GET`    | `/menu-items/:menuItemId`                   | Item with its outlet assignments, prices and stock                                                 |
| `PATCH`  | `/menu-items/:menuItemId`                   | Update item fields                                                                                 |
| `GET`    | `/outlets`                                  | List outlets                                                                                       |
| `POST`   | `/outlets`                                  | Create `{ code, name, address? }`                                                                  |
| `GET`    | `/outlets/:outletId`                        | Outlet details                                                                                     |
| `PATCH`  | `/outlets/:outletId`                        | Update outlet, including `isActive`                                                                |
| `PUT`    | `/outlets/:outletId/menu-items/:menuItemId` | Assign item or update assignment `{ priceOverride?, isAvailable? }` (201 on create, 200 on update) |
| `DELETE` | `/outlets/:outletId/menu-items/:menuItemId` | Remove the item from the outlet                                                                    |

### Outlet — menu, inventory, sales

| Method | Path                                                        | Description                                                        |
| ------ | ----------------------------------------------------------- | ------------------------------------------------------------------ |
| `GET`  | `/outlets/:outletId/menu?includeUnavailable=`               | Only items assigned to this outlet, with effective price and stock |
| `GET`  | `/outlets/:outletId/inventory`                              | Stock per assigned item                                            |
| `POST` | `/outlets/:outletId/inventory/:menuItemId/adjustments`      | `{ quantityChange, reason: RESTOCK \| ADJUSTMENT, note? }`         |
| `GET`  | `/outlets/:outletId/inventory/movements?menuItemId=&limit=` | Stock audit trail                                                  |
| `POST` | `/outlets/:outletId/sales`                                  | Create a sale (see below)                                          |
| `GET`  | `/outlets/:outletId/sales?page=&limit=&from=&to=`           | Paginated sales                                                    |
| `GET`  | `/sales/:saleId`                                            | Sale with line items                                               |

```http
POST /api/outlets/3/sales
Content-Type: application/json

{
  "items": [{ "menuItemId": 1, "quantity": 2 }, { "menuItemId": 5, "quantity": 1 }],
  "idempotencyKey": "AIR-T1-terminal2-000183"
}
```

| Status | Meaning                                                                     |
| ------ | --------------------------------------------------------------------------- |
| `201`  | Sale recorded; returns receipt code, e.g. `AIR-T1-000016`, and line items   |
| `200`  | Same `idempotencyKey` already recorded; the original sale is returned       |
| `409`  | Insufficient stock or unavailable item; `details` lists each offending item |
| `422`  | One or more items are not assigned to this outlet                           |

Prices are always resolved on the server from the outlet's assignment, never taken from the client.

### Reports

| Method | Path                                             | Description                                                   |
| ------ | ------------------------------------------------ | ------------------------------------------------------------- |
| `GET`  | `/reports/revenue?from=&to=&outletId=`           | Revenue, sale count, items sold and average ticket per outlet |
| `GET`  | `/reports/top-items?from=&to=&outletId=&limit=5` | Top N items per outlet by quantity sold                       |
| `GET`  | `/health`                                        | Liveness and database check                                   |

`from` and `to` are inclusive ISO dates (`YYYY-MM-DD`).

## Schema

Full ERD in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#1-database-schema-erd). Migrations live in [backend/migrations](backend/migrations) and are applied in order by a small runner that holds a PostgreSQL advisory lock, so parallel containers can't race each other.

| Table                     | Purpose                                                                       | Key constraints                                                                       |
| ------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `outlets`                 | Physical outlets                                                              | `UNIQUE(code)`                                                                        |
| `menu_items`              | HQ master menu                                                                | `UNIQUE(sku)`, `base_price >= 0`                                                      |
| `outlet_menu_items`       | Assignment of an item to an outlet, optional `price_override`, `is_available` | PK `(outlet_id, menu_item_id)`, FKs, override `>= 0`                                  |
| `inventories`             | Stock per outlet per assigned item                                            | PK `(outlet_id, menu_item_id)`, composite FK to the assignment, `quantity >= 0`       |
| `outlet_receipt_counters` | Last issued receipt number per outlet                                         | PK `outlet_id`                                                                        |
| `sales`                   | Sale header, receipt number/code, totals, optional idempotency key            | `UNIQUE(outlet_id, receipt_number)`, `UNIQUE(outlet_id, idempotency_key)`             |
| `sale_items`              | Line items with the name and unit price captured at sale time                 | `UNIQUE(sale_id, menu_item_id)`, `quantity > 0`, `line_total = unit_price × quantity` |
| `inventory_movements`     | Append-only stock ledger (`RESTOCK`, `ADJUSTMENT`, `SALE`)                    | `quantity_after >= 0`, reason check                                                   |

Design notes:

- **Inventory can only exist for an assigned item.** The composite foreign key from `inventories` to `outlet_menu_items` enforces this, and removing an assignment cascades its stock row.
- **Sales are a snapshot.** `sale_items` stores `item_name` and `unit_price`, so later menu or price changes never rewrite history.
- **`sale_items.outlet_id` is denormalised** so the top-items report can aggregate from one covering index, `(outlet_id, menu_item_id) INCLUDE (quantity, line_total)`, without joining every sale.
- **Indexes match the query paths:** `sales (outlet_id, created_at DESC)` for history and date-filtered reports, `outlet_menu_items (menu_item_id)` for the reverse lookup and `inventory_movements (outlet_id, menu_item_id, created_at DESC)` for the ledger.

## Architecture

```
backend/src
├── app.ts / server.ts      Express app and HTTP lifecycle (graceful shutdown)
├── config/env.ts           Zod-validated environment
├── routes/                 URL → validation middleware → controller
├── controllers/            HTTP only: read validated input, call a service, shape the response
├── services/               Business rules and transaction boundaries
├── repositories/           Data access through Sequelize models; every function accepts an optional transaction
├── models/                 Sequelize model definitions and associations
├── validators/             Zod schemas for params, query and body
├── middlewares/            validate, errorHandler, notFound
├── db/                     Sequelize instance + withTransaction, migration runner, seed
└── errors/ shared/         ApiError, catchAsync, sendResponse
```

- **Layering.** A request flows `route → validate → controller → service → repository → PostgreSQL`. Services own transactions with `withTransaction(transaction => ...)` (a Sequelize managed transaction) and pass `{ transaction }` down, so one use case is one atomic unit no matter how many repositories it touches.
- **Sequelize.** Models map the snake_case tables to camelCase attributes (`underscored: true`). Row locks use `lock: transaction.LOCK.UPDATE`, and stock changes are conditional atomic updates (`quantity = quantity + n WHERE quantity >= -n`). The two report queries rely on window functions, so they run as parameterised SQL through `sequelize.query`. The schema itself comes from versioned SQL migrations, not `sequelize.sync()`, so check constraints, composite foreign keys and covering indexes are defined exactly.
- **Errors.** Validation failures return `400` with per-field details. Domain errors throw `ApiError`. PostgreSQL constraint violations, including those wrapped by Sequelize, are translated centrally (`23505 → 409`, `23503 → 409`, `23514 → 409`), so the database is the last line of defence and still returns a clean response.
- **Frontend.** `frontend/src` has `pages/hq` (dashboard, master menu, outlets) and `pages/outlet` (POS, inventory, sales history), a typed API client and small shared UI components. In production the API serves the built SPA, so one container is the whole deployable.

## Concurrency and correctness

Inside one database transaction, `POST /outlets/:id/sales`:

1. Merges duplicate lines and **sorts items by `menu_item_id`**.
2. Locks the outlet's inventory rows with `SELECT … FOR UPDATE` in that order. Every sale locks in the same order, so concurrent sales cannot deadlock.
3. Validates assignment, availability and stock for every line, then rejects the whole sale if any line fails. Nothing is partially deducted.
4. Deducts stock. `CHECK (quantity >= 0)` remains a backstop.
5. Locks the outlet's `outlet_receipt_counters` row (`FOR UPDATE`) and increments `last_number`. The row lock serialises receipt allocation per outlet; different outlets don't block each other. Because the counter is updated inside the same transaction, a rolled-back sale also rolls back its number, so receipts are **sequential and gap-free**.
6. Inserts the sale, its lines and the stock ledger entries, then commits.

Idempotency: a sale can carry an `idempotencyKey`. A replay returns the original sale. If two identical requests race, the unique constraint on `(outlet_id, idempotency_key)` lets exactly one commit, and the loser returns the winner's sale.

## Scaling strategy

Summary; the full plan is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#2-scaling-plan-10-outlets-100000-transactions--month).

- 100k transactions/month is about 3.3k/day, roughly 0.04 writes/s on average and a few per second at lunch peaks. A single well-indexed PostgreSQL primary handles this comfortably. The real concerns are availability, reporting load and outlet connectivity, not raw throughput.
- **Database:** managed PostgreSQL with HA and PITR, PgBouncer, a read replica for reporting, monthly partitioning of `sales`/`sale_items` once they reach tens of millions of rows.
- **Reporting:** pre-aggregated daily rollups (`daily_outlet_sales`, `daily_item_sales`) refreshed incrementally, served from the replica with short-TTL caching. Later, CDC into a warehouse.
- **Infrastructure:** stateless app containers behind a load balancer and autoscaling, migrations as a release step, centralised logs, metrics and alerting on p95 checkout latency and lock waits.
- **Evolution:** modular monolith → extract the reporting read model and outlet sync gateway first, driven by an outbox of domain events. Outlets get an offline-first local node; see [Offline POS mode](docs/ARCHITECTURE.md#4-offline-pos-mode-strategy).
