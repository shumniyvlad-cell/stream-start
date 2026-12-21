"""Comprehensive API, payment, Platega webhook, and static serving tests for Stream Start."""
from __future__ import annotations

import io
import sys
import zipfile
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

import pytest
from fastapi.testclient import TestClient

from server.app import create_app, make_bundle_filename, make_content_disposition
from server.config import Settings, load_settings
from server.db import OrderStore
from server.payments import PlategaClient

MAC_HARDWARE: dict[str, Any] = {
    "os": "macos_apple_silicon",
    "preset_id": "mac_m1_8",
    "cpu_tier": "apple_m1",
    "gpu_type": "apple_silicon",
    "gpu_model": "Apple M1",
    "ram_gb": 8,
    "monitors_count": 1,
    "monitor_resolution": "2560x1600",
    "upload_mbps": 50,
    "camera_type": "builtin",
    "mic_type": "usb_condenser",
}

WIN_HARDWARE: dict[str, Any] = {
    "os": "windows",
    "preset_id": "win_rtx_mid",
    "cpu_tier": "strong",
    "gpu_type": "nvidia_rtx",
    "gpu_model": "RTX 4060",
    "ram_gb": 16,
    "monitors_count": 2,
    "monitor_resolution": "1920x1080",
    "upload_mbps": 100,
    "camera_type": "usb_1080p",
    "mic_type": "xlr_interface",
}

DEFAULT_PLAN: dict[str, Any] = {
    "channel_name": "SHUMNIIV",
    "formats": ["just_chatting", "movies_react"],
    "platform": "twitch",
    "has_platform_account": True,
    "want_donations": True,
    "has_donation_account": False,
    "donation_service": "echo",
    "donation_widget_url": "",
    "want_chat_overlay": True,
    "chat_position": "bottom_left",
    "chat_widget_url": "",
    "camera_shape": "rounded",
    "camera_corner": "bottom_right",
    "separate_music_audio": True,
    "include_starting_screen": True,
    "include_brb_screen": True,
    "include_ending_screen": True,
}


class FakePlategaClient(PlategaClient):
    """In-memory PlategaClient double that tests real header & verification logic without HTTP calls."""

    def __init__(self, settings: Settings) -> None:
        super().__init__(settings)
        self.created: list[dict[str, Any]] = []
        self.remote_txs: dict[str, dict[str, Any]] = {}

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
        tx_id = f"plg_{order_id}"
        self.created.append(
            {
                "order_id": order_id,
                "amount_rub": amount_rub,
                "description": description,
                "customer_email": customer_email,
                "method": method,
            }
        )
        self.remote_txs[tx_id] = {
            "status": "PENDING",
            "amount": amount_rub,
            "currency": "RUB",
            "payload": order_id,
        }
        return {
            "transaction_id": tx_id,
            "checkout_url": f"https://pay.platega.test/checkout/{tx_id}",
        }

    async def fetch_transaction(self, transaction_id: str) -> dict[str, Any]:
        return dict(self.remote_txs.get(transaction_id, {}))


@pytest.fixture()
def demo_client(tmp_path: Path) -> TestClient:
    web_dir = tmp_path / "web"
    web_dir.mkdir()
    (web_dir / "index.html").write_text("<!doctype html><html><body>OBS Start UI</body></html>", encoding="utf-8")
    (web_dir / "app.js").write_text("console.log('ok');", encoding="utf-8")

    cfg = Settings(
        host="127.0.0.1",
        port=8980,
        price_rub=1490,
        echo_ref_url="https://echoplay.ru/?ref=SHUMNIIV",
        payment_mode="demo",
        data_dir=tmp_path / "data",
        web_dir=web_dir,
    )
    app = create_app(settings=cfg)
    return TestClient(app)


@pytest.fixture()
def platega_env(tmp_path: Path) -> tuple[TestClient, FakePlategaClient, Settings]:
    cfg = Settings(
        host="127.0.0.1",
        port=8980,
        price_rub=1490,
        echo_ref_url="https://echoplay.ru/?ref=SHUMNIIV",
        payment_mode="platega",
        platega_merchant_id="merchant-test-1",
        platega_secret="secret-test-xyz",
        platega_api_base="https://app.platega.io",
        data_dir=tmp_path / "data",
        web_dir=tmp_path / "web",
    )
    fake_platega = FakePlategaClient(cfg)
    app = create_app(settings=cfg, platega_client=fake_platega)
    return TestClient(app), fake_platega, cfg


