"""Wait for a sleeping database instead of failing.

Azure SQL's free plan pauses when idle. The first connection wakes it up but fails
with error 40613, so we keep trying to connect for up to a minute.

Only opening the connection is retried, never a statement: a stock change can't run twice.
"""
import logging
import time
from typing import Callable

from sqlalchemy.engine import Connection, Engine
from sqlalchemy.exc import DBAPIError
from sqlalchemy.exc import TimeoutError as PoolTimeout

logger = logging.getLogger(__name__)

# Database paused (40613) or still opening (4060), other temporary Azure SQL errors,
# then ODBC codes for "can't reach the server" and "timed out".
TRANSIENT_CODES = (
    "40613", "4060", "40197", "40501", "49918", "49919", "49920", "4221",
    "08001", "08S01", "HYT00", "HYT01",
)


class DatabaseUnavailable(Exception):
    """The database did not become ready within the time limit."""


def is_transient(exc: Exception) -> bool:
    if isinstance(exc, PoolTimeout):  # every connection is busy waiting for the same wake-up
        return True
    return isinstance(exc, DBAPIError) and any(code in str(exc.orig) for code in TRANSIENT_CODES)


def connect_when_ready(
    engine: Engine,
    timeout: float = 60.0,
    delay: float = 3.0,
    *,
    clock: Callable[[], float] = time.monotonic,
    sleep: Callable[[float], None] = time.sleep,
) -> Connection:
    """engine.connect(), retrying temporary errors until `timeout` seconds have passed."""
    deadline = clock() + timeout
    while True:
        try:
            return engine.connect()
        except (DBAPIError, PoolTimeout) as exc:
            if not is_transient(exc):
                raise
            if clock() + delay > deadline:
                raise DatabaseUnavailable from exc
            logger.warning("Database not ready, trying again: %s", exc)
        sleep(delay)
