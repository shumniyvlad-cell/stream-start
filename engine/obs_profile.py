"""OBS Studio 30+ Profile generator (basic.ini, service.json, streamEncoder.json)."""

from __future__ import annotations

import json
from typing import Any

from .catalog import PLATFORMS_BY_ID, normalize_hardware, normalize_stream_plan, safe_slug


def make_profile_name(channel_name: str, encoder: dict[str, Any]) -> str:
    """Create a clean ASCII OBS profile directory name like SHUMNIIV_1080p30."""
    slug = safe_slug(channel_name, fallback="MyStream", max_len=24)
    res_tag = "1080p" if encoder.get("resolution") == "1920x1080" else "720p"
    fps = int(encoder.get("fps") or 30)
    return f"{slug}_{res_tag}{fps}"


def _parse_resolution(res: str) -> tuple[int, int]:
    try:
        w_str, h_str = res.lower().split("x", 1)
        return int(w_str), int(h_str)
    except Exception:
        return 1920, 1080


def build_basic_ini(
    profile_name: str,
    hardware: dict[str, Any],
    stream_plan: dict[str, Any],
    encoder: dict[str, Any],
) -> str:
    """Render a real OBS Studio 30+ basic.ini file parseable by Python configparser."""
    hw = normalize_hardware(hardware)
    plan = normalize_stream_plan(stream_plan)

    base_w, base_h = _parse_resolution(encoder.get("base_canvas", "1920x1080"))
    out_w, out_h = _parse_resolution(encoder.get("resolution", "1920x1080"))
    fps = int(encoder.get("fps") or 30)
    audio_br = int(encoder.get("audio_bitrate_kbps") or 160)
    obs_encoder_id = str(encoder.get("obs_encoder_id") or "obs_x264")
    audio_encoder_id = str(
        encoder.get("audio_encoder_id")
        or ("CoreAudio_AAC" if hw["os"].startswith("macos") else "ffmpeg_aac")
    )

    vod_track_enabled = (
        "true" if (plan["separate_music_audio"] and plan["platform"] == "twitch") else "false"
    )

    lines = [
        "[General]",
        f"Name={profile_name}",
        "",
        "[Video]",
        f"BaseCX={base_w}",
        f"BaseCY={base_h}",
        f"OutputCX={out_w}",
        f"OutputCY={out_h}",
        "FPSType=0",
        f"FPSCommon={fps}",
        "ScaleType=bicubic",
        "ColorFormat=NV12",
        "ColorSpace=709",
        "ColorRange=Partial",
        "",
        "[Audio]",
        "SampleRate=48000",
        "ChannelSetup=Stereo",
        "",
        "[Output]",
        "Mode=Advanced",
        "Reconnect=true",
        "RetryDelay=2",
        "MaxRetries=25",
        "DynamicBitrate=true",
        "",
        "[AdvOut]",
        "ApplyServiceSettings=false",
        "UseRescale=false",
        f"Encoder={obs_encoder_id}",
        f"AudioEncoder={audio_encoder_id}",
        "TrackIndex=1",
        f"VodTrackEnabled={vod_track_enabled}",
        "VodTrackIndex=2",
        f"Track1Bitrate={audio_br}",
        f"Track2Bitrate={audio_br}",
        f"Track3Bitrate={audio_br}",
        "RecType=Standard",
        "RecFormat2=mkv",
        "RecTracks=1",
        "RecEncoder=none",
        f"RecAudioEncoder={audio_encoder_id}",
        "",
        "[Hotkeys]",
        'OBSBasic.StartStreaming={"bindings":[]}',
        'OBSBasic.StopStreaming={"bindings":[]}',
        'OBSBasic.StartRecording={"bindings":[]}',
        'OBSBasic.StopRecording={"bindings":[]}',
        "",
    ]
    return "\n".join(lines)


