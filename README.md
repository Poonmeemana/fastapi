# Product Inventory System

A full-stack inventory management app: track products, receive and issue stock with a full audit trail, and view reports on low stock, inventory value and best-selling items.

- **Backend:** FastAPI + SQL Server. Business rules live in T-SQL stored procedures.
- **Frontend:** Next.js 16 (App Router) with TanStack Query, TanStack Table, react-hook-form, Zod, Zustand and shadcn/ui.
- **UI language:** Thai (th-TH), with prices in THB and times in Asia/Bangkok.

---

## Screenshots

<!-- Save images to docs/screenshots/ using the file names below -->

### Products dashboard
<!-- Summary cards + product table with search, sorting and pagination -->
![Products dashboard](docs/screenshots/products-dashboard.png)

### Add / edit product
<!-- Product form dialog: SKU, category, supplier, price, stock, reorder level -->
![Product form](docs/screenshots/product-form.png)

### Receive / issue stock
<!-- Stock dialog in "issue" mode showing current stock -->
![Stock dialog](docs/screenshots/stock-dialog.png)

### Stock movement history
<!-- History sheet with RECEIVE / ISSUE / ADJUST badges -->
![Movement history](docs/screenshots/movement-history.png)

### Reports: low stock
![Low stock report](docs/screenshots/report-low-stock.png)

### Reports: inventory value by category
![Value by category report](docs/screenshots/report-value-by-category.png)

### Reports: top issued per category
![Top issued report](docs/screenshots/report-top-issued.png)

### Public catalog
<!-- /catalog page with category filter -->
![Public catalog](docs/screenshots/public-catalog.png)

### API documentation (Swagger UI)
<!-- http://localhost:8000/docs -->
![Swagger UI](docs/screenshots/api-docs.png)

---

## Features

**Products**
- Add, edit and delete products with an SKU, category, supplier, price and reorder level.
- Deleting a product only hides it, so its stock history is kept.
- Search by ID, SKU, name, description or category, with sorting and pagination.
- A product is flagged as low stock when its quantity falls below its own reorder level.

**Stock**
- Receive and issue stock, each with an optional reason.
- Issuing more than is available is blocked both in the form and in the database. Row locking prevents two users from overselling at the same time.
- Every change is recorded in a history log (`RECEIVE` / `ISSUE` / `ADJUST`). Editing a quantity directly is logged as an adjustment.

**Reports**
- **Low stock:** products below their reorder level, sorted by how many units are missing.
- **Inventory value by category:** totals per category, with bar charts.
- **Top issued per category:** the most-issued products in each category over the last 7, 30 or 90 days, with the top 3 or 5 shown.

**Public catalog**
- A server-rendered page (`/catalog`) with a category filter, stock status badges, Open Graph tags and schema.org JSON-LD for SEO.

---

## Tech stack

| Layer | Technology |
|---|---|
| API | FastAPI, Uvicorn, Pydantic v2 |
| Data access | SQLAlchemy (raw SQL through `text()`), pyodbc |
| Database | Microsoft SQL Server with stored procedures |
| Frontend framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| Styling / components | Tailwind CSS v4, shadcn/ui (Base UI), lucide-react |
| Server state | TanStack Query v5 |
| Tables | TanStack Table v8 |
| Forms | react-hook-form + Zod |
| UI state | Zustand |
| HTTP / feedback | axios, sonner |

---

## Architecture

```
┌────────────────────┐   axios / TanStack Query   ┌──────────────────┐   pyodbc    ┌──────────────────────┐
│  Next.js (web/)    │ ─────────────────────────▶ │  FastAPI         │ ──────────▶ │  SQL Server          │
│  :3000             │                            │  :8000           │             │  tables + stored     │
│                    │   server-side fetch        │  main.py         │             │  procedures          │
│  /catalog (SSR) ───┼──────────────────────────▶ │  repository.py   │             │                      │
└────────────────────┘                            └──────────────────┘             └──────────────────────┘
```

- **`main.py`:** defines the routes and translates database errors into HTTP responses.
- **`repository.py`:** runs all SQL and stored procedure calls.
- **Stored procedures:** hold the business rules. Each one manages its own transaction, which is why the database connection runs in AUTOCOMMIT mode.

Custom SQL Server error codes map to HTTP status codes:

| SQL error | HTTP | Meaning |
|---|---|---|
| 50001 | 404 | Product not found |
| 50002 | 409 | Not enough stock |
| 50003 | 422 | Quantity must be greater than 0 |
| Integrity violation | 409 | Duplicate SKU or name, or an invalid category or supplier |

