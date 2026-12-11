"""Business rules for the MCP tools. No SQL and no MCP here, so it is easy to test.

The plan/commit flow for writes:
  1. plan_stock_change  checks the request and saves a PENDING plan. Stock is NOT changed.
  2. The assistant shows the plan (before -> after) to the user and waits for a yes.
  3. commit_plan        claims the plan (only once, only by its creator, only before it
                        expires), checks stock has not changed since the plan was made,
                        then runs the real stored procedure.
"""
from datetime import timedelta
from typing import Any, Literal, Protocol

from mcp_server.permissions import Actor

PLAN_TTL = timedelta(minutes=10)
MAX_QUANTITY = 1_000_000
MAX_LIMIT = 100


class InventoryError(Exception):
    """An expected problem the assistant should see as a clear message (not a crash)."""


class PermissionDenied(InventoryError):
    pass


class Store(Protocol):
    """Everything the service needs from the database. mcp_server/store.py implements it."""

    def search_products(self, query: str, limit: int) -> list[dict[str, Any]]: ...
    def get_product(self, product_id: int) -> dict[str, Any] | None: ...
    def list_movements(self, product_id: int, limit: int) -> list[dict[str, Any]]: ...
    def low_stock_report(self) -> list[dict[str, Any]]: ...
    def value_by_category(self) -> list[dict[str, Any]]: ...
    def top_issued(self, days: int, top: int) -> list[dict[str, Any]]: ...

    def create_plan(self, *, created_by: str, action: str, product_id: int, quantity: int,
                    reason: str, quantity_before: int, ttl: timedelta) -> dict[str, Any]: ...
    def get_plan(self, plan_id: str) -> dict[str, Any] | None: ...
    def claim_plan(self, plan_id: str, created_by: str) -> dict[str, Any] | None: ...
    def finish_plan(self, plan_id: str, status: str, *, result_quantity: int | None = None,
                    error: str | None = None) -> None: ...
    def cancel_plan(self, plan_id: str, created_by: str) -> bool: ...
    def list_plans(self, created_by: str, limit: int) -> list[dict[str, Any]]: ...

    def apply_stock_change(self, action: str, product_id: int, quantity: int, reason: str) -> int: ...

    def write_audit(self, *, actor: str, role: str, tool: str, arguments: str,
                    outcome: str, detail: str | None) -> None: ...
    def read_audit(self, limit: int, actor: str | None) -> list[dict[str, Any]]: ...


def _check_limit(limit: int) -> int:
    if not 1 <= limit <= MAX_LIMIT:
        raise InventoryError(f"limit must be between 1 and {MAX_LIMIT}")
    return limit