def build_service_json(stream_plan: dict[str, Any]) -> dict[str, Any]:
    """Build OBS Studio 30+ service.json matching the selected streaming platform."""
    plan = normalize_stream_plan(stream_plan)
    plat = PLATFORMS_BY_ID[plan["platform"]]

    if plat["rtmp_type"] == "rtmp_common":
        return {
            "type": "rtmp_common",
            "settings": {
                "service": plat["rtmp_service"],
                "server": plat["rtmp_server"],
                "protocol": plat["rtmp_protocol"],
                "key": "",
                "bwtest": False,
            },
        }

    return {
        "type": "rtmp_custom",
        "settings": {
            "server": plat["rtmp_server"],
            "key": "",
            "use_auth": False,
            "bwtest": False,
        },
    }


def build_stream_encoder_json(
    hardware: dict[str, Any],
    encoder: dict[str, Any],
) -> dict[str, Any]:
    """Build OBS Studio 30+ streamEncoder.json matching the exact OS+GPU encoder."""
    hw = normalize_hardware(hardware)
    enc_id = str(encoder.get("obs_encoder_id") or "obs_x264")
    bitrate = int(encoder.get("bitrate_kbps") or 4500)
    keyint = int(encoder.get("keyint_sec") or 2)
    preset = str(encoder.get("encoder_preset") or "")

    if enc_id.startswith("com.apple.videotoolbox"):
        max_br = min(bitrate + 300, int(hw["upload_mbps"] * 650))
        if max_br < bitrate:
            max_br = bitrate
        return {
            "rate_control": "CBR",
            "bitrate": bitrate,
            "limit_bitrate": True,
            "max_bitrate": max_br,
            "max_bitrate_window": 1.5,
            "keyint_sec": keyint,
            "profile": "high",
            "bframes": True,
        }

    if enc_id in ("obs_nvenc_h264_tex", "ffmpeg_nvenc"):
        is_rtx = hw["gpu_type"] == "nvidia_rtx"
        return {
            "rate_control": "CBR",
            "bitrate": bitrate,
            "keyint_sec": keyint,
            "preset2": preset or ("p5" if is_rtx else "p4"),
            "tuning": "hq",
            "multipass": "qres" if is_rtx else "disabled",
            "profile": "high",
            "lookahead": False,
            "psycho_aq": True,
            "bf": 2,
        }

    if enc_id == "h264_texture_amf":
        return {
            "rate_control": "CBR",
            "bitrate": bitrate,
            "keyint_sec": keyint,
            "preset": preset or "balanced",
            "profile": "high",
            "bf": 2,
        }

    if enc_id == "obs_qsv11_v2":
        return {
            "rate_control": "CBR",
            "bitrate": bitrate,
            "keyint_sec": keyint,
            "target_usage": preset or "TU4",
            "profile": "high",
            "bframes": 2,
        }

    if enc_id == "ffmpeg_vaapi_tex":
        return {
            "rate_control": "CBR",
            "bitrate": bitrate,
            "keyint_sec": keyint,
            "profile": 100,
        }

    # Software obs_x264
    return {
        "rate_control": "CBR",
        "bitrate": bitrate,
        "keyint_sec": keyint,
        "preset": preset or ("ultrafast" if hw["cpu_tier"] == "entry" else "veryfast"),
        "profile": "main",
        "tune": "zerolatency",
    }


def generate_profile_files(
    hardware: dict[str, Any],
    stream_plan: dict[str, Any],
    encoder: dict[str, Any],
) -> tuple[str, dict[str, bytes]]:
    """Generate profile/<ProfileName>/{basic.ini, service.json, streamEncoder.json}."""
    plan = normalize_stream_plan(stream_plan)
    profile_name = make_profile_name(plan["channel_name"], encoder)

    basic_ini = build_basic_ini(profile_name, hardware, plan, encoder)
    service_obj = build_service_json(plan)
    encoder_obj = build_stream_encoder_json(hardware, encoder)

    prefix = f"profile/{profile_name}"
    files = {
        f"{prefix}/basic.ini": basic_ini.encode("utf-8"),
        f"{prefix}/service.json": (
            json.dumps(service_obj, ensure_ascii=False, indent=2) + "\n"
        ).encode("utf-8"),
        f"{prefix}/streamEncoder.json": (
            json.dumps(encoder_obj, ensure_ascii=False, indent=2) + "\n"
        ).encode("utf-8"),
    }
    return profile_name, files