def test_health_and_catalog(demo_client: TestClient) -> None:
    r = demo_client.get("/api/health")
    assert r.status_code == 200
    assert r.json() == {"ok": True, "payment_mode": "demo", "price_rub": 1490}

    cat = demo_client.get("/api/catalog")
    assert cat.status_code == 200
    body = cat.json()
    assert body["price_rub"] == 1490
    assert body["payment_mode"] == "demo"
    assert body["echo_ref_url"] == "https://echoplay.ru/?ref=SHUMNIIV"
    assert "presets" in body
    assert "platforms" in body
    assert "formats" in body


def test_analyze_and_preview(demo_client: TestClient) -> None:
    r_mac = demo_client.post("/api/analyze", json={"hardware": MAC_HARDWARE})
    assert r_mac.status_code == 200
    mac_data = r_mac.json()
    assert mac_data["tier"] in ("entry", "mid", "strong", "pro")
    assert "encoder_recommendation" in mac_data
    assert "formats_assessment" in mac_data

    r_win = demo_client.post("/api/analyze", json={"hardware": WIN_HARDWARE})
    assert r_win.status_code == 200
    assert "nvenc" in r_win.json()["encoder_recommendation"]["obs_encoder_id"].lower()

    r_prev = demo_client.post(
        "/api/preview-plan",
        json={"hardware": MAC_HARDWARE, "stream_plan": DEFAULT_PLAN},
    )
    assert r_prev.status_code == 200
    prev = r_prev.json()
    assert prev["price_rub"] == 1490
    assert prev["echo_ref_url"] == "https://echoplay.ru/?ref=SHUMNIIV"
    assert len(prev["scenes"]) >= 2


def test_demo_order_lifecycle_and_downloads(demo_client: TestClient) -> None:
    # 1. Create order
    r_create = demo_client.post(
        "/api/orders",
        json={
            "hardware": MAC_HARDWARE,
            "stream_plan": DEFAULT_PLAN,
            "customer_email": "streamer@example.com",
        },
    )
    assert r_create.status_code == 200
    created = r_create.json()
    order_id = created["order_id"]
    assert created["status"] == "pending_payment"
    assert created["amount_rub"] == 1490
    assert created["payment_mode"] == "demo"
    assert created["payment_provider"] == "platega_demo"
    assert created["checkout_url"] is None

    # 2. Unpaid order blocks download and guide with 403
    assert demo_client.get(f"/api/orders/{order_id}/download").status_code == 403
    assert demo_client.get(f"/api/orders/{order_id}/guide").status_code == 403

    r_get_unpaid = demo_client.get(f"/api/orders/{order_id}")
    assert r_get_unpaid.status_code == 200
    unpaid_data = r_get_unpaid.json()
    assert unpaid_data["status"] == "pending_payment"
    assert unpaid_data["channel_name"] == "SHUMNIIV"
    assert "download_url" not in unpaid_data
    assert "guide_url" not in unpaid_data
    assert "preview" in unpaid_data

    # 3. Demo payment marks order paid (and is idempotent)
    r_pay1 = demo_client.post(f"/api/orders/{order_id}/pay-demo")
    assert r_pay1.status_code == 200
    paid1 = r_pay1.json()
    assert paid1 == {
        "order_id": order_id,
        "status": "paid",
        "amount_rub": 1490,
        "download_url": f"/api/orders/{order_id}/download",
        "guide_url": f"/api/orders/{order_id}/guide",
        "filename": "OBS_Setup_SHUMNIIV.zip",
    }

    paid_at_1 = demo_client.get(f"/api/orders/{order_id}").json()["paid_at"]
    assert paid_at_1 is not None

    r_pay2 = demo_client.post(f"/api/orders/{order_id}/pay-demo")
    assert r_pay2.status_code == 200
    paid_at_2 = demo_client.get(f"/api/orders/{order_id}").json()["paid_at"]
    assert paid_at_2 == paid_at_1

    # 4. GET /api/orders/{id} now exposes download_url & guide_url
    r_get_paid = demo_client.get(f"/api/orders/{order_id}")
    assert r_get_paid.status_code == 200
    paid_info = r_get_paid.json()
    assert paid_info["status"] == "paid"
    assert paid_info["download_url"] == f"/api/orders/{order_id}/download"
    assert paid_info["guide_url"] == f"/api/orders/{order_id}/guide"

    # 5. Download ZIP archive
    r_zip = demo_client.get(f"/api/orders/{order_id}/download")
    assert r_zip.status_code == 200
    assert r_zip.headers["content-type"].startswith("application/zip")
    disp = r_zip.headers["content-disposition"]
    assert 'filename="OBS_Setup_SHUMNIIV.zip"' in disp
    assert "filename*=UTF-8''" in disp

    with zipfile.ZipFile(io.BytesIO(r_zip.content), "r") as zf:
        names = zf.namelist()
        assert any(n.startswith("profile/") and n.endswith("basic.ini") for n in names)
        assert any(n.startswith("scenes/") and n.endswith(".json") for n in names)
        assert any(n.startswith("assets/") and n.endswith(".png") for n in names)
        assert any(n.endswith("ИНСТРУКЦИЯ.html") for n in names)
        assert any(n.endswith("ИНСТРУКЦИЯ.txt") for n in names)

    # 6. Open personalized guide directly in browser (must match ZIP guide byte-for-byte)
    r_guide = demo_client.get(f"/api/orders/{order_id}/guide")
    assert r_guide.status_code == 200
    assert "text/html" in r_guide.headers["content-type"]
    assert "SHUMNIIV" in r_guide.text
    assert "https://echoplay.ru/?ref=SHUMNIIV" in r_guide.text
    with zipfile.ZipFile(io.BytesIO(r_zip.content), "r") as zf:
        zip_guide = zf.read("ИНСТРУКЦИЯ.html").decode("utf-8")
    assert r_guide.text == zip_guide