class InventoryService:
    def __init__(self, store: Store, actor: Actor):
        self.store = store
        self.actor = actor

    # ---------- read ----------
    def whoami(self) -> dict[str, Any]:
        from mcp_server.permissions import TOOLS_BY_ROLE

        return {
            "user": self.actor.user,
            "role": self.actor.role.value,
            "tools": sorted(TOOLS_BY_ROLE[self.actor.role]),
        }

    def search_products(self, query: str = "", limit: int = 20) -> list[dict[str, Any]]:
        return self.store.search_products(query.strip(), _check_limit(limit))

    def get_product(self, product_id: int) -> dict[str, Any]:
        return self._require_product(product_id)

    def get_stock_movements(self, product_id: int, limit: int = 20) -> list[dict[str, Any]]:
        self._require_product(product_id)
        return self.store.list_movements(product_id, _check_limit(limit))

    def low_stock_report(self) -> list[dict[str, Any]]:
        return self.store.low_stock_report()

    def inventory_value_by_category(self) -> list[dict[str, Any]]:
        return self.store.value_by_category()

    def top_issued_products(self, days: int = 30, top: int = 3) -> list[dict[str, Any]]:
        if not 1 <= days <= 3650:
            raise InventoryError("days must be between 1 and 3650")
        if not 1 <= top <= 20:
            raise InventoryError("top must be between 1 and 20")
        return self.store.top_issued(days, top)

    # ---------- write: plan / commit ----------
    def plan_stock_change(self, product_id: int, action: Literal["receive", "issue"],
                          quantity: int, reason: str) -> dict[str, Any]:
        action_code = {"receive": "RECEIVE", "issue": "ISSUE"}.get(action)
        if action_code is None:
            raise InventoryError("action must be 'receive' or 'issue'")
        if not 1 <= quantity <= MAX_QUANTITY:
            raise InventoryError(f"quantity must be between 1 and {MAX_QUANTITY}")
        reason = reason.strip()
        if len(reason) < 3:
            raise InventoryError("reason is required (at least 3 characters) so the change can be audited")
        if len(reason) > 200:
            raise InventoryError("reason must be at most 200 characters")

        product = self._require_product(product_id)
        before = product["quantity"]
        if action_code == "ISSUE" and quantity > before:
            raise InventoryError(f"Not enough stock: {product['name']} has {before}, cannot issue {quantity}")
        after = before + quantity if action_code == "RECEIVE" else before - quantity

        plan = self.store.create_plan(
            created_by=self.actor.user, action=action_code, product_id=product_id,
            quantity=quantity, reason=reason, quantity_before=before, ttl=PLAN_TTL,
        )
        return {
            "plan_id": plan["id"],
            "status": "PENDING",
            "action": action_code,
            "product": {"id": product["id"], "sku": product.get("sku"), "name": product["name"]},
            "quantity": quantity,
            "stock_before": before,
            "stock_after": after,
            "reason": reason,
            "expires_at": plan["expires_at"],
            "next_step": "Nothing has changed yet. Show this plan to the user and call "
                         "commit_plan only after they explicitly confirm it.",
        }

    def commit_plan(self, plan_id: str) -> dict[str, Any]:
        plan = self.store.claim_plan(plan_id, self.actor.user)
        if plan is None:
            raise self._why_not_claimable(plan_id)

        # The user approved "before -> after". If someone changed the stock since,
        # that preview is no longer true, so stop and ask for a new plan.
        product = self.store.get_product(plan["product_id"])
        current = product["quantity"] if product else None
        if current != plan["quantity_before"]:
            message = (f"Stock changed since the plan was made (was {plan['quantity_before']}, "
                       f"now {current}). Create a new plan and confirm it again.")
            self.store.finish_plan(plan_id, "FAILED", error=message)
            raise InventoryError(message)

        try:
            new_quantity = self.store.apply_stock_change(
                plan["action"], plan["product_id"], plan["quantity"], plan["reason"])
        except InventoryError as exc:
            self.store.finish_plan(plan_id, "FAILED", error=str(exc))
            raise
        except Exception:
            self.store.finish_plan(plan_id, "FAILED", error="Unexpected database error")
            raise

        self.store.finish_plan(plan_id, "COMMITTED", result_quantity=new_quantity)
        return {
            "plan_id": plan_id,
            "status": "COMMITTED",
            "action": plan["action"],
            "product_id": plan["product_id"],
            "quantity": plan["quantity"],
            "stock_after": new_quantity,
        }

    def cancel_plan(self, plan_id: str) -> dict[str, Any]:
        if not self.store.cancel_plan(plan_id, self.actor.user):
            raise self._why_not_claimable(plan_id)
        return {"plan_id": plan_id, "status": "CANCELLED"}

    def list_my_plans(self, limit: int = 20) -> list[dict[str, Any]]:
        return self.store.list_plans(self.actor.user, _check_limit(limit))

    # ---------- admin ----------
    def get_audit_log(self, limit: int = 50, actor: str | None = None) -> list[dict[str, Any]]:
        return self.store.read_audit(_check_limit(limit), actor)

    # ---------- helpers ----------
    def _require_product(self, product_id: int) -> dict[str, Any]:
        product = self.store.get_product(product_id)
        if product is None:
            raise InventoryError(f"Product {product_id} not found")
        return product

    def _why_not_claimable(self, plan_id: str) -> InventoryError:
        plan = self.store.get_plan(plan_id)
        if plan is None:
            return InventoryError(f"Plan {plan_id} not found")
        if plan["created_by"] != self.actor.user:
            return PermissionDenied("Only the person who created a plan can commit or cancel it")
        if plan["status"] != "PENDING":
            return InventoryError(f"Plan is already {plan['status']}")
        return InventoryError("Plan has expired. Create a new plan and confirm it again.")
