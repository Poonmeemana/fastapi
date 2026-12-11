"""MCP plan/commit against a real SQL Server (skipped when the database is not reachable).

Needs the database from database/init_db.py and a .env file. Run: pytest -v
"""
import uuid
from concurrent.futures import ThreadPoolExecutor

import pytest
from sqlalchemy import text

from mcp_server.permissions import Actor, Role
from mcp_server.service import InventoryError, InventoryService
from mcp_server.store import SqlStore


@pytest.fixture(scope="module")
def engine():
    try:
        from database import engine as app_engine

        with app_engine.connect() as conn:
            conn.execute(text("SELECT 1 FROM dbo.mcp_plans WHERE 1 = 0"))
    except Exception as exc:  # no .env, no server, or init_db.py not run yet
        pytest.skip(f"SQL Server with MCP tables not reachable: {exc}")
    return app_engine


@pytest.fixture
def product_id(engine):
    import repository as repo

    with engine.connect() as conn:
        pid = repo.create_product(conn, {
            "sku": f"MCP-{uuid.uuid4().hex[:8]}", "name": "MCP test item", "description": None,
            "category_id": None, "supplier_id": None, "price": 1, "quantity": 10, "reorder_level": 0,
        })
    yield pid
    with engine.connect() as conn:
        repo.deactivate_product(conn, pid)


def test_plan_commit_updates_stock_ledger_and_plan(engine, product_id):
    user = f"test-{uuid.uuid4().hex[:6]}"
    service = InventoryService(SqlStore(engine), Actor(user, Role.CLERK))

    plan = service.plan_stock_change(product_id, "issue", 4, "mcp integration test")
    assert service.get_product(product_id)["quantity"] == 10  # plan alone changes nothing

    result = service.commit_plan(plan["plan_id"])

    assert result["stock_after"] == 6
    with engine.connect() as conn:
        ledger = conn.execute(text(
            "SELECT TOP 1 movement_type, quantity_change, reason FROM dbo.stock_movements "
            "WHERE product_id = :id ORDER BY id DESC"), {"id": product_id}).one()
        status = conn.execute(text("SELECT status, result_quantity FROM dbo.mcp_plans WHERE id = :id"),
                              {"id": plan["plan_id"]}).one()
    assert tuple(ledger) == ("ISSUE", -4, "mcp integration test")
    assert tuple(status) == ("COMMITTED", 6)


def test_same_plan_committed_twice_at_once_applies_once(engine, product_id):
    user = f"test-{uuid.uuid4().hex[:6]}"
    service = InventoryService(SqlStore(engine), Actor(user, Role.CLERK))
    plan = service.plan_stock_change(product_id, "issue", 1, "double commit test")

    def try_commit(_):
        try:
            service.commit_plan(plan["plan_id"])
            return "ok"
        except InventoryError:
            return "rejected"

    with ThreadPoolExecutor(max_workers=5) as pool:
        results = list(pool.map(try_commit, range(5)))

    assert results.count("ok") == 1
    assert service.get_product(product_id)["quantity"] == 9


def test_audit_rows_are_written(engine):
    store = SqlStore(engine)
    user = f"test-{uuid.uuid4().hex[:6]}"
    store.write_audit(actor=user, role="clerk", tool="whoami", arguments="{}", outcome="OK", detail=None)

    rows = store.read_audit(10, user)
    assert [(r["tool"], r["outcome"]) for r in rows] == [("whoami", "OK")]
