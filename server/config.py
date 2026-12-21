"""Configuration loader for Stream Start backend."""
from __future__ import annotations

import logging
import os
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_ENV_FILE = PROJECT_ROOT / ".env"
DEFAULT_DATA_DIR = PROJECT_ROOT / "data"
DEFAULT_WEB_DIR = PROJECT_ROOT / "web"

_SECRET_PATTERN = re.compile(
    r"((?:secret|token|x-secret|authorization)\s*[:=]\s*)([^\s,\"'&]+)",
    re.IGNORECASE,
)


class RedactSecretsFilter(logging.Filter):
    """Prevent accidental credential leakage into server logs."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = _SECRET_PATTERN.sub(r"\1***", record.msg)
        if record.args:
            if isinstance(record.args, tuple):
                record.args = tuple(
                    _SECRET_PATTERN.sub(r"\1***", a) if isinstance(a, str) else a
                    for a in record.args
                )
            elif isinstance(record.args, dict):
                record.args = {
                    k: (_SECRET_PATTERN.sub(r"\1***", v) if isinstance(v, str) else v)
                    for k, v in record.args.items()
                }
        return True


def _parse_env_file(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    if not path.is_file():
        return values
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip()
        if len(val) >= 2 and val[0] == val[-1] and val[0] in ("'", '"'):
            val = val[1:-1]
        elif " #" in val:
            val = val.split(" #", 1)[0].strip()
        if key:
            values[key] = val
    return values


@dataclass(frozen=True)
class Settings:
    host: str = "127.0.0.1"
    port: int = 8980
    price_rub: int = 1490
    echo_ref_url: str = "https://echoplay.ru/?ref=SHUMNIIV"
    payment_mode: str = "demo"
    platega_merchant_id: str = ""
    platega_secret: str = ""
    platega_api_base: str = "https://app.platega.io"
    platega_return_url: str = ""
    platega_default_method: str = "sbp"
    data_dir: Path = DEFAULT_DATA_DIR
    web_dir: Path = DEFAULT_WEB_DIR

    @property
    def db_path(self) -> Path:
        return self.data_dir / "orders.db"

    def engine_env_cfg(self) -> dict[str, Any]:
        return {
            "echo_ref_url": self.echo_ref_url,
            "price_rub": self.price_rub,
        }


def load_settings(
    env_path: Path | None = None,
    overrides: dict[str, Any] | None = None,
) -> Settings:
    """Load settings from optional .env file, process environment, and explicit overrides."""
    file_vals = _parse_env_file(env_path if env_path is not None else DEFAULT_ENV_FILE)

    def _get(name: str, default: str) -> str:
        if overrides and name in overrides and overrides[name] is not None:
            return str(overrides[name])
        if overrides and name.lower() in overrides and overrides[name.lower()] is not None:
            return str(overrides[name.lower()])
        env_val = os.environ.get(name)
        if env_val is not None:
            return env_val
        if name in file_vals:
            return file_vals[name]
        return default

    host = _get("HOST", "127.0.0.1").strip() or "127.0.0.1"
    port = int(_get("PORT", "8980").strip() or "8980")
    price_rub = int(_get("PRICE_RUB", "1490").strip() or "1490")
    echo_ref_url = _get("ECHO_REF_URL", "https://echoplay.ru/?ref=SHUMNIIV").strip()
    payment_mode = _get("PAYMENT_MODE", "demo").strip().lower()
    if payment_mode not in ("demo", "platega"):
        payment_mode = "demo"

    platega_merchant_id = _get("PLATEGA_MERCHANT_ID", "").strip()
    platega_secret = _get("PLATEGA_SECRET", "").strip()
    platega_api_base = _get("PLATEGA_API_BASE", "https://app.platega.io").strip().rstrip("/")
    platega_return_url = _get("PLATEGA_RETURN_URL", f"http://{host}:{port}/").strip()
    platega_default_method = _get("PLATEGA_DEFAULT_METHOD", "sbp").strip().lower() or "sbp"

    data_dir_raw = _get("DATA_DIR", str(DEFAULT_DATA_DIR)).strip()
    web_dir_raw = _get("WEB_DIR", str(DEFAULT_WEB_DIR)).strip()

    return Settings(
        host=host,
        port=port,
        price_rub=price_rub,
        echo_ref_url=echo_ref_url,
        payment_mode=payment_mode,
        platega_merchant_id=platega_merchant_id,
        platega_secret=platega_secret,
        platega_api_base=platega_api_base,
        platega_return_url=platega_return_url,
        platega_default_method=platega_default_method,
        data_dir=Path(data_dir_raw),
        web_dir=Path(web_dir_raw),
    )