def test_cyrillic_channel_content_disposition(demo_client: TestClient) -> None:
    plan = dict(DEFAULT_PLAN, channel_name="Шумный Стрим")
    preview = demo_client.post("/api/preview-plan", json={"hardware": WIN_HARDWARE, "stream_plan": plan}).json()
    r_create = demo_client.post("/api/orders", json={"hardware": WIN_HARDWARE, "stream_plan": plan})
    order_id = r_create.json()["order_id"]

    r_pay = demo_client.post(f"/api/orders/{order_id}/pay-demo")
    assert r_pay.status_code == 200
    fname = r_pay.json()["filename"]
    assert fname.isascii()
    assert fname == preview["zip_filename"]
    assert fname.startswith("OBS_Setup_") and fname.endswith(".zip")

    r_zip = demo_client.get(f"/api/orders/{order_id}/download")
    assert r_zip.status_code == 200
    disp = r_zip.headers["content-disposition"]
    assert f'filename="{fname}"' in disp
    assert "filename*=UTF-8''OBS_Setup_" in disp


def test_not_found_orders(demo_client: TestClient) -> None:
    assert demo_client.get("/api/orders/missing123").status_code == 404
    assert demo_client.post("/api/orders/missing123/pay-demo").status_code == 404
    assert demo_client.get("/api/orders/missing123/download").status_code == 404
    assert demo_client.get("/api/orders/missing123/guide").status_code == 404


