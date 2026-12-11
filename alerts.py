"""Instant low-stock alert: tell a webhook (the n8n workflow) when a product becomes low.

The API calls this after an issue succeeds. Nothing here can make the issue fail:
without STOCK_ALERT_WEBHOOK_URL it does nothing, and a failed call is only logged.
"""
import json
import logging
import os
import urllib.request
from typing import Any

logger = logging.getLogger(__name__)


def crossed_reorder_level(before: int, after: int, reorder_level: int) -> bool:
    """True only when stock goes from not low to low ("low" = quantity < reorder_level).

    An issue that keeps an already-low product low returns False, so one product
    sends one alert, not one per issue.
    """
    return before >= reorder_level > after


def send_low_stock_alert(product: dict[str, Any]) -> None:
    """POST the product as JSON to STOCK_ALERT_WEBHOOK_URL. Never raises."""
    url = os.getenv("STOCK_ALERT_WEBHOOK_URL", "").strip()
    if not url:
        return
    body = {
        "event": "stock.low",
        "id": product["id"],
        "sku": product["sku"],
        "name": product["name"],
        "quantity": product["quantity"],
        "reorder_level": product["reorder_level"],
        "shortage": product["reorder_level"] - product["quantity"],
    }
    request = urllib.request.Request(
        url,
        data=json.dumps(body, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=5):
            pass
    except Exception as exc:  # the alert is a bonus; the stock change already succeeded
        logger.warning("Low-stock alert not sent for product %s: %s", product["id"], exc)
