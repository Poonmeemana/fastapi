"""SQL Server implementation of service.Store.

Stock changes still go through the existing stored procedures (sp_ReceiveStock /
sp_IssueStock via repository.py), so the row locking and the ledger stay the same
whether a change comes from the web app or from an AI assistant.
"""
import uuid
from datetime import date, datetime, timedelta
from decimal import Decimal
from typing import Any

from sqlalchemy import text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import DBAPIError

import repository as repo
from mcp_server.service import InventoryError

# Error codes THROWn by the stored procedures (see database/procedures.sql)
DB_ERRORS = {
    "(50001)": "Product not found",
    "(50002)": "Not enough stock",
    "(50003)": "Quantity must be greater than 0",
}


def _plain(value: Any) -> Any:
    """Turn database types into JSON-friendly values."""
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, datetime):
        return value.isoformat() + "Z"  # all timestamps are stored in UTC
    if isinstance(value, date):
        return value.isoformat()
    if isinstance(value, uuid.UUID):
        return str(value)
    return value


def _plain_row(row: dict[str, Any]) -> dict[str, Any]:
    return {k: _plain(v) for k, v in row.items()}


def _uuid(plan_id: str) -> str | None:
    try:
        return str(uuid.UUID(plan_id))
    except (ValueError, AttributeError, TypeError):
        return None


