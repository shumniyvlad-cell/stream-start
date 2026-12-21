"""OBS Engine & Hardware Analyzer package for Stream Start."""

from .analyzer import analyze_hardware, compute_encoder_recommendation, get_mic_filter_chain
from .bundler import build_bundle, preview_plan, render_guide_html
from .catalog import (
    DEFAULT_ENV_CFG,
    get_catalog,
    normalize_env_cfg,
    normalize_hardware,
    normalize_stream_plan,
    safe_slug,
)

__all__ = [
    "DEFAULT_ENV_CFG",
    "analyze_hardware",
    "build_bundle",
    "compute_encoder_recommendation",
    "get_catalog",
    "get_mic_filter_chain",
    "normalize_env_cfg",
    "normalize_hardware",
    "normalize_stream_plan",
    "preview_plan",
    "render_guide_html",
    "safe_slug",
]