---

## Project structure

```
.
├── main.py                 # FastAPI app and routes
├── models.py               # Pydantic request/response models
├── repository.py           # SQL / stored procedure calls
├── database.py             # SQLAlchemy engine (reads .env)
├── requirements.txt
├── .env.example
├── database/
│   ├── init_db.py          # creates the DB and runs the scripts below
│   ├── schema.sql          # tables, constraints, indexes
│   ├── procedures.sql      # stored procedures
│   └── seed.sql            # sample data
└── web/                    # Next.js frontend
    ├── app/                # routes: / , /reports , /catalog
    ├── components/
    │   ├── products/       # table, dialogs, history sheet
    │   ├── reports/        # report sections
    │   ├── catalog/        # public catalog cards and filter
    │   ├── layout/         # shared header / nav
    │   ├── form/           # shared form pieces
    │   └── ui/             # shadcn/ui components
    ├── hooks/              # TanStack Query hooks + query keys
    ├── lib/                # API client, Zod schemas, formatters
    └── stores/             # Zustand UI store
```

---

## Getting started

### Prerequisites

- Python 3.10+
- Node.js 20+
- SQL Server (local or in a container) with a SQL login
- [ODBC Driver 18 for SQL Server](https://learn.microsoft.com/sql/connect/odbc/download-odbc-driver-for-sql-server)

### 1. Configure the backend

```bash
python -m venv .venv
# Windows
.venv\Scripts\activate
# macOS / Linux
source .venv/bin/activate

pip install -r requirements.txt
```

Copy `.env.example` to `.env` and fill in your database credentials:

```env
DB_SERVER=localhost
DB_PORT=1433
DB_NAME=InventoryDB
DB_USER=sa
DB_PASSWORD=YOUR_STRONG_PASSWORD
DB_DRIVER=ODBC Driver 18 for SQL Server
```

### 2. Create the database

```bash
python database/init_db.py           # create or update (safe to re-run)
python database/init_db.py --reset   # drop the database and rebuild it from scratch
```

This creates the tables, stored procedures and sample data (Thai products, categories and suppliers).

### 3. Run the API

```bash
uvicorn main:app --reload
```

- API: http://localhost:8000
- Swagger UI: http://localhost:8000/docs

### 4. Run the frontend

```bash
cd web
npm install
npm run dev
```

Open http://localhost:3000.

Optional `web/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:8000    # default
NEXT_PUBLIC_SITE_URL=http://localhost:3000   # used for canonical / Open Graph URLs
```

---

## API reference

| Method | Endpoint | Description |
|---|---|---|
| GET | `/products` | List active products |
| GET | `/products/{id}` | Get one product |
| POST | `/products` | Create a product (`quantity` is the starting stock) |
| PUT | `/products/{id}` | Update a product (a quantity change is logged as `ADJUST`) |
| DELETE | `/products/{id}` | Hide a product (soft delete) |
| POST | `/products/{id}/receive` | Receive stock: `{ quantity, reason? }` |
| POST | `/products/{id}/issue` | Issue stock: `{ quantity, reason? }` |
| GET | `/products/{id}/movements` | Stock history, newest first (max 200) |
| GET / POST | `/categories` | List or create categories |
| GET / POST | `/suppliers` | List or create suppliers |
| GET | `/reports/low-stock` | Products below their reorder level |
| GET | `/reports/value-by-category` | Inventory value per category |
| GET | `/reports/top-issued?days=30&top=3` | Most-issued products per category |

> Timestamps are stored and returned in UTC without a timezone suffix (e.g. `2026-12-05T17:01:44`). The frontend reads them as UTC and shows them in Asia/Bangkok time.

---

## Database design

| Table | Purpose |
|---|---|
| `categories` | Product categories (unique name) |
| `suppliers` | Suppliers (unique name, phone, email) |
| `products` | Products: optional unique SKU, `DECIMAL(12,2)` price, `is_active` flag for soft delete |
| `stock_movements` | Add-only log of every stock change, with the quantity after each change |

Notes:
- Text columns use `NVARCHAR` so Thai text is stored correctly.
- Money uses `DECIMAL`, not `FLOAT`, to avoid rounding errors.
- A filtered unique index keeps SKUs unique while allowing several products with no SKU.
- Reports use JOINs, `GROUP BY`, CTEs and the `ROW_NUMBER()` window function.

---

## Frontend scripts

Run these from `web/`:

| Command | Description |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |
| `npx tsc --noEmit` | Type-check |
