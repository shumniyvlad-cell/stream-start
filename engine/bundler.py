"""Bundle planner, guide renderer, and ZIP archive builder for OBS Stream Start."""

from __future__ import annotations

import io
import zipfile
from typing import Any

from .analyzer import analyze_hardware, compute_encoder_recommendation, get_mic_filter_chain
from .assets_gen import generate_assets, list_expected_asset_paths
from .catalog import (
    OS_BY_ID,
    PLATFORMS_BY_ID,
    normalize_env_cfg,
    normalize_hardware,
    normalize_stream_plan,
    safe_slug,
)
from .guide_gen import generate_guide
from .obs_profile import generate_profile_files, make_profile_name
from .obs_scenes import generate_scene_collection, serialize_scene_collection

_ZIP_FIXED_DATE = (2026, 1, 1, 12, 0, 0)


def _plan_core(
    hardware: dict[str, Any],
    stream_plan: dict[str, Any],
    env_cfg: dict[str, Any] | None = None,
) -> dict[str, Any]:
    hw = normalize_hardware(hardware)
    plan = normalize_stream_plan(stream_plan)
    cfg = normalize_env_cfg(env_cfg)

    analysis = analyze_hardware(hw, platform=plan["platform"])
    encoder = compute_encoder_recommendation(
        hw,
        platform=plan["platform"],
        formats=plan["formats"],
    )
    # Keep analysis encoder_recommendation aligned with platform + selected formats
    analysis["encoder_recommendation"] = encoder

    profile_name = make_profile_name(plan["channel_name"], encoder)
    scene_filename, collection, scene_meta = generate_scene_collection(hw, plan)
    mic_filters = get_mic_filter_chain(hw["mic_type"])
    asset_paths = list_expected_asset_paths(hw, plan)

    safe_channel = safe_slug(plan["channel_name"], fallback="MyStream")
    profile_files_list = [
        f"profile/{profile_name}/basic.ini",
        f"profile/{profile_name}/service.json",
        f"profile/{profile_name}/streamEncoder.json",
    ]
    archive_files = (
        profile_files_list
        + [scene_filename]
        + asset_paths
        + ["ИНСТРУКЦИЯ.html", "ИНСТРУКЦИЯ.txt"]
    )

    return {
        "hw": hw,
        "plan": plan,
        "cfg": cfg,
        "analysis": analysis,
        "encoder": encoder,
        "profile_name": profile_name,
        "scene_filename": scene_filename,
        "collection": collection,
        "scene_meta": scene_meta,
        "mic_filters": mic_filters,
        "asset_paths": asset_paths,
        "safe_channel": safe_channel,
        "archive_files": archive_files,
        "zip_filename": f"OBS_Setup_{safe_channel}.zip",
    }


