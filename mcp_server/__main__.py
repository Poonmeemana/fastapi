"""Run the inventory MCP server over stdio.

    MCP_USER=alice MCP_ROLE=clerk python -m mcp_server

Database settings come from the same .env as the API (see database.py).
"""
import sys
from pathlib import Path

# MCP clients may start the server from any folder; make the project root importable.
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from database import engine  # noqa: E402
from mcp_server.permissions import actor_from_env  # noqa: E402
from mcp_server.server import build_server  # noqa: E402
from mcp_server.service import InventoryService  # noqa: E402
from mcp_server.store import SqlStore  # noqa: E402


def main() -> None:
    service = InventoryService(SqlStore(engine), actor_from_env())
    build_server(service).run("stdio")


if __name__ == "__main__":
    main()