def _like_pattern(query: str) -> str:
    escaped = query.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_").replace("[", "\\[")
    return f"%{escaped}%"


class SqlStore:
    def __init__(self, engine: Engine):
        self.engine = engine

    def _rows(self, sql: str, params: dict[str, Any] | None = None) -> list[dict[str, Any]]:
        with self.engine.connect() as conn:
            return [_plain_row(dict(r._mapping)) for r in conn.execute(text(sql), params or {})]

    def _one(self, sql: str, params: dict[str, Any]) -> dict[str, Any] | None:
        rows = self._rows(sql, params)
        return rows[0] if rows else None

    # ---------- read ----------
    def search_products(self, query: str, limit: int) -> list[dict[str, Any]]:
        return self._rows(
            """
            SELECT TOP (:limit) p.id, p.sku, p.name, p.quantity, p.reorder_level, p.price,
                   c.name AS category_name
            FROM dbo.products AS p
            LEFT JOIN dbo.categories AS c ON c.id = p.category_id
            WHERE p.is_active = 1
              AND (:q = N'' OR p.name LIKE :pattern ESCAPE '\\' OR p.sku LIKE :pattern ESCAPE '\\')
            ORDER BY p.name
            """,
            {"limit": limit, "q": query, "pattern": _like_pattern(query)},
        )

    def get_product(self, product_id: int) -> dict[str, Any] | None:
        with self.engine.connect() as conn:
            row = repo.get_product(conn, product_id)
        return _plain_row(row) if row else None

    def list_movements(self, product_id: int, limit: int) -> list[dict[str, Any]]:
        return self._rows(
            """
            SELECT TOP (:limit) id, movement_type, quantity_change, quantity_after, reason, created_at
            FROM dbo.stock_movements
            WHERE product_id = :id
            ORDER BY id DESC
            """,
            {"id": product_id, "limit": limit},
        )

    def low_stock_report(self) -> list[dict[str, Any]]:
        with self.engine.connect() as conn:
            return [_plain_row(r) for r in repo.low_stock_report(conn)]

    def value_by_category(self) -> list[dict[str, Any]]:
        with self.engine.connect() as conn:
            return [_plain_row(r) for r in repo.value_by_category_report(conn)]

    def top_issued(self, days: int, top: int) -> list[dict[str, Any]]:
        with self.engine.connect() as conn:
            return [_plain_row(r) for r in repo.top_issued_report(conn, days, top)]

    # ---------- plans ----------
    def create_plan(self, *, created_by: str, action: str, product_id: int, quantity: int,
                    reason: str, quantity_before: int, ttl: timedelta) -> dict[str, Any]:
        row = self._one(
            """
            INSERT INTO dbo.mcp_plans
                (created_by, action, product_id, quantity, reason, quantity_before, expires_at)
            OUTPUT INSERTED.id, INSERTED.expires_at
            VALUES (:by, :action, :pid, :qty, :reason, :before,
                    DATEADD(SECOND, :ttl, SYSUTCDATETIME()))
            """,
            {"by": created_by, "action": action, "pid": product_id, "qty": quantity,
             "reason": reason, "before": quantity_before, "ttl": int(ttl.total_seconds())},
        )
        assert row is not None
        return row

    def get_plan(self, plan_id: str) -> dict[str, Any] | None:
        pid = _uuid(plan_id)
        if pid is None:
            return None
        return self._one("SELECT * FROM dbo.mcp_plans WHERE id = :id", {"id": pid})

    def claim_plan(self, plan_id: str, created_by: str) -> dict[str, Any] | None:
        # One UPDATE does the check and the claim together, so two commit_plan calls
        # racing on the same plan cannot both succeed.
        pid = _uuid(plan_id)
        if pid is None:
            return None
        return self._one(
            """
            UPDATE dbo.mcp_plans
            SET status = 'COMMITTING'
            OUTPUT INSERTED.action, INSERTED.product_id, INSERTED.quantity,
                   INSERTED.reason, INSERTED.quantity_before
            WHERE id = :id
              AND created_by = :by
              AND status = 'PENDING'
              AND expires_at > SYSUTCDATETIME()
            """,
            {"id": pid, "by": created_by},
        )

    def finish_plan(self, plan_id: str, status: str, *, result_quantity: int | None = None,
                    error: str | None = None) -> None:
        with self.engine.connect() as conn:
            conn.execute(
                text(
                    """
                    UPDATE dbo.mcp_plans
                    SET status = :status, result_quantity = :result, error = :error,
                        decided_at = SYSUTCDATETIME()
                    WHERE id = :id
                    """
                ),
                {"id": _uuid(plan_id), "status": status, "result": result_quantity,
                 "error": error[:400] if error else None},
            )

    def cancel_plan(self, plan_id: str, created_by: str) -> bool:
        pid = _uuid(plan_id)
        if pid is None:
            return False
        with self.engine.connect() as conn:
            result = conn.execute(
                text(
                    """
                    UPDATE dbo.mcp_plans
                    SET status = 'CANCELLED', decided_at = SYSUTCDATETIME()
                    WHERE id = :id AND created_by = :by AND status = 'PENDING'
                    """
                ),
                {"id": pid, "by": created_by},
            )
            return result.rowcount == 1

    def list_plans(self, created_by: str, limit: int) -> list[dict[str, Any]]:
        return self._rows(
            """
            SELECT TOP (:limit) id, action, product_id, quantity, reason, quantity_before,
                   status, result_quantity, error, created_at, expires_at, decided_at
            FROM dbo.mcp_plans
            WHERE created_by = :by
            ORDER BY created_at DESC
            """,
            {"by": created_by, "limit": limit},
        )

    # ---------- stock ----------
    def apply_stock_change(self, action: str, product_id: int, quantity: int, reason: str) -> int:
        change = repo.receive_stock if action == "RECEIVE" else repo.issue_stock
        try:
            with self.engine.connect() as conn:
                return change(conn, product_id, quantity, reason)
        except DBAPIError as exc:
            message = str(exc.orig)
            for code, friendly in DB_ERRORS.items():
                if code in message:
                    raise InventoryError(friendly) from exc
            raise

    # ---------- audit ----------
    def write_audit(self, *, actor: str, role: str, tool: str, arguments: str,
                    outcome: str, detail: str | None) -> None:
        with self.engine.connect() as conn:
            conn.execute(
                text(
                    """
                    INSERT INTO dbo.mcp_audit_log (actor, role, tool, arguments, outcome, detail)
                    VALUES (:actor, :role, :tool, :args, :outcome, :detail)
                    """
                ),
                {"actor": actor, "role": role, "tool": tool, "args": arguments[:2000],
                 "outcome": outcome, "detail": detail[:400] if detail else None},
            )

    def read_audit(self, limit: int, actor: str | None) -> list[dict[str, Any]]:
        return self._rows(
            """
            SELECT TOP (:limit) id, logged_at, actor, role, tool, arguments, outcome, detail
            FROM dbo.mcp_audit_log
            WHERE (:actor IS NULL OR actor = :actor)
            ORDER BY id DESC
            """,
            {"limit": limit, "actor": actor},
        )
