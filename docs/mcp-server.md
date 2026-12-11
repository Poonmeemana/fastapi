# MCP server: AI assistant access to the inventory

`mcp_server/` exposes the inventory to AI assistants such as Claude through the
[Model Context Protocol](https://modelcontextprotocol.io). An assistant can look up stock and
reports, and can change stock only through a **plan → user confirms → commit** flow. Every
call is checked against the caller's role and written to an audit log.

```
Claude Code ──stdio──▶ mcp_server ──▶ InventoryService ──▶ SqlStore ──▶ SQL Server
 (MCP client)          server.py       service.py          store.py     same stored procedures
                       roles + audit   business rules      SQL only     as the web app
```

## Tools

| Tool | viewer | clerk | manager | What it does |
|---|:-:|:-:|:-:|---|
| `whoami` | ✓ | ✓ | ✓ | Your user, role and allowed tools |
| `search_products` | ✓ | ✓ | ✓ | Search by name or SKU |
| `get_product` | ✓ | ✓ | ✓ | One product, with current stock |
| `get_stock_movements` | ✓ | ✓ | ✓ | Ledger entries for a product |
| `low_stock_report` | ✓ | ✓ | ✓ | Products below reorder level |
| `inventory_value_by_category` | ✓ | ✓ | ✓ | Stock value per category |
| `top_issued_products` | ✓ | ✓ | ✓ | Top N issued per category |
| `plan_stock_change` | | ✓ | ✓ | Propose a receive / issue. **Changes nothing.** |
| `commit_plan` | | ✓ | ✓ | Apply a plan the user confirmed |
| `cancel_plan` | | ✓ | ✓ | Cancel a pending plan |
| `list_my_plans` | | ✓ | ✓ | Your plans and their status |
| `get_audit_log` | | | ✓ | Who called what, with which arguments, and the outcome |

A role only **sees** its own tools: the others are never registered, so the assistant cannot
call them. The server still checks the role on every call, in case a tool is registered by
mistake.

## The plan / commit pattern

Letting an AI change data directly is risky: it can misread a request ("issue 20" instead of
"2"), or act on a request the user never made. So writes take two steps:

1. **`plan_stock_change`** validates the request (product exists, quantity in range, enough
   stock to issue, a reason is given) and saves a `PENDING` row in `mcp_plans`. It returns a
   preview: product, quantity, **stock before → after**, reason. Stock is not touched.
2. The assistant shows the preview and waits for the user to say yes. (The server's
   instructions and the tool descriptions tell it to.)
3. **`commit_plan`** applies the plan. It refuses when:
   - the plan was **already used** — a single `UPDATE ... WHERE status = 'PENDING'` claims it,
     so two commits racing on one plan cannot both succeed (tested with 5 threads);
   - the plan **belongs to someone else**;
   - the plan is **older than 10 minutes**;
   - the stock **changed since the plan was made**, so the preview the user approved is no
     longer true. The assistant must make a new plan and ask again.

The change itself runs through the existing `sp_ReceiveStock` / `sp_IssueStock`, so row
locking (`UPDLOCK, ROWLOCK`) and the stock ledger work exactly as they do for the web app.

Plan statuses: `PENDING → COMMITTING → COMMITTED`, or `CANCELLED` / `FAILED` (with the reason
in `error`).

## Audit log

`_audited()` in `server.py` wraps every tool and writes one row to `mcp_audit_log`:

| Column | Example |
|---|---|
| `actor`, `role` | `alice`, `clerk` |
| `tool` | `commit_plan` |
| `arguments` | `{"plan_id": "6f1c..."}` (JSON) |
| `outcome` | `OK`, `DENIED` (role or ownership) or `ERROR` (e.g. not enough stock) |
| `detail` | Error message; unexpected errors log only the exception type, not internals |

## Identity

The server runs over **stdio**: the MCP client starts it as a local process, and identity comes
from the environment that starts it:

| Variable | Meaning | Default |
|---|---|---|
| `MCP_USER` | Name recorded in plans and the audit log | required |
| `MCP_ROLE` | `viewer`, `clerk` or `manager` | `viewer` (least privilege) |

This is fine for a single user on their own machine, but whoever edits the config can choose
any role. A shared deployment should run over Streamable HTTP and take the user from a verified
token (for example Microsoft Entra ID SSO), with roles mapped from groups.

## Run it

```powershell
pip install -r requirements-mcp.txt
python database/init_db.py        # creates mcp_plans and mcp_audit_log (safe to rerun)
```

### With Claude Code

The repo includes `.mcp.json`, which starts the server as the current Windows user with the
`clerk` role. Open Claude Code in the project folder, approve the `inventory` server when asked,
then try:

- "What's below reorder level?"
- "Issue 2 staplers for the meeting room."  → Claude makes a plan, shows before → after, and
  waits for your yes before calling `commit_plan`.
- Change `MCP_ROLE` to `viewer` in `.mcp.json`, restart, and ask again: the write tools are gone.

### By hand

```powershell
$env:MCP_USER = "alice"; $env:MCP_ROLE = "clerk"; python -m mcp_server
```

## Tests

```powershell
pytest -v
```

| File | Needs SQL Server | Covers |
|---|:-:|---|
| `tests/test_mcp_service.py` | no | Plan/commit rules: no change on plan, single use, owner only, expiry, stale stock, validation |
| `tests/test_mcp_server.py` | no | Through a real MCP client: tools per role, rejected calls, audit rows and outcomes |
| `tests/test_mcp_db.py` | yes (skips otherwise) | Real stored procedures and ledger, double commit from 5 threads, audit insert |

The first two use `FakeStore` (`tests/conftest.py`), an in-memory version of the database
layer, which is why the business rules in `service.py` contain no SQL.

## Known limitations

- Identity comes from local config (see above), not from a verified login.
- Only receive / issue are exposed. Creating products and manual adjustments stay in the web app.
- Plans and audit rows are never cleaned up.
- The stale-stock check compares quantities, so a receive followed by an equal issue between
  plan and commit goes unnoticed. The stored procedure still prevents overselling.
