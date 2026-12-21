"""Platega-ready payment adapter matching Vlad's existing Platega conventions.

Conventions aligned with own/hitrye-rils/tgbot/platega.py:
- Auth headers: X-MerchantId and X-Secret (checked via hmac.compare_digest on UTF-8 bytes)
- Create invoice: POST {PLATEGA_API_BASE}/transaction/process
- Re-check status: GET {PLATEGA_API_BASE}/transaction/{transaction_id}
- Never trust webhook body alone: always verify headers AND re-fetch status/amount/payload from Platega API.
"""
from __future__ import annotations

import hmac
from collections.abc import Mapping
from typing import Any

import httpx

from server.config import Settings

PLATEGA_METHODS: dict[str, int] = {
    "sbp": 2,
    "card": 11,
    "crypto": 13,
}


class PaymentError(RuntimeError):
    """Raised when payment provider is misconfigured or returns an error."""


class PlategaClient:
    """Async Platega REST client and webhook verifier."""

    def __init__(self, settings: Settings) -> None:
        self.settings = settings

    def is_configured(self) -> bool:
        return bool(self.settings.platega_merchant_id and self.settings.platega_secret)

    def _headers(self) -> dict[str, str]:
        return {
            "X-MerchantId": self.settings.platega_merchant_id,
            "X-Secret": self.settings.platega_secret,
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    def verify_webhook_headers(self, headers: Mapping[str, str]) -> bool:
        """Verify Platega webhook X-MerchantId & X-Secret headers in constant time."""
        if not self.is_configured():
            return False

        # Case-insensitive lookup for both Starlette Headers and plain dicts
        lowered = {str(k).lower(): str(v) for k, v in headers.items()}
        got_merchant = lowered.get("x-merchantid", "")
        got_secret = lowered.get("x-secret", "")

        def _same(got: str, expected: str) -> bool:
            return hmac.compare_digest(
                got.encode("utf-8", "replace"),
                expected.encode("utf-8"),
            )

        return _same(got_merchant, self.settings.platega_merchant_id) and _same(
            got_secret, self.settings.platega_secret
        )

    async def create_transaction(
        self,
        *,
        order_id: str,
        amount_rub: int,
        description: str,
        customer_email: str = "",
        method: str | None = None,
        return_url: str | None = None,
    ) -> dict[str, str]:
        """Create a live Platega payment transaction and return transaction_id + checkout_url."""
        if not self.is_configured():
            raise PaymentError("Platega credentials are not configured")

        chosen_method = (method or self.settings.platega_default_method or "sbp").lower()
        method_code = PLATEGA_METHODS.get(chosen_method, PLATEGA_METHODS["sbp"])
        ret = (return_url or self.settings.platega_return_url or "").strip()

        metadata: dict[str, str] = {"order_id": order_id}
        if customer_email:
            metadata["user_email"] = customer_email

        body: dict[str, Any] = {
            "paymentMethod": method_code,
            "paymentDetails": {"amount": int(amount_rub), "currency": "RUB"},
            "description": description,
            "return": ret,
            "failedUrl": ret,
            "payload": order_id,
            "orderId": order_id,
            "metadata": metadata,
        }

        url = f"{self.settings.platega_api_base}/transaction/process"
        try:
            async with httpx.AsyncClient(timeout=20.0) as client:
                resp = await client.post(url, json=body, headers=self._headers())
        except httpx.HTTPError as exc:
            raise PaymentError(f"Platega network error: {exc}") from exc

        try:
            data = resp.json()
        except Exception:
            data = resp.text[:300]

        if (
            resp.status_code >= 300
            or not isinstance(data, dict)
            or not data.get("transactionId")
            or not data.get("redirect")
        ):
            raise PaymentError(f"Platega {resp.status_code}: {str(data)[:300]}")

        return {
            "transaction_id": str(data["transactionId"]),
            "checkout_url": str(data["redirect"]),
        }

    async def fetch_transaction(self, transaction_id: str) -> dict[str, Any]:
        """Re-fetch authoritative transaction status and amount directly from Platega API."""
        if not self.is_configured() or not transaction_id:
            return {}

        url = f"{self.settings.platega_api_base}/transaction/{transaction_id}"
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.get(url, headers=self._headers())
        except httpx.HTTPError:
            return {}

        if resp.status_code != 200:
            return {}

        try:
            data = resp.json()
        except Exception:
            return {}

        if not isinstance(data, dict):
            return {}

        details = data.get("paymentDetails") if isinstance(data.get("paymentDetails"), dict) else {}
        return {
            "status": str(data.get("status") or "").upper(),
            "amount": details.get("amount"),
            "currency": str(details.get("currency") or "").upper(),
            "payload": str(data.get("payload") or ""),
        }

    @staticmethod
    def is_confirmed_for_order(
        tx_data: Mapping[str, Any],
        *,
        expected_order_id: str,
        expected_amount_rub: int,
    ) -> bool:
        """Validate re-fetched Platega transaction matches order, amount, currency, and CONFIRMED status."""
        if not tx_data:
            return False
        if str(tx_data.get("status") or "").upper() != "CONFIRMED":
            return False
        try:
            paid_amount = float(tx_data.get("amount") or 0)
        except (TypeError, ValueError):
            return False
        if paid_amount < float(expected_amount_rub):
            return False
        currency = str(tx_data.get("currency") or "RUB").upper()
        if currency != "RUB":
            return False
        payload = str(tx_data.get("payload") or "")
        if payload != expected_order_id:
            return False
        return True


class PaymentService:
    """High-level payment orchestrator supporting 'demo' and 'platega' modes."""

    def __init__(self, settings: Settings, platega_client: PlategaClient | None = None) -> None:
        self.settings = settings
        self.platega = platega_client or PlategaClient(settings)

    @property
    def is_demo(self) -> bool:
        return self.settings.payment_mode == "demo"

    @property
    def is_platega(self) -> bool:
        return self.settings.payment_mode == "platega"

    @property
    def provider_name(self) -> str:
        return "platega" if self.is_platega else "platega_demo"

    async def create_checkout(
        self,
        *,
        order_id: str,
        amount_rub: int,
        channel_name: str,
        customer_email: str = "",
        method: str | None = None,
    ) -> dict[str, Any]:
        if self.is_demo:
            return {
                "payment_provider": "platega_demo",
                "provider_tx_id": None,
                "checkout_url": None,
            }

        desc = f"Профиль OBS для канала {channel_name}"[:120]
        tx = await self.platega.create_transaction(
            order_id=order_id,
            amount_rub=amount_rub,
            description=desc,
            customer_email=customer_email,
            method=method,
        )
        return {
            "payment_provider": "platega",
            "provider_tx_id": tx["transaction_id"],
            "checkout_url": tx["checkout_url"],
        }
