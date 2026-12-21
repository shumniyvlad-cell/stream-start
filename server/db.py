"""SQLite persistence layer for Stream Start orders."""
from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

VALID_STATUSES = ("draft", "pending_payment", "paid")


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat()


class OrderStore:
    """Thread-safe SQLite store for orders in data/orders.db."""

    def __init__(self, db_path: Path) -> None:
        self.db_path = Path(db_path)
        self.init_db()

    def _connect(self) -> sqlite3.Connection:
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(self.db_path, timeout=10.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("PRAGMA busy_timeout=5000")
        return conn

    def init_db(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS orders (
                    id TEXT PRIMARY KEY,
                    created_at TEXT NOT NULL,
                    paid_at TEXT,
                    status TEXT NOT NULL,
                    amount_rub INTEGER NOT NULL,
                    payment_provider TEXT NOT NULL,
                    provider_tx_id TEXT,
                    channel_name TEXT NOT NULL,
                    customer_email TEXT NOT NULL DEFAULT '',
                    hardware_json TEXT NOT NULL,
                    stream_plan_json TEXT NOT NULL
                );
                CREATE INDEX IF NOT EXISTS idx_orders_provider_tx_id ON orders(provider_tx_id);
                CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
                """
            )

    @staticmethod
    def _row_to_dict(row: sqlite3.Row | None) -> dict[str, Any] | None:
        if row is None:
            return None
        data = dict(row)
        try:
            data["hardware"] = json.loads(data["hardware_json"])
        except Exception:
            data["hardware"] = {}
        try:
            data["stream_plan"] = json.loads(data["stream_plan_json"])
        except Exception:
            data["stream_plan"] = {}
        return data

    def create_order(
        self,
        *,
        order_id: str,
        amount_rub: int,
        payment_provider: str,
        channel_name: str,
        hardware: dict[str, Any],
        stream_plan: dict[str, Any],
        customer_email: str = "",
        status: str = "pending_payment",
        provider_tx_id: str | None = None,
    ) -> dict[str, Any]:
        if status not in VALID_STATUSES:
            raise ValueError(f"Unsupported order status: {status}")
        created_at = utc_now_iso()
        hardware_json = json.dumps(hardware, ensure_ascii=False)
        stream_plan_json = json.dumps(stream_plan, ensure_ascii=False)
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO orders (
                    id, created_at, paid_at, status, amount_rub,
                    payment_provider, provider_tx_id, channel_name,
                    customer_email, hardware_json, stream_plan_json
                ) VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    order_id,
                    created_at,
                    status,
                    int(amount_rub),
                    payment_provider,
                    provider_tx_id,
                    channel_name,
                    customer_email,
                    hardware_json,
                    stream_plan_json,
                ),
            )
        order = self.get_order(order_id)
        assert order is not None
        return order

    def get_order(self, order_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
        return self._row_to_dict(row)

    def get_order_by_tx_id(self, provider_tx_id: str) -> dict[str, Any] | None:
        if not provider_tx_id:
            return None
        with self._connect() as conn:
            row = conn.execute(
                "SELECT * FROM orders WHERE provider_tx_id = ?",
                (provider_tx_id,),
            ).fetchone()
        return self._row_to_dict(row)

    def set_provider_tx(
        self,
        order_id: str,
        provider_tx_id: str,
        payment_provider: str | None = None,
    ) -> dict[str, Any] | None:
        with self._connect() as conn:
            if payment_provider:
                conn.execute(
                    "UPDATE orders SET provider_tx_id = ?, payment_provider = ? WHERE id = ?",
                    (provider_tx_id, payment_provider, order_id),
                )
            else:
                conn.execute(
                    "UPDATE orders SET provider_tx_id = ? WHERE id = ?",
                    (provider_tx_id, order_id),
                )
        return self.get_order(order_id)

    def mark_paid(
        self,
        order_id: str,
        provider_tx_id: str | None = None,
    ) -> tuple[dict[str, Any] | None, bool]:
        """Atomically mark an order paid. Returns (order, newly_marked_paid)."""
        paid_at = utc_now_iso()
        with self._connect() as conn:
            cur = conn.execute(
                """
                UPDATE orders
                SET status = 'paid',
                    paid_at = ?,
                    provider_tx_id = COALESCE(?, provider_tx_id)
                WHERE id = ? AND status != 'paid'
                """,
                (paid_at, provider_tx_id, order_id),
            )
            newly_paid = cur.rowcount > 0
            row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
        return self._row_to_dict(row), newly_paid
