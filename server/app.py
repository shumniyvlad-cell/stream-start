"""FastAPI application for Stream Start (OBS Setup Service Stage 1 MVP)."""
from __future__ import annotations

import io
import json
import logging
import re
import uuid
import zipfile
from pathlib import Path
from typing import Any
from urllib.parse import quote

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, HTMLResponse, JSONResponse, StreamingResponse
from pydantic import BaseModel, Field

from server.config import RedactSecretsFilter, Settings, load_settings
from server.db import OrderStore
from server.payments import PaymentError, PaymentService, PlategaClient

log = logging.getLogger("stream_start.server")
for _logger_name in ("stream_start.server", "uvicorn", "uvicorn.access", "uvicorn.error"):
    logging.getLogger(_logger_name).addFilter(RedactSecretsFilter())

_CYR_TO_LAT = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "e",
    "ж": "zh", "з": "z", "и": "i", "й": "y", "к": "k", "л": "l", "м": "m",
    "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u",
    "ф": "f", "х": "h", "ц": "ts", "ч": "ch", "ш": "sh", "щ": "sch",
    "ъ": "", "ы": "y", "ь": "", "э": "e", "ю": "yu", "я": "ya",
}


def sanitize_channel_ascii(channel_name: str) -> str:
    raw = (channel_name or "MyStream").strip()
    out: list[str] = []
    for ch in raw:
        low = ch.lower()
        if low in _CYR_TO_LAT:
            mapped = _CYR_TO_LAT[low]
            out.append(mapped.capitalize() if ch.isupper() and mapped else mapped)
        elif ch.isascii() and (ch.isalnum() or ch in ("_", "-")):
            out.append(ch)
        elif ch.isspace():
            out.append("_")
    cleaned = re.sub(r"_+", "_", "".join(out)).strip("_-")
    return (cleaned or "MyStream")[:48]


def sanitize_channel_utf8(channel_name: str) -> str:
    raw = (channel_name or "MyStream").strip()
    cleaned = re.sub(r"[^\w\- ]+", "", raw, flags=re.UNICODE)
    cleaned = re.sub(r"\s+", "_", cleaned).strip("_-")
    return (cleaned or "MyStream")[:48]


def make_bundle_filename(channel_name: str) -> str:
    try:
        from engine.catalog import safe_slug  # type: ignore[import-not-found]

        slug = safe_slug(channel_name, fallback="MyStream")
    except Exception:
        slug = sanitize_channel_ascii(channel_name)
    return f"OBS_Setup_{slug}.zip"


def make_content_disposition(channel_name: str) -> str:
    ascii_name = make_bundle_filename(channel_name)
    utf8_name = f"OBS_Setup_{sanitize_channel_utf8(channel_name)}.zip"
    return f'attachment; filename="{ascii_name}"; filename*=UTF-8\'\'{quote(utf8_name)}'


class AnalyzeRequest(BaseModel):
    hardware: dict[str, Any] = Field(default_factory=dict)
    platform: str | None = None


class PreviewPlanRequest(BaseModel):
    hardware: dict[str, Any] = Field(default_factory=dict)
    stream_plan: dict[str, Any] = Field(default_factory=dict)


class CreateOrderRequest(BaseModel):
    hardware: dict[str, Any] = Field(default_factory=dict)
    stream_plan: dict[str, Any] = Field(default_factory=dict)
    customer_email: str | None = ""
    payment_method: str | None = "sbp"


def _import_engine():
    """Lazy import of engine modules so server boots cleanly and surfaces clear errors if missing."""
    from engine import analyzer, bundler, catalog  # type: ignore[import-not-found]

    return catalog, analyzer, bundler


def _extract_guide_html(
    hardware: dict[str, Any],
    stream_plan: dict[str, Any],
    env_cfg: dict[str, Any],
) -> str:
    """Return personalized ИНСТРУКЦИЯ.html via engine (direct helper if exposed, else from bundle ZIP)."""
    _, _, bundler = _import_engine()

    # Prefer direct helper if engine exposes it, otherwise read from built bundle ZIP for 100% parity
    render_direct = getattr(bundler, "render_guide_html", None)
    if callable(render_direct):
        return str(render_direct(hardware, stream_plan, env_cfg))

    zip_bytes, _manifest = bundler.build_bundle(hardware, stream_plan, env_cfg)
    with zipfile.ZipFile(io.BytesIO(zip_bytes), "r") as zf:
        for name in zf.namelist():
            if name.endswith("ИНСТРУКЦИЯ.html") or name.lower().endswith("guide.html"):
                return zf.read(name).decode("utf-8")
    raise HTTPException(status_code=500, detail="Generated archive does not contain ИНСТРУКЦИЯ.html")


