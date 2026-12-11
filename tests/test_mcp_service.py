"""Plan/commit rules, tested against the in-memory FakeStore (no database needed)."""
from datetime import timedelta

import pytest

from mcp_server.service import InventoryError, PermissionDenied


def test_plan_does_not_change_stock(store, make_service):
    plan = make_service().plan_stock_change(1, "issue", 3, "for meeting room")

    assert plan["status"] == "PENDING"
    assert (plan["stock_before"], plan["stock_after"]) == (10, 7)
    assert store.products[1]["quantity"] == 10
    assert store.stock_calls == []


def test_commit_applies_the_planned_change_once(store, make_service):
    service = make_service()
    plan = service.plan_stock_change(1, "receive", 5, "delivery from supplier")

    result = service.commit_plan(plan["plan_id"])

    assert result["stock_after"] == 15
    assert store.stock_calls == [("RECEIVE", 1, 5, "delivery from supplier")]
    with pytest.raises(InventoryError, match="already COMMITTED"):
        service.commit_plan(plan["plan_id"])
    assert len(store.stock_calls) == 1


def test_only_the_creator_can_commit(store, make_service):
    plan = make_service("alice").plan_stock_change(1, "issue", 1, "for desk 3")

    with pytest.raises(PermissionDenied):
        make_service("bob").commit_plan(plan["plan_id"])
    assert store.products[1]["quantity"] == 10


def test_expired_plan_cannot_be_committed(store, make_service):
    service = make_service()
    plan = service.plan_stock_change(1, "issue", 1, "for desk 3")
    store.now += timedelta(minutes=11)

    with pytest.raises(InventoryError, match="expired"):
        service.commit_plan(plan["plan_id"])
    assert store.stock_calls == []


def test_commit_refuses_when_stock_changed_since_plan(store, make_service):
    service = make_service()
    plan = service.plan_stock_change(1, "issue", 3, "for meeting room")
    store.products[1]["quantity"] = 4  # someone else issued stock in the meantime

    with pytest.raises(InventoryError, match="Stock changed"):
        service.commit_plan(plan["plan_id"])
    assert store.plans[plan["plan_id"]]["status"] == "FAILED"
    assert store.stock_calls == []


def test_cannot_plan_to_issue_more_than_in_stock(make_service):
    with pytest.raises(InventoryError, match="Not enough stock"):
        make_service().plan_stock_change(2, "issue", 3, "big order")


@pytest.mark.parametrize("quantity, reason, message", [
    (0, "valid reason", "quantity"),
    (5, "  ", "reason is required"),
    (5, "x" * 201, "at most 200"),
])
def test_plan_input_validation(make_service, quantity, reason, message):
    with pytest.raises(InventoryError, match=message):
        make_service().plan_stock_change(1, "receive", quantity, reason)


def test_cancelled_plan_cannot_be_committed(store, make_service):
    service = make_service()
    plan = service.plan_stock_change(1, "issue", 1, "for desk 3")

    assert service.cancel_plan(plan["plan_id"])["status"] == "CANCELLED"
    with pytest.raises(InventoryError, match="already CANCELLED"):
        service.commit_plan(plan["plan_id"])


def test_unknown_plan_and_product(make_service):
    service = make_service()
    with pytest.raises(InventoryError, match="not found"):
        service.commit_plan("00000000-0000-0000-0000-000000000000")
    with pytest.raises(InventoryError, match="Product 99 not found"):
        service.get_product(99)
