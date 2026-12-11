"""The MCP layer, tested through a real MCP client connected in-process."""
import asyncio
import json
from typing import Any

import pytest
from mcp import Client

from mcp_server.permissions import READ_TOOLS, TOOLS_BY_ROLE, WRITE_TOOLS, Actor, Role
from mcp_server.server import build_server
from mcp_server.service import InventoryService


def run(coro):
    return asyncio.run(coro)


async def list_tool_names(service: InventoryService) -> set[str]:
    async with Client(build_server(service)) as client:
        return {t.name for t in (await client.list_tools()).tools}


async def call(service: InventoryService, tool: str, args: dict[str, Any]):
    async with Client(build_server(service)) as client:
        return await client.call_tool(tool, args)


def payload(result) -> Any:
    """The tool's return value: structured content, else the first text block parsed as JSON."""
    if result.structured_content is not None:
        data = result.structured_content
        return data.get("result", data) if isinstance(data, dict) else data
    return json.loads(result.content[0].text)


@pytest.mark.parametrize("role", list(Role))
def test_each_role_sees_exactly_its_tools(store, role):
    service = InventoryService(store, Actor("alice", role))
    assert run(list_tool_names(service)) == set(TOOLS_BY_ROLE[role])


def test_viewer_cannot_see_write_tools(store):
    names = run(list_tool_names(InventoryService(store, Actor("vic", Role.VIEWER))))
    assert names == set(READ_TOOLS)
    assert not names & WRITE_TOOLS


def test_viewer_calling_a_write_tool_is_rejected(store):
    result = run(call(InventoryService(store, Actor("vic", Role.VIEWER)),
                      "plan_stock_change",
                      {"product_id": 1, "action": "issue", "quantity": 1, "reason": "try"}))
    assert result.is_error
    assert store.plans == {}


def test_plan_then_commit_through_mcp_is_audited(store, make_service):
    service = make_service("alice", Role.CLERK)

    plan = payload(run(call(service, "plan_stock_change",
                            {"product_id": 1, "action": "issue", "quantity": 2, "reason": "for desk 3"})))
    committed = payload(run(call(service, "commit_plan", {"plan_id": plan["plan_id"]})))

    assert committed["stock_after"] == 8
    assert [(a["tool"], a["outcome"]) for a in store.audit] == [
        ("plan_stock_change", "OK"),
        ("commit_plan", "OK"),
    ]
    assert all(a["actor"] == "alice" and a["role"] == "clerk" for a in store.audit)
    assert json.loads(store.audit[0]["arguments"])["reason"] == "for desk 3"


def test_errors_are_returned_to_the_assistant_and_audited(store, make_service):
    result = run(call(make_service(), "plan_stock_change",
                      {"product_id": 2, "action": "issue", "quantity": 99, "reason": "big order"}))

    assert result.is_error
    assert "Not enough stock" in result.content[0].text
    assert store.audit[-1]["outcome"] == "ERROR"


def test_committing_someone_elses_plan_is_audited_as_denied(store, make_service):
    plan = make_service("alice").plan_stock_change(1, "issue", 1, "for desk 3")

    result = run(call(make_service("bob"), "commit_plan", {"plan_id": plan["plan_id"]}))

    assert result.is_error
    assert store.audit[-1] == {**store.audit[-1], "actor": "bob", "outcome": "DENIED"}
    assert store.products[1]["quantity"] == 10


def test_manager_can_read_the_audit_log(store, make_service):
    run(call(make_service("alice"), "low_stock_report", {}))
    rows = payload(run(call(make_service("meg", Role.MANAGER), "get_audit_log", {"actor_name": "alice"})))

    assert [r["tool"] for r in rows] == ["low_stock_report"]
