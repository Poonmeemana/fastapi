"""Instant low-stock alert (alerts.py). No database needed: a tiny local server stands in for n8n."""
import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from alerts import crossed_reorder_level, send_low_stock_alert

PRODUCT = {"id": 4, "sku": "ACC-002", "name": "สาย USB-C", "quantity": 4, "reorder_level": 5}


@pytest.mark.parametrize(
    ("before", "after", "level", "expected"),
    [
        (6, 4, 5, True),    # 6 -> 4 crosses below 5: alert
        (5, 4, 5, True),    # exactly at the level is not low yet, 4 is
        (4, 3, 5, False),   # already low: no second alert
        (9, 5, 5, False),   # 5 is not below 5
        (3, 0, 0, False),   # reorder level 0: never low
    ],
)
def test_crossed_reorder_level(before, after, level, expected):
    assert crossed_reorder_level(before, after, level) is expected


@pytest.fixture
def webhook():
    """A local HTTP server that records every JSON body POSTed to it."""
    received = []

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            length = int(self.headers["Content-Length"])
            received.append(json.loads(self.rfile.read(length)))
            self.send_response(200)
            self.end_headers()

        def log_message(self, *args):  # keep test output quiet
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{server.server_port}/webhook/stock-low", received
    server.shutdown()


def test_sends_product_as_json(webhook, monkeypatch):
    url, received = webhook
    monkeypatch.setenv("STOCK_ALERT_WEBHOOK_URL", url)
    send_low_stock_alert(PRODUCT)
    assert received == [{
        "event": "stock.low", "id": 4, "sku": "ACC-002", "name": "สาย USB-C",
        "quantity": 4, "reorder_level": 5, "shortage": 1,
    }]


def test_does_nothing_without_url(webhook, monkeypatch):
    _, received = webhook
    monkeypatch.delenv("STOCK_ALERT_WEBHOOK_URL", raising=False)
    send_low_stock_alert(PRODUCT)
    assert received == []


def test_unreachable_webhook_does_not_raise(monkeypatch):
    monkeypatch.setenv("STOCK_ALERT_WEBHOOK_URL", "http://127.0.0.1:9/nothing-here")
    send_low_stock_alert(PRODUCT)  # must only log a warning