def preview_plan(
    hardware: dict[str, Any],
    stream_plan: dict[str, Any],
    env_cfg: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Build complete pre-payment preview summary for /api/preview-plan."""
    ctx = _plan_core(hardware, stream_plan, env_cfg)
    hw = ctx["hw"]
    plan = ctx["plan"]
    cfg = ctx["cfg"]
    plat = PLATFORMS_BY_ID[plan["platform"]]

    return {
        "channel_name": plan["channel_name"],
        "safe_channel": ctx["safe_channel"],
        "profile_name": ctx["profile_name"],
        "collection_name": ctx["scene_meta"]["collection_name"],
        "zip_filename": ctx["zip_filename"],
        "os": {
            "id": hw["os"],
            "label": OS_BY_ID[hw["os"]]["label"],
        },
        "platform": {
            "id": plat["id"],
            "name": plat["name"],
            "register_url": plat["register_url"],
            "stream_key_url": plat["stream_key_url"],
            "stream_key_path": plat["stream_key_path"],
        },
        "encoder": ctx["encoder"],
        "scenes": ctx["scene_meta"]["scenes"],
        "sources": ctx["scene_meta"]["sources"],
        "audio_filters": ctx["mic_filters"],
        "hotkeys": ctx["scene_meta"]["hotkeys"],
        "widgets": {
            "donations": {
                "enabled": bool(plan["want_donations"] and plan["donation_service"] != "none"),
                "service": plan["donation_service"],
                "url_configured": bool(plan["donation_widget_url"]),
                "echo_ref_url": cfg["echo_ref_url"],
            },
            "chat": {
                "enabled": bool(plan["want_chat_overlay"]),
                "position": plan["chat_position"],
                "url_configured": bool(plan["chat_widget_url"]),
            },
        },
        "files": ctx["archive_files"],
        "warnings": ctx["analysis"]["warnings"],
        "monitor_tip": ctx["analysis"]["monitor_tip"],
        "price_rub": cfg["price_rub"],
        "echo_ref_url": cfg["echo_ref_url"],
    }


def render_guide_html(
    hardware: dict[str, Any],
    stream_plan: dict[str, Any],
    env_cfg: dict[str, Any] | None = None,
) -> str:
    """Render personalized offline ИНСТРУКЦИЯ.html directly without packing PNGs/ZIP."""
    ctx = _plan_core(hardware, stream_plan, env_cfg)
    guide_html, _guide_txt = generate_guide(
        ctx["hw"],
        ctx["plan"],
        ctx["cfg"],
        profile_name=ctx["profile_name"],
        scene_filename=ctx["scene_filename"],
        collection_name=ctx["scene_meta"]["collection_name"],
        encoder=ctx["encoder"],
        mic_filters=ctx["mic_filters"],
        scenes_meta=ctx["scene_meta"]["scenes"],
        hotkeys=ctx["scene_meta"]["hotkeys"],
        has_assets=bool(ctx["asset_paths"]),
    )
    return guide_html


def build_bundle(
    hardware: dict[str, Any],
    stream_plan: dict[str, Any],
    env_cfg: dict[str, Any] | None = None,
) -> tuple[bytes, dict[str, Any]]:
    """Build complete downloadable OBS ZIP archive and manifest dict."""
    ctx = _plan_core(hardware, stream_plan, env_cfg)
    hw = ctx["hw"]
    plan = ctx["plan"]
    cfg = ctx["cfg"]

    profile_name, profile_files = generate_profile_files(hw, plan, ctx["encoder"])
    scene_bytes = serialize_scene_collection(ctx["collection"])
    asset_files = generate_assets(hw, plan)
    guide_html, guide_txt = generate_guide(
        hw,
        plan,
        cfg,
        profile_name=profile_name,
        scene_filename=ctx["scene_filename"],
        collection_name=ctx["scene_meta"]["collection_name"],
        encoder=ctx["encoder"],
        mic_filters=ctx["mic_filters"],
        scenes_meta=ctx["scene_meta"]["scenes"],
        hotkeys=ctx["scene_meta"]["hotkeys"],
        has_assets=bool(asset_files),
    )

    all_files: dict[str, bytes] = {}
    all_files.update(profile_files)
    all_files[ctx["scene_filename"]] = scene_bytes
    all_files.update(asset_files)
    all_files["ИНСТРУКЦИЯ.html"] = guide_html.encode("utf-8")
    all_files["ИНСТРУКЦИЯ.txt"] = guide_txt.encode("utf-8")

    buf = io.BytesIO()
    with zipfile.ZipFile(buf, mode="w", compression=zipfile.ZIP_DEFLATED) as zf:
        for rel_path, content in all_files.items():
            zinfo = zipfile.ZipInfo(filename=rel_path, date_time=_ZIP_FIXED_DATE)
            zinfo.compress_type = zipfile.ZIP_DEFLATED
            zinfo.external_attr = 0o644 << 16
            zf.writestr(zinfo, content)

    zip_bytes = buf.getvalue()
    manifest = {
        "zip_filename": ctx["zip_filename"],
        "channel_name": plan["channel_name"],
        "safe_channel": ctx["safe_channel"],
        "profile_name": profile_name,
        "collection_name": ctx["scene_meta"]["collection_name"],
        "scene_filename": ctx["scene_filename"],
        "files": list(all_files.keys()),
        "size_bytes": len(zip_bytes),
        "encoder": ctx["encoder"],
        "scenes_count": len(ctx["scene_meta"]["scenes"]),
        "echo_ref_url": cfg["echo_ref_url"],
    }
    return zip_bytes, manifest
