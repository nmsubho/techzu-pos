# Architecture

1. [Database schema (ERD)](#1-database-schema-erd)
2. [Scaling plan: 10 outlets, 100,000 transactions / month](#2-scaling-plan-10-outlets-100000-transactions--month)
3. [Conversion to microservices](#3-conversion-to-microservices)
4. [Offline POS mode strategy](#4-offline-pos-mode-strategy)

---

## 1. Database schema (ERD)

```mermaid
erDiagram
    outlets ||--o{ outlet_menu_items : "is assigned"
    menu_items ||--o{ outlet_menu_items : "is assigned to"
    outlet_menu_items ||--|| inventories : "has stock"
    outlets ||--|| outlet_receipt_counters : "numbers receipts"
    outlets ||--o{ sales : "records"
    sales ||--|{ sale_items : "contains"
    menu_items ||--o{ sale_items : "sold as"
    outlets ||--o{ inventory_movements : "logs"
    menu_items ||--o{ inventory_movements : "logs"
    sales |o--o{ inventory_movements : "causes"

    outlets {
        bigint id PK
        varchar code UK
        varchar name
        text address
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }
    menu_items {
        bigint id PK
        varchar sku UK
        varchar name
        text description
        varchar category
        numeric base_price "CHECK >= 0"
        boolean is_active
        timestamptz created_at
        timestamptz updated_at
    }
    outlet_menu_items {
        bigint outlet_id PK, FK
        bigint menu_item_id PK, FK
        numeric price_override "NULL = use base_price"
        boolean is_available
        timestamptz created_at
        timestamptz updated_at
    }
    inventories {
        bigint outlet_id PK, FK
        bigint menu_item_id PK, FK
        int quantity "CHECK >= 0"
        timestamptz updated_at
    }
    outlet_receipt_counters {
        bigint outlet_id PK, FK
        bigint last_number
    }
    sales {
        bigint id PK
        bigint outlet_id FK
        bigint receipt_number "UK with outlet_id"
        varchar receipt_code
        varchar idempotency_key "UK with outlet_id"
        int item_count
        numeric total_amount
        timestamptz created_at
    }
    sale_items {
        bigint id PK
        bigint sale_id FK
        bigint outlet_id FK
        bigint menu_item_id FK
        varchar item_name "snapshot"
        int quantity "CHECK > 0"
        numeric unit_price "snapshot"
        numeric line_total "= unit_price x quantity"
    }
    inventory_movements {
        bigint id PK
        bigint outlet_id FK
        bigint menu_item_id FK
        int quantity_change
        int quantity_after "CHECK >= 0"
        varchar reason "RESTOCK | ADJUSTMENT | SALE"
        bigint sale_id FK
        text note
        timestamptz created_at
    }
```

### Relationships and rules

| Relationship                          | Rule                                                                                                              |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `outlets` ↔ `menu_items`              | Many-to-many through `outlet_menu_items`. The assignment row carries the per-outlet price and availability.       |
| `outlet_menu_items` → `inventories`   | 1:1 via composite FK `(outlet_id, menu_item_id)`. Stock can't exist for an unassigned item; unassigning cascades. |
| `outlets` → `outlet_receipt_counters` | 1:1. The row is the serialisation point for receipt numbers of that outlet only.                                  |
| `sales` → `sale_items`                | 1:N, cascade delete. `UNIQUE(sale_id, menu_item_id)` because the service merges duplicate lines.                  |
| `menu_items` → `sale_items`           | `ON DELETE RESTRICT`; sold items can be deactivated (`is_active`) but never deleted.                              |
| `inventory_movements`                 | Append-only ledger. For any item, `SUM(quantity_change)` equals current stock.                                    |

### Indexes and the query each one serves

| Index                                                                       | Query                                               |
| --------------------------------------------------------------------------- | --------------------------------------------------- |
| PK `outlet_menu_items (outlet_id, menu_item_id)`                            | Outlet menu (`WHERE outlet_id = ?`)                 |
| `outlet_menu_items (menu_item_id)`                                          | Which outlets sell an item (HQ item page)           |
| PK `inventories (outlet_id, menu_item_id)`                                  | Row locks during a sale                             |
| `sales (outlet_id, created_at DESC)`                                        | Outlet sales history, per-outlet date-range revenue |
| `sales (created_at)`                                                        | Company-wide date-range reports                     |
| `UNIQUE sales (outlet_id, receipt_number)` / `(outlet_id, idempotency_key)` | Receipt integrity, idempotent replay lookup         |
| `sale_items (outlet_id, menu_item_id) INCLUDE (quantity, line_total)`       | Top-items aggregation as an index-only scan         |
| `inventory_movements (outlet_id, menu_item_id, created_at DESC)`            | Stock ledger per item                               |

---

## 2. Scaling plan: 10 outlets, 100,000 transactions / month

### Sizing the problem

| Metric                                | Estimate                                                     |
| ------------------------------------- | ------------------------------------------------------------ |
| Sales per month                       | 100,000                                                      |
| Sales per day                         | ~3,300 (≈ 330 per outlet)                                    |
| Average write rate                    | ~0.04 sales/s                                                |
| Peak (lunch, 10× average, 10 outlets) | ~1–5 sales/s                                                 |
| Sale line items per month (avg 3–4)   | ~350,000                                                     |
| Rows after 3 years                    | ~3.6M `sales`, ~13M `sale_items`, ~13M `inventory_movements` |
| Storage after 3 years incl. indexes   | well under 20 GB                                             |

This is modest for PostgreSQL: one primary on 2 vCPU / 4–8 GB RAM can absorb it many times over. So the plan focuses on **availability, keeping reports from disturbing checkout, and outlet connectivity**, not on sharding.

The design already isolates contention per outlet. A checkout locks only the inventory rows it touches and that outlet's counter row, so 10 outlets checkout in parallel. Within one outlet, sales serialise only on the counter row for a few milliseconds, which means hundreds of sales per second per outlet before it matters.

### a. Database scaling strategies

| Stage | Trigger                            | Action                                                                                                                                                                                                                       |
| ----- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | Go-live                            | Managed PostgreSQL (RDS / Cloud SQL / Neon) with a Multi-AZ standby, automated backups and point-in-time recovery. `DATABASE_SSL=true`.                                                                                      |
| 1     | Go-live                            | **PgBouncer** in transaction-pooling mode in front of the primary, so many app containers share a small number of server connections.                                                                                        |
| 1     | Go-live                            | Monitor with `pg_stat_statements` and `log_lock_waits`, and alert on lock waits on `outlet_receipt_counters` / `inventories`.                                                                                                |
| 2     | Reports hit checkout latency       | **Read replica.** Route `/reports/*` and history reads to it through a second pool, accepting seconds of replication lag for HQ dashboards.                                                                                  |
| 3     | `sales` > ~20–50M rows             | **Declarative range partitioning** of `sales`, `sale_items` and `inventory_movements` by month on `created_at`. Recent partitions stay hot; old ones move to cheaper storage or are detached and archived to object storage. |
| 4     | Hundreds of outlets / multi-tenant | Hash-partition or shard by `outlet_id` (e.g. Citus). Every hot query is already outlet-scoped, so it routes to a single shard.                                                                                               |

Other details: autovacuum tuned on `inventories` (a small, hot, constantly updated table, so lower `fillfactor` lets HOT updates avoid index bloat), and `BIGINT` keys everywhere (already in place).

### b. Reporting performance considerations

Today the reports aggregate live tables. That's fine at this volume with the covering index, but cost grows with history. The steps:

1. **Daily rollup tables**, maintained incrementally:
    - `daily_outlet_sales(outlet_id, sales_date, sale_count, items_sold, revenue)`
    - `daily_item_sales(outlet_id, menu_item_id, sales_date, quantity, revenue)`

    They are updated either in the sale transaction (`INSERT … ON CONFLICT DO UPDATE`) or asynchronously from an outbox worker. A monthly report then reads ~300 rows instead of ~100k sales, and "top 5 for the quarter" sums ~90 rows per item.

2. **Business-day semantics.** Store each outlet's time zone and compute `sales_date` in the outlet's local time, so "today" is right for each outlet and late-night trading falls in the right day.
3. **Serve reports from the replica** with an HTTP cache (`Cache-Control: max-age=30`) or Redis keyed by query, since HQ dashboards tolerate slight staleness.
4. **Long-range analytics** (year-over-year, basket analysis): stream changes via logical replication / CDC (Debezium) into a warehouse (BigQuery, Snowflake or ClickHouse) and keep OLTP free of ad-hoc analytical queries.
5. **Exports** (CSV/PDF) run as background jobs, not inside request handlers.

### c. Infrastructure considerations

```
                ┌───────────── CDN (static React build) ─────────────┐
Outlets / HQ ──►│ HTTPS load balancer / API gateway (TLS, rate limits)│
                └──────────────┬──────────────────────────────────────┘
                               ▼
                 Stateless API containers (≥2, autoscaled on CPU / p95)
                               │
                  PgBouncer ───┼──► PostgreSQL primary ──► standby (HA)
                               │                    └────► read replica ──► reports
                               └──► Redis (report cache, rate limits)  Worker (outbox, rollups, exports)
```

- **Compute:** the API is stateless (no sessions on disk), so it runs as ≥2 containers on ECS / Cloud Run / Kubernetes behind a load balancer, with health checks on `/api/health` (already implemented) and graceful shutdown (already implemented).
- **Static assets:** serve the React build from a CDN instead of the API container.
- **Releases:** CI (lint, type-check and build; already in GitHub Actions) builds an image; migrations run as a separate pre-deploy job (the runner's advisory lock makes this safe); rolling or blue/green deploys with expand-and-contract migrations.
- **Security:** authentication with roles (HQ admin, outlet manager, cashier) and outlet scoping on every outlet route; secrets in a secret manager; TLS end to end; audit trail from `inventory_movements` and sales.
- **Observability:** structured JSON logs with a request ID, OpenTelemetry traces, metrics for checkout latency, error rate, lock waits and replication lag, and alerts wired to on-call.
- **Resilience:** RPO ≤ 5 min via PITR, RTO ≤ 30 min via standby failover, regular restore drills.

### d. Architectural evolution

1. **Now: modular monolith.** Clear module boundaries (menu, outlet, inventory, sales, reporting) with layered internals. This is the right shape for one team and this load.
2. **Next: events without new services.** Add a **transactional outbox** table written in the same transaction as each sale or stock change (`SaleCompleted`, `StockAdjusted`, `MenuAssignmentChanged`). A worker publishes them and maintains rollups, cache invalidation and KDS/outlet notifications. This removes the dual-write problem before any split happens.
3. **Then: extract along the seams that hurt** (see §3), starting with reporting, which has a different scaling profile, and the outlet sync gateway (§4).
4. **Edge:** an offline-capable outlet node (§4) turns "outlets need perfect internet" into "outlets need eventual connectivity". This is the biggest real-world reliability gain for F&B.

---

## 3. Conversion to microservices

### Guiding principle

Split by **business capability and data ownership**, not by technical layer. Each service owns its tables; nobody else queries them directly. Services communicate by synchronous APIs for commands that need an immediate answer, and by **domain events** (via outbox → broker such as Kafka, RabbitMQ or SNS/SQS) for everything else. The current layered modules map almost 1:1 onto these services, which is why the monolith was structured this way.

### Proposed services

| Service                                      | Owns                                                     | Why separate                                                                                                        | Talks to                                                                                    |
| -------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| **Catalog (menu) service**                   | `menu_items`, `outlet_menu_items` (prices, availability) | Changes rarely, read constantly. HQ edits it, outlets cache it. Clear owner (HQ menu team).                         | Publishes `MenuItemChanged`, `AssignmentChanged`; outlets and POS cache the outlet menu.    |
| **Outlet / organisation service**            | `outlets`, terminals, users and roles                    | Identity and tenancy are cross-cutting and needed by every service for authorisation.                               | Issues JWTs with `outlet_id` claims; publishes `OutletChanged`.                             |
| **Inventory service**                        | `inventories`, `inventory_movements`                     | Stock has its own lifecycle (deliveries, wastage, transfers, recipes/ingredients later) and the hottest write rows. | Consumes `SaleCompleted` or reserves stock synchronously (see below); publishes `StockLow`. |
| **Sales / order service**                    | `sales`, `sale_items`, receipt counters, payments        | The core transactional path; must stay small, fast and highly available.                                            | Reads prices from its local catalog cache; reserves stock; publishes `SaleCompleted`.       |
| **Reporting service**                        | Rollups / read models, warehouse feed                    | Read-heavy, CPU-heavy queries with a different scaling and storage profile (OLAP); must never slow down checkout.   | Consumes events only; never writes to other services' data.                                 |
| **Outlet sync gateway**                      | Sync cursors, device registry, conflict queue            | Handles intermittent connections, batching and idempotent ingestion from outlet nodes (§4).                         | Forwards to Sales / Inventory; streams catalog changes down.                                |
| **Kitchen (KDS) service** _(optional at HQ)_ | Ticket history and prep-time analytics                   | Real-time routing runs locally in the outlet; HQ only needs the analytics.                                          | Consumes `SaleCompleted` / `TicketBumped`.                                                  |

### The hard part: a sale across sales and inventory

In the monolith one ACID transaction covers stock and receipt. After the split there are two reasonable designs:

1. **Reserve then confirm (synchronous saga):** Sales calls `POST /reservations` on Inventory (atomic conditional decrement, idempotent by `sale_id`), then commits the sale and publishes `SaleCompleted`. If the sale fails, it publishes `SaleCancelled` and Inventory releases the reservation (compensation). Reservations carry a TTL, so a crash between steps self-heals.
2. **Stock as a soft constraint (asynchronous):** Sales commits and Inventory consumes `SaleCompleted`. Overselling is possible and gets flagged for reconciliation. This is how most real F&B POS systems treat prepared food, and it is the only workable model offline (§4).

My recommendation is option 1 for tightly counted SKUs (bottled drinks, retail items) and option 2 for made-to-order items.

### What should not be split (yet)

- Don't split before the outbox and events exist; otherwise every split adds dual-write bugs.
- Receipt numbering stays inside the Sales service, per outlet, and in an offline world per terminal (§4). A central "receipt number service" would become a global bottleneck and single point of failure.
- At 10 outlets / 100k transactions per month, a well-structured monolith plus a separate reporting read model is enough. Microservices pay off when several teams need independent deploys, or when outlet count and integrations (delivery platforms, loyalty, accounting) grow.

---

## 4. Offline POS mode strategy

### Goals

- A cashier can always take orders and payments, and the kitchen always receives tickets, with or without internet.
- No sale is lost or duplicated when connectivity returns.
- Receipt numbers stay unique and sequential without talking to HQ.
- HQ eventually sees every sale and stock movement, in order.

### Topology: local-first outlet node

```
                        Outlet LAN (Wi-Fi / Ethernet, works without internet)
  ┌──────────────┐   ┌──────────────┐        ┌─────────────────────────────────┐
  │ POS terminal │   │ POS terminal │        │ Outlet hub (mini PC or lead POS) │
  │ (PWA/native) │   │ (PWA/native) │◄──────►│  - local PostgreSQL/SQLite       │
  │ IndexedDB/   │   │ SQLite queue │  LAN   │  - local API (same codebase)     │
  │ SQLite queue │   └──────────────┘        │  - WebSocket / MQTT broker       │──── internet ───► HQ Sync Gateway
  └──────┬───────┘                           │  - sync agent (outbox → HQ)      │     (when up)
         │            ┌──────────────┐       └─────────────────────────────────┘
         └───────────►│ KDS screens  │◄───── subscribe to tickets over LAN
                      └──────────────┘
```

Each outlet runs a small **outlet hub**: a mini PC, or a designated lead POS device, running the same API code against a local database. Terminals and KDS screens talk to the hub over the LAN, not to HQ. The internet is only needed for the hub's background sync. Each terminal also keeps its own durable local queue (IndexedDB or SQLite), so it can keep selling even if the hub itself is briefly unreachable.

### a. Syncing sales to HQ when the internet reconnects

1. **Globally unique IDs at creation time.** Every sale, sale line and stock movement gets a client-generated UUIDv7 (time-ordered) plus `outlet_id` and `terminal_id`. This doubles as the **idempotency key**; the API already deduplicates on `(outlet_id, idempotency_key)`.
2. **Offline receipt numbers that never collide.** Each terminal owns its own sequence: `receipt_code = {OUTLET}-{TERMINAL}-{seq}`, e.g. `AIR-T1-02-000731`. The sequence lives in the terminal's local database and is incremented in the same local transaction as the sale, so it is gap-free and never needs HQ. (Today's per-outlet counter becomes per-terminal; same pattern, finer scope.) If the jurisdiction requires a single outlet-wide sequence, the hub allocates it and terminals pre-reserve small blocks while connected.
3. **Local outbox.** Each local write appends an event (`SaleCompleted`, `StockAdjusted`, `SaleVoided`) to an append-only outbox table in the same local transaction.
4. **Ordered, batched, idempotent upload.** When the hub detects connectivity (health ping with exponential backoff and jitter), the sync agent pushes outbox events to the HQ **Sync Gateway** in batches of 100–500, ordered by `(terminal_id, local_seq)`. HQ processes each event idempotently (`INSERT … ON CONFLICT (idempotency_key) DO NOTHING`) and returns the highest contiguous sequence it has durably stored. The hub marks those events as acknowledged, and a crash mid-batch simply resends.
5. **Server-side rules for late data.**
    - The sale's `created_at` is the **device time of the sale** (with server `received_at` stored alongside), so reports place it in the right business day. Device clocks are kept honest with NTP when online, and drift is detected by comparing `received_at` against a heartbeat.
    - Prices are taken **from the sale event** (what the customer actually paid), not re-priced by HQ.
    - Stock is applied as **deltas**, so ordering between outlets doesn't matter. If an offline outlet oversold, stock is allowed to go negative _in the HQ ledger for offline-originated sales only_, and an `OversoldDuringOffline` exception goes to the outlet manager to reconcile. The online path keeps the strict `quantity >= 0` guarantee.
    - Reports built from rollups are recomputed for affected days when late events arrive.
6. **Downstream sync (HQ → outlet).** The hub pulls menu, price and assignment changes by `updated_since` cursor (or gets them pushed over a WebSocket when online) and caches them locally, so offline terminals sell from the last known menu. Price changes carry an `effective_from` so a mid-shift sync doesn't surprise a cashier with a half-built order.
7. **Visibility.** Each terminal shows a sync badge (online, offline, number of pending events). HQ tracks `last_synced_at` per outlet and alerts when it exceeds a threshold. Payments taken offline (card store-and-forward) are flagged for settlement review.

### b. POS ↔ KDS communication while offline

The key design choice is that **kitchen routing never depends on the internet.**

1. **Local message bus on the hub.** The hub runs a lightweight broker (MQTT, e.g. Mosquitto, or the hub API's WebSocket server). Topics are per outlet and station: `outlet/AIR-T1/kds/hot`, `…/kds/cold`, `…/kds/bar`.
2. **Ticket fan-out.** When a POS completes an order it writes the sale locally and publishes a `TicketCreated` message containing the ticket UUID, lines, modifiers, station routing and course. Routing rules (item category → station) come from the cached menu.
3. **At-least-once delivery with acknowledgements.** MQTT QoS 1 with persistent sessions (or WebSocket plus an explicit ack) means a KDS that reboots or drops Wi-Fi receives missed tickets on reconnect. Each KDS deduplicates by ticket UUID, so redelivery is harmless.
4. **State flows back.** KDS publishes `TicketStarted`, `TicketBumped` and `TicketRecalled`. The POS shows order status, and the hub stores these events in its outbox so HQ later gets prep-time analytics.
5. **Degraded modes, in order of fallback:**
    - **Hub down, LAN up:** POS terminals connect directly to KDS screens via mDNS-discovered WebSockets (peer-to-peer). Each KDS keeps its own ticket store, and the hub reconciles when it returns.
    - **LAN down:** the POS prints a kitchen chit on a network/USB printer (ESC/POS) as the ultimate fallback, and the tickets are still queued for KDS once the network is back.
    - **Internet down:** no impact on POS ↔ KDS; only the HQ sync queue grows.
6. **Consistency:** tickets are immutable events. Voids and modifications are new events referencing the original ticket UUID, so every screen converges to the same state regardless of arrival order (last-writer-wins per ticket using a Lamport or hybrid logical clock).

### Summary

| Concern                 | Mechanism                                                                     |
| ----------------------- | ----------------------------------------------------------------------------- |
| Never lose a sale       | Local durable write and outbox before the receipt prints                      |
| Never duplicate a sale  | Client UUID / idempotency key, `ON CONFLICT DO NOTHING` at HQ                 |
| Unique receipts offline | Per-terminal (or hub-allocated block) sequences, `{OUTLET}-{TERMINAL}-{seq}`  |
| Ordering                | Per-terminal monotonic sequence and acknowledged sync cursor                  |
| Stock conflicts         | Deltas plus reconciliation exceptions for offline oversells                   |
| Kitchen keeps working   | Local MQTT/WebSocket bus on the LAN, QoS 1, peer-to-peer and printer fallback |
| Menu while offline      | Cached catalog with `updated_since` pull and `effective_from` prices          |
