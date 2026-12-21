#!/usr/bin/env python3
"""Sync static frontend files from web/ into docs/ for GitHub Pages."""

from __future__ import annotations

import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB_DIR = ROOT / "web"
DOCS_DIR = ROOT / "docs"

REQUIRED_FILES = [
    "index.html",
    "styles.css",
    "app.js",
    "client-engine.js",
    "img/hero-studio.webp",
    "img/hero-studio.jpg",
    "img/preview-cam.webp",
    "img/preview-cam.jpg",
    "img/preview-game.webp",
    "img/preview-game.jpg",
    "img/preview-movie.webp",
    "img/preview-movie.jpg",
]


def sync_docs() -> list[str]:
    if not WEB_DIR.is_dir():
        raise FileNotFoundError(f"Source directory not found: {WEB_DIR}")

    missing = [name for name in REQUIRED_FILES if not (WEB_DIR / name).is_file()]
    if missing:
        raise FileNotFoundError(f"Missing required files in web/: {', '.join(missing)}")

    DOCS_DIR.mkdir(parents=True, exist_ok=True)

    copied: list[str] = []
    expected_rel_paths: set[Path] = {Path(".nojekyll")}

    for src in sorted(WEB_DIR.rglob("*")):
        if src.name.startswith(".") or "__pycache__" in src.parts:
            continue
        rel = src.relative_to(WEB_DIR)
        dst = DOCS_DIR / rel
        if src.is_dir():
            dst.mkdir(parents=True, exist_ok=True)
            continue
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(src, dst)
        expected_rel_paths.add(rel)
        copied.append(str(rel))

    # Remove stale files in docs/ that no longer exist in web/
    for existing in sorted(DOCS_DIR.rglob("*"), reverse=True):
        rel = existing.relative_to(DOCS_DIR)
        if existing.is_file() and rel not in expected_rel_paths:
            existing.unlink()
        elif existing.is_dir() and not any(existing.iterdir()):
            existing.rmdir()

    nojekyll = DOCS_DIR / ".nojekyll"
    nojekyll.write_text("", encoding="utf-8")
    copied.append(".nojekyll")
    return copied


def main() -> int:
    try:
        copied = sync_docs()
    except Exception as exc:
        print(f"sync_docs error: {exc}", file=sys.stderr)
        return 1

    print(f"Synced {len(copied)} files from web/ to docs/:")
    for item in copied:
        print(f"  - docs/{item}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
