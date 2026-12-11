"""Who is calling, and which tools their role may use.

Least privilege: a tool a role may not use is never registered on the server, so the
AI assistant does not even see it. The server also checks again on every call
(defense in depth), in case a tool is ever registered by mistake.
"""
import os
from dataclasses import dataclass
from enum import Enum


class Role(str, Enum):
    VIEWER = "viewer"    # read stock and reports
    CLERK = "clerk"      # + plan and commit stock changes
    MANAGER = "manager"  # + read the audit log


READ_TOOLS = frozenset({
    "whoami",
    "search_products",
    "get_product",
    "get_stock_movements",
    "low_stock_report",
    "inventory_value_by_category",
    "top_issued_products",
})
WRITE_TOOLS = frozenset({"plan_stock_change", "commit_plan", "cancel_plan", "list_my_plans"})
ADMIN_TOOLS = frozenset({"get_audit_log"})

TOOLS_BY_ROLE: dict[Role, frozenset[str]] = {
    Role.VIEWER: READ_TOOLS,
    Role.CLERK: READ_TOOLS | WRITE_TOOLS,
    Role.MANAGER: READ_TOOLS | WRITE_TOOLS | ADMIN_TOOLS,
}


@dataclass(frozen=True)
class Actor:
    user: str
    role: Role

    def can_use(self, tool: str) -> bool:
        return tool in TOOLS_BY_ROLE[self.role]


def actor_from_env() -> Actor:
    """Read the caller's identity from MCP_USER / MCP_ROLE.

    With the stdio transport the server runs as a local process, so identity comes from
    the config that starts it. A shared deployment would run over HTTP and take identity
    from a verified token (e.g. Microsoft Entra ID SSO) instead.
    """
    user = os.getenv("MCP_USER", "").strip()
    if not user:
        raise RuntimeError("MCP_USER is not set. Set it to the name of the person using the server.")
    role_name = os.getenv("MCP_ROLE", Role.VIEWER.value).strip().lower()  # default: least privilege
    try:
        role = Role(role_name)
    except ValueError:
        allowed = ", ".join(r.value for r in Role)
        raise RuntimeError(f"MCP_ROLE must be one of: {allowed} (got {role_name!r})") from None
    return Actor(user=user, role=role)
