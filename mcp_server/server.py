"""MCP wiring: turns InventoryService methods into MCP tools.

Every call goes through `_audited`, which
  1. checks the caller's role may use the tool (again: defense in depth),
  2. runs the tool,
  3. writes one row to mcp_audit_log with the outcome: OK, DENIED or ERROR.
"""
import json
from typing import Any, Callable, Literal

from mcp.server.mcpserver import MCPServer
from mcp.server.mcpserver.exceptions import ToolError
from mcp.types import ToolAnnotations

from mcp_server.permissions import Actor
from mcp_server.service import InventoryError, InventoryService, PermissionDenied

READ = ToolAnnotations(read_only_hint=True, open_world_hint=False)
PLAN = ToolAnnotations(read_only_hint=False, destructive_hint=False, open_world_hint=False)
COMMIT = ToolAnnotations(read_only_hint=False, destructive_hint=True, idempotent_hint=False, open_world_hint=False)

INSTRUCTIONS = """\
Inventory system tools. Stock quantities live in SQL Server.
To change stock: call plan_stock_change, show the user the plan (product, quantity,
stock before -> after, reason), and call commit_plan only after the user explicitly
says yes. Never commit a plan the user has not seen. If commit_plan says the stock
changed, make a new plan and ask again."""


def build_server(service: InventoryService) -> MCPServer:
    actor: Actor = service.actor
    server = MCPServer(name="inventory", instructions=INSTRUCTIONS)

    def _audited(tool: str, arguments: dict[str, Any], run: Callable[[], Any]) -> Any:
        def audit(outcome: str, detail: str | None) -> None:
            service.store.write_audit(
                actor=actor.user, role=actor.role.value, tool=tool,
                arguments=json.dumps(arguments, ensure_ascii=False, default=str),
                outcome=outcome, detail=detail,
            )

        if not actor.can_use(tool):
            audit("DENIED", f"role {actor.role.value} may not use {tool}")
            raise ToolError(f"Your role ({actor.role.value}) may not use {tool}")
        try:
            result = run()
        except PermissionDenied as exc:
            audit("DENIED", str(exc))
            raise ToolError(str(exc)) from exc
        except InventoryError as exc:
            audit("ERROR", str(exc))
            raise ToolError(str(exc)) from exc
        except Exception as exc:
            audit("ERROR", f"{type(exc).__name__}")  # details stay in server logs, not in the reply
            raise
        audit("OK", None)
        return result

    # ---------- read tools ----------
    def whoami() -> dict[str, Any]:
        """Show who you are connected as, your role, and the tools your role allows."""
        return _audited("whoami", {}, service.whoami)

    def search_products(query: str = "", limit: int = 20) -> list[dict[str, Any]]:
        """Search active products by name or SKU (empty query lists all). Returns id, sku, name, quantity, reorder level, price and category."""
        return _audited("search_products", {"query": query, "limit": limit},
                        lambda: service.search_products(query, limit))

    def get_product(product_id: int) -> dict[str, Any]:
        """Get one product's full details, including current stock quantity."""
        return _audited("get_product", {"product_id": product_id},
                        lambda: service.get_product(product_id))

    def get_stock_movements(product_id: int, limit: int = 20) -> list[dict[str, Any]]:
        """Latest stock movements (RECEIVE / ISSUE / ADJUST) for a product, newest first."""
        return _audited("get_stock_movements", {"product_id": product_id, "limit": limit},
                        lambda: service.get_stock_movements(product_id, limit))

    def low_stock_report() -> list[dict[str, Any]]:
        """Products whose stock is below their reorder level, biggest shortage first."""
        return _audited("low_stock_report", {}, service.low_stock_report)

    def inventory_value_by_category() -> list[dict[str, Any]]:
        """Stock value (quantity x price) and unit count per category."""
        return _audited("inventory_value_by_category", {}, service.inventory_value_by_category)

    def top_issued_products(days: int = 30, top: int = 3) -> list[dict[str, Any]]:
        """Top N most-issued products in each category over the last N days."""
        return _audited("top_issued_products", {"days": days, "top": top},
                        lambda: service.top_issued_products(days, top))

    # ---------- write tools (plan / commit) ----------
    def plan_stock_change(product_id: int, action: Literal["receive", "issue"],
                          quantity: int, reason: str) -> dict[str, Any]:
        """Propose a stock change WITHOUT applying it. Returns a plan with stock before -> after.
        Show the plan to the user; only call commit_plan after they confirm. Plans expire after 10 minutes."""
        args = {"product_id": product_id, "action": action, "quantity": quantity, "reason": reason}
        return _audited("plan_stock_change", args,
                        lambda: service.plan_stock_change(product_id, action, quantity, reason))

    def commit_plan(plan_id: str) -> dict[str, Any]:
        """Apply a plan the user has explicitly confirmed. Fails if the plan expired, was already used, or stock changed since it was made."""
        return _audited("commit_plan", {"plan_id": plan_id}, lambda: service.commit_plan(plan_id))

    def cancel_plan(plan_id: str) -> dict[str, Any]:
        """Cancel a pending plan (for example when the user says no)."""
        return _audited("cancel_plan", {"plan_id": plan_id}, lambda: service.cancel_plan(plan_id))

    def list_my_plans(limit: int = 20) -> list[dict[str, Any]]:
        """Your recent plans and their status (PENDING, COMMITTED, CANCELLED, FAILED)."""
        return _audited("list_my_plans", {"limit": limit}, lambda: service.list_my_plans(limit))

    # ---------- admin tools ----------
    def get_audit_log(limit: int = 50, actor_name: str | None = None) -> list[dict[str, Any]]:
        """Recent MCP tool calls: who called which tool with which arguments, and the outcome. Optionally filter by user."""
        return _audited("get_audit_log", {"limit": limit, "actor_name": actor_name},
                        lambda: service.get_audit_log(limit, actor_name))

    tools: list[tuple[Callable[..., Any], ToolAnnotations]] = [
        (whoami, READ),
        (search_products, READ),
        (get_product, READ),
        (get_stock_movements, READ),
        (low_stock_report, READ),
        (inventory_value_by_category, READ),
        (top_issued_products, READ),
        (plan_stock_change, PLAN),
        (commit_plan, COMMIT),
        (cancel_plan, PLAN),
        (list_my_plans, READ),
        (get_audit_log, READ),
    ]
    for fn, annotations in tools:
        if actor.can_use(fn.__name__):  # least privilege: hidden tools cannot be called at all
            server.add_tool(fn, annotations=annotations)
    return server