def create_app(
    settings: Settings | None = None,
    platega_client: PlategaClient | None = None,
) -> FastAPI:
    cfg = settings or load_settings()
    store = OrderStore(cfg.db_path)
    payments = PaymentService(cfg, platega_client=platega_client)

    app = FastAPI(
        title="Stream Start — OBS Setup Service",
        version="0.1.0",
    )
    app.state.settings = cfg
    app.state.store = store
    app.state.payments = payments

    @app.get("/api/health")
    def api_health() -> dict[str, Any]:
        return {
            "ok": True,
            "payment_mode": cfg.payment_mode,
            "price_rub": cfg.price_rub,
        }

    @app.get("/api/catalog")
    def api_catalog() -> dict[str, Any]:
        catalog_mod, _, _ = _import_engine()
        env_cfg = cfg.engine_env_cfg()
        data = dict(catalog_mod.get_catalog(env_cfg))
        data["price_rub"] = cfg.price_rub
        data["payment_mode"] = cfg.payment_mode
        data["echo_ref_url"] = cfg.echo_ref_url
        return data

    @app.post("/api/analyze")
    def api_analyze(body: AnalyzeRequest) -> dict[str, Any]:
        _, analyzer_mod, _ = _import_engine()
        try:
            if body.platform:
                result = analyzer_mod.analyze_hardware(body.hardware, platform=body.platform)
            else:
                result = analyzer_mod.analyze_hardware(body.hardware)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        return dict(result)

    @app.post("/api/preview-plan")
    def api_preview_plan(body: PreviewPlanRequest) -> dict[str, Any]:
        _, _, bundler_mod = _import_engine()
        env_cfg = cfg.engine_env_cfg()
        try:
            preview = dict(bundler_mod.preview_plan(body.hardware, body.stream_plan, env_cfg))
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc
        preview.setdefault("price_rub", cfg.price_rub)
        preview.setdefault("echo_ref_url", cfg.echo_ref_url)
        preview.setdefault("payment_mode", cfg.payment_mode)
        return preview

    @app.post("/api/orders")
    async def api_create_order(body: CreateOrderRequest) -> dict[str, Any]:
        _, _, bundler_mod = _import_engine()
        env_cfg = cfg.engine_env_cfg()
        try:
            bundler_mod.preview_plan(body.hardware, body.stream_plan, env_cfg)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from exc

        channel_name = str(body.stream_plan.get("channel_name") or "MyStream").strip() or "MyStream"
        customer_email = (body.customer_email or "").strip()
        order_id = uuid.uuid4().hex[:16]

        try:
            checkout = await payments.create_checkout(
                order_id=order_id,
                amount_rub=cfg.price_rub,
                channel_name=channel_name,
                customer_email=customer_email,
                method=body.payment_method,
            )
        except PaymentError as exc:
            log.warning("Checkout creation failed for order %s: %s", order_id, exc)
            raise HTTPException(status_code=502, detail="Payment provider unavailable") from exc

        order = store.create_order(
            order_id=order_id,
            amount_rub=cfg.price_rub,
            payment_provider=checkout["payment_provider"],
            channel_name=channel_name,
            hardware=body.hardware,
            stream_plan=body.stream_plan,
            customer_email=customer_email,
            status="pending_payment",
            provider_tx_id=checkout["provider_tx_id"],
        )

        return {
            "order_id": order["id"],
            "status": order["status"],
            "amount_rub": order["amount_rub"],
            "payment_mode": cfg.payment_mode,
            "payment_provider": order["payment_provider"],
            "checkout_url": checkout["checkout_url"],
        }

    @app.post("/api/orders/{order_id}/pay-demo")
    def api_pay_demo(order_id: str) -> dict[str, Any]:
        if not payments.is_demo:
            raise HTTPException(
                status_code=403,
                detail="Demo payment is disabled when PAYMENT_MODE is not 'demo'",
            )

        existing = store.get_order(order_id)
        if existing is None:
            raise HTTPException(status_code=404, detail="Order not found")

        order, _newly_paid = store.mark_paid(order_id, provider_tx_id=f"demo_{order_id}")
        assert order is not None
        filename = make_bundle_filename(order["channel_name"])

        return {
            "order_id": order["id"],
            "status": order["status"],
            "amount_rub": order["amount_rub"],
            "download_url": f"/api/orders/{order['id']}/download",
            "guide_url": f"/api/orders/{order['id']}/guide",
            "filename": filename,
        }

    @app.post("/api/platega/webhook")
    async def api_platega_webhook(request: Request) -> JSONResponse:
        raw = await request.body()
        try:
            data = json.loads(raw) if raw.strip() else {}
        except Exception:
            data = {}

        # Empty callback URL probe from Platega cabinet -> always acknowledge 200 OK
        if not isinstance(data, dict) or not data.get("id"):
            log.info("Platega webhook probe received")
            return JSONResponse({"ok": True})

        if not payments.is_platega:
            log.info("Ignoring Platega webhook while PAYMENT_MODE=%s", cfg.payment_mode)
            return JSONResponse({"ok": True})

        if not payments.platega.verify_webhook_headers(request.headers):
            log.warning("Rejected Platega webhook with invalid X-MerchantId/X-Secret headers")
            raise HTTPException(status_code=403, detail="Forbidden")

        tx_id = str(data.get("id") or "").strip()
        status = str(data.get("status") or "").upper()
        payload_order_id = str(data.get("payload") or "").strip()

        order = store.get_order_by_tx_id(tx_id)
        if order is None and payload_order_id:
            order = store.get_order(payload_order_id)

        if order is None:
            log.warning("Platega webhook for unknown order: tx=%s payload=%s", tx_id, payload_order_id)
            return JSONResponse({"ok": True})

        if order["status"] == "paid":
            return JSONResponse({"ok": True})

        if status == "CONFIRMED":
            # Never trust webhook body alone: re-fetch authoritative state from Platega API
            real_tx = await payments.platega.fetch_transaction(tx_id)
            if payments.platega.is_confirmed_for_order(
                real_tx,
                expected_order_id=order["id"],
                expected_amount_rub=order["amount_rub"],
            ):
                store.mark_paid(order["id"], provider_tx_id=tx_id)
                log.info("Order %s confirmed via Platega tx %s", order["id"], tx_id)
            else:
                log.warning(
                    "Platega verification mismatch for order %s tx=%s real=%s",
                    order["id"],
                    tx_id,
                    real_tx,
                )

        return JSONResponse({"ok": True})

    @app.get("/api/orders/{order_id}")
    def api_get_order(order_id: str) -> dict[str, Any]:
        order = store.get_order(order_id)
        if order is None:
            raise HTTPException(status_code=404, detail="Order not found")

        _, _, bundler_mod = _import_engine()
        env_cfg = cfg.engine_env_cfg()
        preview = dict(bundler_mod.preview_plan(order["hardware"], order["stream_plan"], env_cfg))

        result: dict[str, Any] = {
            "order_id": order["id"],
            "status": order["status"],
            "amount_rub": order["amount_rub"],
            "payment_mode": cfg.payment_mode,
            "payment_provider": order["payment_provider"],
            "channel_name": order["channel_name"],
            "created_at": order["created_at"],
            "paid_at": order["paid_at"],
            "preview": preview,
        }
        if order["status"] == "paid":
            result["download_url"] = f"/api/orders/{order['id']}/download"
            result["guide_url"] = f"/api/orders/{order['id']}/guide"
            result["filename"] = make_bundle_filename(order["channel_name"])
        return result

    @app.get("/api/orders/{order_id}/download")
    def api_download_order(order_id: str) -> StreamingResponse:
        order = store.get_order(order_id)
        if order is None:
            raise HTTPException(status_code=404, detail="Order not found")
        if order["status"] != "paid":
            raise HTTPException(status_code=403, detail="Order is not paid")

        _, _, bundler_mod = _import_engine()
        env_cfg = cfg.engine_env_cfg()
        zip_bytes, _manifest = bundler_mod.build_bundle(
            order["hardware"],
            order["stream_plan"],
            env_cfg,
        )

        headers = {
            "Content-Disposition": make_content_disposition(order["channel_name"]),
            "Content-Length": str(len(zip_bytes)),
            "Cache-Control": "no-store",
        }
        return StreamingResponse(
            io.BytesIO(zip_bytes),
            media_type="application/zip",
            headers=headers,
        )

    @app.get("/api/orders/{order_id}/guide")
    def api_order_guide(order_id: str) -> HTMLResponse:
        order = store.get_order(order_id)
        if order is None:
            raise HTTPException(status_code=404, detail="Order not found")
        if order["status"] != "paid":
            raise HTTPException(status_code=403, detail="Order is not paid")

        html = _extract_guide_html(order["hardware"], order["stream_plan"], cfg.engine_env_cfg())
        return HTMLResponse(
            content=html,
            media_type="text/html; charset=utf-8",
            headers={"Cache-Control": "no-store"},
        )

    # Static web UI served at "/" without modifying web/ directory
    @app.get("/", include_in_schema=False)
    def serve_index():
        index_file = cfg.web_dir / "index.html"
        if index_file.is_file():
            return FileResponse(index_file, media_type="text/html; charset=utf-8")
        return JSONResponse(
            status_code=503,
            content={"detail": "Web UI not found yet (web/index.html missing)"},
        )

    @app.get("/{asset_path:path}", include_in_schema=False)
    def serve_static_asset(asset_path: str):
        if asset_path == "api" or asset_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")
        web_root = cfg.web_dir.resolve()
        candidate = (web_root / asset_path).resolve()
        if not candidate.is_relative_to(web_root) or not candidate.is_file():
            raise HTTPException(status_code=404, detail="Not found")
        return FileResponse(candidate)

    return app


app = create_app()