def test_platega_live_mode_checkout_and_webhook_security(
    platega_env: tuple[TestClient, FakePlategaClient, Settings],
) -> None:
    client, fake_platega, cfg = platega_env
    valid_headers = {
        "X-MerchantId": cfg.platega_merchant_id,
        "X-Secret": cfg.platega_secret,
    }

    # Health shows platega mode
    assert client.get("/api/health").json()["payment_mode"] == "platega"

    # Create order calls Platega and returns checkout_url
    r_create = client.post(
        "/api/orders",
        json={"hardware": WIN_HARDWARE, "stream_plan": DEFAULT_PLAN, "customer_email": "v@example.com"},
    )
    assert r_create.status_code == 200
    order = r_create.json()
    order_id = order["order_id"]
    tx_id = f"plg_{order_id}"
    assert order["payment_mode"] == "platega"
    assert order["payment_provider"] == "platega"
    assert order["checkout_url"] == f"https://pay.platega.test/checkout/{tx_id}"

    # Demo payment MUST be blocked with 403 in live mode
    assert client.post(f"/api/orders/{order_id}/pay-demo").status_code == 403

    # Empty webhook probe from Platega cabinet returns 200 OK
    assert client.post("/api/platega/webhook", content=b"").status_code == 200
    assert client.post("/api/platega/webhook", json={}).status_code == 200

    # Missing or wrong headers -> 403
    assert (
        client.post(
            "/api/platega/webhook",
            json={"id": tx_id, "status": "CONFIRMED", "payload": order_id},
        ).status_code
        == 403
    )
    assert (
        client.post(
            "/api/platega/webhook",
            headers={"X-MerchantId": cfg.platega_merchant_id, "X-Secret": "wrong"},
            json={"id": tx_id, "status": "CONFIRMED", "payload": order_id},
        ).status_code
        == 403
    )
    assert client.get(f"/api/orders/{order_id}").json()["status"] == "pending_payment"

    # Valid headers, but Platega API still says PENDING -> MUST NOT mark paid
    r_pending = client.post(
        "/api/platega/webhook",
        headers=valid_headers,
        json={"id": tx_id, "status": "CONFIRMED", "payload": order_id},
    )
    assert r_pending.status_code == 200
    assert client.get(f"/api/orders/{order_id}").json()["status"] == "pending_payment"

    # Underpaid transaction on Platega API -> MUST NOT mark paid
    fake_platega.remote_txs[tx_id] = {
        "status": "CONFIRMED",
        "amount": 100,
        "currency": "RUB",
        "payload": order_id,
    }
    assert (
        client.post(
            "/api/platega/webhook",
            headers=valid_headers,
            json={"id": tx_id, "status": "CONFIRMED", "payload": order_id},
        ).status_code
        == 200
    )
    assert client.get(f"/api/orders/{order_id}").json()["status"] == "pending_payment"

    # Mismatched payload on Platega API -> MUST NOT mark paid
    fake_platega.remote_txs[tx_id] = {
        "status": "CONFIRMED",
        "amount": 1490,
        "currency": "RUB",
        "payload": "some-other-order",
    }
    assert (
        client.post(
            "/api/platega/webhook",
            headers=valid_headers,
            json={"id": tx_id, "status": "CONFIRMED", "payload": order_id},
        ).status_code
        == 200
    )
    assert client.get(f"/api/orders/{order_id}").json()["status"] == "pending_payment"

    # Authoritative Platega API confirms full payment -> marks paid!
    fake_platega.remote_txs[tx_id] = {
        "status": "CONFIRMED",
        "amount": 1490,
        "currency": "RUB",
        "payload": order_id,
    }
    r_ok = client.post(
        "/api/platega/webhook",
        headers=valid_headers,
        json={"id": tx_id, "status": "CONFIRMED", "payload": order_id},
    )
    assert r_ok.status_code == 200
    assert r_ok.json() == {"ok": True}

    order_after = client.get(f"/api/orders/{order_id}").json()
    assert order_after["status"] == "paid"
    assert order_after["paid_at"] is not None

    # Duplicate callback is idempotent
    r_dup = client.post(
        "/api/platega/webhook",
        headers=valid_headers,
        json={"id": tx_id, "status": "CONFIRMED", "payload": order_id},
    )
    assert r_dup.status_code == 200
    assert client.get(f"/api/orders/{order_id}").json()["paid_at"] == order_after["paid_at"]

    # Download & guide now succeed
    assert client.get(f"/api/orders/{order_id}/download").status_code == 200
    assert client.get(f"/api/orders/{order_id}/guide").status_code == 200


def test_static_serving_and_path_traversal_protection(demo_client: TestClient) -> None:
    r_idx = demo_client.get("/")
    assert r_idx.status_code == 200
    assert "OBS Start UI" in r_idx.text

    r_js = demo_client.get("/app.js")
    assert r_js.status_code == 200
    assert "console.log" in r_js.text

    assert demo_client.get("/api/does-not-exist").status_code == 404
    assert demo_client.get("/../secret.txt").status_code == 404


def test_config_env_file_and_db_persistence(tmp_path: Path) -> None:
    env_file = tmp_path / ".env"
    env_file.write_text(
        'HOST=127.0.0.1\nPORT=8999\nPRICE_RUB=1990\nECHO_REF_URL="https://echoplay.ru/?ref=TEST"\nPAYMENT_MODE=demo\n',
        encoding="utf-8",
    )
    cfg = load_settings(env_path=env_file, overrides={"DATA_DIR": str(tmp_path / "dbdir")})
    assert cfg.port == 8999
    assert cfg.price_rub == 1990
    assert cfg.echo_ref_url == "https://echoplay.ru/?ref=TEST"

    store1 = OrderStore(cfg.db_path)
    store1.create_order(
        order_id="ord123",
        amount_rub=1490,
        payment_provider="platega_demo",
        channel_name="TestChan",
        hardware=MAC_HARDWARE,
        stream_plan=DEFAULT_PLAN,
    )
    store2 = OrderStore(cfg.db_path)
    loaded = store2.get_order("ord123")
    assert loaded is not None
    assert loaded["channel_name"] == "TestChan"
    assert loaded["hardware"]["os"] == "macos_apple_silicon"

    assert make_bundle_filename("SHUMNIIV") == "OBS_Setup_SHUMNIIV.zip"
    assert "UTF-8''" in make_content_disposition("Мой Канал")
