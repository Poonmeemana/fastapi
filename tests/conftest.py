"""Shared test helpers: an in-memory Store so MCP tests run without SQL Server."""
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any

import pytest

from mcp_server.permissions import Actor, Role
from mcp_server.service import InventoryError, InventoryService


class FakeStore:
    """Implements service.Store with plain dicts. `now` can be moved forward to test expiry."""

    def __init__(self) -> None:
        self.now = datetime(2027, 5, 3, 9, 0, tzinfo=timezone.utc)
        self.products: dict[int, dict[str, Any]] = {
            1: {"id": 1, "sku": "PEN-01", "name": "Blue pen", "quantity": 10, "reorder_level": 5, "price": 15.0},
            2: {"id": 2, "sku": "PAP-A4", "name": "A4 paper", "quantity": 2, "reorder_level": 5, "price": 120.0},
        }
        self.plans: dict[str, dict[str, Any]] = {}
        self.audit: list[dict[str, Any]] = []
        self.stock_calls: list[tuple[str, int, int, str]] = []

    # read
    def search_products(self, query, limit):
        q = query.lower()
        hits = [p for p in self.products.values() if q in p["name"].lower() or q in (p["sku"] or "").lower()]
        return hits[:limit]

    def get_product(self, product_id):
        p = self.products.get(product_id)
        return dict(p) if p else None

    def list_movements(self, product_id, limit):
        return []

    def low_stock_report(self):
        return [p for p in self.products.values() if p["quantity"] < p["reorder_level"]]

    def value_by_category(self):
        return []

    def top_issued(self, days, top):
        return []

    # plans
    def create_plan(self, *, created_by, action, product_id, quantity, reason, quantity_before, ttl):
        plan_id = str(uuid.uuid4())
        self.plans[plan_id] = {
            "id": plan_id, "created_by": created_by, "action": action, "product_id": product_id,
            "quantity": quantity, "reason": reason, "quantity_before": quantity_before,
            "status": "PENDING", "expires_at": self.now + ttl,
        }
        return {"id": plan_id, "expires_at": (self.now + ttl).isoformat()}

    def get_plan(self, plan_id):
        plan = self.plans.get(plan_id)
        return dict(plan) if plan else None

    def claim_plan(self, plan_id, created_by):
        plan = self.plans.get(plan_id)
        if (plan is None or plan["created_by"] != created_by or plan["status"] != "PENDING"
                or plan["expires_at"] <= self.now):
            return None
        plan["status"] = "COMMITTING"
        return dict(plan)

    def finish_plan(self, plan_id, status, *, result_quantity=None, error=None):
        self.plans[plan_id].update(status=status, result_quantity=result_quantity, error=error)

    def cancel_plan(self, plan_id, created_by):
        plan = self.plans.get(plan_id)
        if plan is None or plan["created_by"] != created_by or plan["status"] != "PENDING":
            return False
        plan["status"] = "CANCELLED"
        return True

    def list_plans(self, created_by, limit):
        return [p for p in self.plans.values() if p["created_by"] == created_by][:limit]

    # stock: same rules as sp_ReceiveStock / sp_IssueStock
    def apply_stock_change(self, action, product_id, quantity, reason):
        self.stock_calls.append((action, product_id, quantity, reason))
        product = self.products[product_id]
        if action == "ISSUE" and product["quantity"] < quantity:
            raise InventoryError("Not enough stock")
        product["quantity"] += quantity if action == "RECEIVE" else -quantity
        return product["quantity"]

    # audit
    def write_audit(self, *, actor, role, tool, arguments, outcome, detail):
        self.audit.append({"actor": actor, "role": role, "tool": tool, "arguments": arguments,
                           "outcome": outcome, "detail": detail})

    def read_audit(self, limit, actor):
        rows = [a for a in reversed(self.audit) if actor is None or a["actor"] == actor]
        return rows[:limit]


@pytest.fixture
def store() -> FakeStore:
    return FakeStore()


@pytest.fixture
def make_service(store):
    def _make(user: str = "alice", role: Role = Role.CLERK) -> InventoryService:
        return InventoryService(store, Actor(user=user, role=role))
    return _make
