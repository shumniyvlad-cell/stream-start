#!/usr/bin/env python3
"""Entrypoint for Stream Start (OBS Setup Service) backend server."""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

import uvicorn  # noqa: E402

from server.config import load_settings  # noqa: E402


def main() -> None:
    cfg = load_settings()
    parser = argparse.ArgumentParser(description="Run Stream Start backend server")
    parser.add_argument("--host", default=cfg.host, help=f"Bind host (default: {cfg.host})")
    parser.add_argument("--port", type=int, default=cfg.port, help=f"Bind port (default: {cfg.port})")
    parser.add_argument("--reload", action="store_true", help="Enable uvicorn auto-reload")
    args = parser.parse_args()

    uvicorn.run(
        "server.app:app",
        host=args.host,
        port=args.port,
        reload=args.reload,
        log_level="info",
    )


if __name__ == "__main__":
    main()
