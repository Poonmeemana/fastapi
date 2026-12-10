"""Concurrency test for sp_IssueStock against a real SQL Server.

Stock is 10 units; 50 requests try to issue 1 unit each at the same moment.
Row locking (UPDLOCK, ROWLOCK) must let exactly 10 succeed and reject 40 with
error 50002, leaving stock at 0 and exactly 10 ISSUE rows in the ledger.

Needs the database from database/init_db.py and a .env file. Run: pytest -v
"""
import threading
import uuid
from concurrent.futures import ThreadPoolExecutor

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError

STOCK = 10
REQUESTS = 50


@pytest.fixture(scope="module")
def engine():
    try:
        from sqlalchemy import create_engine

        from database import engine as app_engine

        # One connection per request, so all of them can hit the database at once.
        eng = create_engine(app_engine.url, pool_size=REQUESTS + 2, isolation_level="AUTOCOMMIT")
        with eng.connect() as conn:
            conn.execute(text("SELECT 1"))
    except Exception as exc:  # no .env or no server: skip instead of failing
        pytest.skip(f"SQL Server not reachable: {exc}")
    return eng


def test_concurrent_issues_never_oversell(engine):
    import repository as repo

    with engine.connect() as conn:
        product_id = repo.create_product(conn, {
            "sku": f"TEST-{uuid.uuid4().hex[:8]}",
            "name": "Concurrency test item",
            "description": None,
            "category_id": None,
            "supplier_id": None,
            "price": 1,
            "quantity": 0,
            "reorder_level": 0,
        })
        repo.receive_stock(conn, product_id, STOCK, "concurrency test")

    start = threading.Barrier(REQUESTS)

    def issue_one(_: int) -> str:
        with engine.connect() as conn:
            start.wait()  # release all requests together
            try:
                repo.issue_stock(conn, product_id, 1, "concurrency test")
                return "ok"
            except DBAPIError as exc:
                return "insufficient" if "(50002)" in str(exc.orig) else f"error: {exc.orig}"

    try:
        with ThreadPoolExecutor(max_workers=REQUESTS) as pool:
            results = list(pool.map(issue_one, range(REQUESTS)))

        with engine.connect() as conn:
            final = repo.get_product(conn, product_id)["quantity"]
            issues = conn.execute(
                text("SELECT COUNT(*) FROM dbo.stock_movements WHERE product_id = :id AND movement_type = 'ISSUE'"),
                {"id": product_id},
            ).scalar_one()

        assert results.count("ok") == STOCK
        assert results.count("insufficient") == REQUESTS - STOCK
        assert final == 0
        assert issues == STOCK
    finally:
        with engine.connect() as conn:
            repo.deactivate_product(conn, product_id)
