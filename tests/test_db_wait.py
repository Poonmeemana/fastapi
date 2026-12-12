"""Waiting for a sleeping database (db_wait.py). No database needed: a fake engine stands in."""
from contextlib import contextmanager

import pytest
from sqlalchemy.exc import DBAPIError, OperationalError
from sqlalchemy.exc import TimeoutError as PoolTimeout

from db_wait import DatabaseUnavailable, connect_when_ready


def db_error(message: str) -> DBAPIError:
    return OperationalError("SELECT 1", {}, Exception(message))


PAUSED = db_error("('HY000', 'Database InventoryDB is not currently available. (40613)')")
BAD_LOGIN = db_error("('28000', \"[28000] Login failed for user 'x'. (18456)\")")


class FakeEngine:
    """connect() raises each error in turn, then keeps returning a connection."""

    def __init__(self, *errors, forever=None):
        self.errors, self.forever, self.attempts = list(errors), forever, 0

    def connect(self):
        self.attempts += 1
        if self.errors:
            raise self.errors.pop(0)
        if self.forever:
            raise self.forever
        return "connection"


class FakeTime:
    """A clock that only moves when the code sleeps."""

    def __init__(self):
        self.now = 0.0

    def clock(self):
        return self.now

    def sleep(self, seconds):
        self.now += seconds


def connect(engine, time=None):
    time = time or FakeTime()
    return connect_when_ready(engine, timeout=60, delay=3, clock=time.clock, sleep=time.sleep)


def test_waits_until_a_paused_database_is_ready():
    engine = FakeEngine(PAUSED, PAUSED)
    assert connect(engine) == "connection"
    assert engine.attempts == 3


def test_gives_up_after_the_time_limit():
    time = FakeTime()
    with pytest.raises(DatabaseUnavailable):
        connect(FakeEngine(forever=PAUSED), time)
    assert 50 <= time.now <= 60


def test_wrong_password_fails_at_once():
    engine = FakeEngine(forever=BAD_LOGIN)
    with pytest.raises(DBAPIError):
        connect(engine)
    assert engine.attempts == 1


def test_busy_connection_pool_is_retried():
    assert connect(FakeEngine(PoolTimeout("QueuePool limit reached"))) == "connection"


@pytest.fixture
def api(monkeypatch):
    """The real app. database.py only needs these set; nothing connects on import."""
    from fastapi.testclient import TestClient

    monkeypatch.setenv("DB_USER", "test")
    monkeypatch.setenv("DB_PASSWORD", "test")
    import main

    return main, TestClient(main.app)


def test_app_starts_without_a_database(api, monkeypatch):
    main, client = api
    monkeypatch.setattr(main, "engine", FakeEngine(forever=PAUSED))
    with client:  # runs the startup code
        assert client.get("/").status_code == 200


def test_unavailable_database_returns_503(api, monkeypatch):
    main, client = api

    def unavailable(_engine):
        raise DatabaseUnavailable

    monkeypatch.setattr(main, "connect_when_ready", unavailable)
    assert client.get("/products").status_code == 503


def test_not_enough_stock_is_409_and_never_retried(api, monkeypatch):
    main, client = api
    calls = []

    @contextmanager
    def connection():
        yield object()

    def issue_stock(*args):
        calls.append(args)
        raise db_error("[42000] Not enough stock (50002)")

    monkeypatch.setattr(main, "connect_when_ready", lambda _engine: connection())
    monkeypatch.setattr(main.repo, "issue_stock", issue_stock)
    assert client.post("/products/1/issue", json={"quantity": 9999}).status_code == 409
    assert len(calls) == 1


def test_database_still_opening_is_retried():
    # Seen when SQL Server is already up but InventoryDB is not open yet.
    opening = db_error("('42000', 'Cannot open database \"InventoryDB\" requested by the login. (4060)')")
    assert connect(FakeEngine(opening)) == "connection"
