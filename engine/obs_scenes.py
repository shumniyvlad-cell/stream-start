"""OBS Studio 30+ Scene Collection generator with strict OS-native source IDs."""

from __future__ import annotations

import json
import uuid
from typing import Any

from .analyzer import get_mic_filter_chain
from .catalog import (
    CAMERA_BY_ID,
    FORMATS_BY_ID,
    normalize_hardware,
    normalize_stream_plan,
    safe_slug,
)

OBS_PREV_VER = 553648131
_UUID_NS = uuid.UUID("6d3b2c4e-8f5a-4d70-9c12-40b8a015e901")

CHAT_CSS = (
    'body, #chat_container { background-color: rgba(0, 0, 0, 0) !important; '
    'margin: 0 auto !important; overflow: hidden !important; '
    'font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Arial, sans-serif !important; '
    '-webkit-font-smoothing: antialiased !important; }\n'
    '#chat_container { padding: 6px !important; }\n'
    '.chat_line { background: rgba(13, 15, 20, 0.55) !important; border-radius: 8px !important; '
    'padding: 4px 10px !important; margin-bottom: 6px !important; font-size: 20px !important; '
    'line-height: 1.3 !important; font-weight: 700 !important; color: #FFFFFF !important; '
    'text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9) !important; }'
)


def _det_uuid(key: str) -> str:
    return str(uuid.uuid5(_UUID_NS, key))


def _base_source(
    *,
    name: str,
    uuid_key: str,
    source_id: str,
    versioned_id: str | None = None,
    settings: dict[str, Any] | None = None,
    mixers: int = 0,
    volume: float = 1.0,
    muted: bool = False,
    monitoring_type: int = 0,
    monitoring_enabled: bool = False,
    hotkeys: dict[str, Any] | None = None,
    filters: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    src: dict[str, Any] = {
        "prev_ver": OBS_PREV_VER,
        "name": name,
        "uuid": _det_uuid(uuid_key),
        "id": source_id,
        "versioned_id": versioned_id or source_id,
        "settings": settings or {},
        "mixers": mixers,
        "sync": 0,
        "flags": 0,
        "volume": volume,
        "balance": 0.5,
        "enabled": True,
        "muted": muted,
        "push-to-mute": False,
        "push-to-mute-delay": 0,
        "push-to-talk": False,
        "push-to-talk-delay": 0,
        "hotkeys": hotkeys or {},
        "deinterlace_mode": 0,
        "deinterlace_field_order": 0,
        "monitoring_type": monitoring_type,
        "monitoring_enabled": monitoring_enabled,
    }
    if filters:
        src["filters"] = filters
    return src


def _filter_obj(
    *,
    name: str,
    uuid_key: str,
    filter_id: str,
    versioned_id: str,
    settings: dict[str, Any],
) -> dict[str, Any]:
    return {
        "prev_ver": OBS_PREV_VER,
        "name": name,
        "uuid": _det_uuid(uuid_key),
        "id": filter_id,
        "versioned_id": versioned_id,
        "settings": settings,
        "mixers": 0,
        "sync": 0,
        "flags": 0,
        "volume": 1.0,
        "balance": 0.5,
        "enabled": True,
        "muted": False,
        "push-to-mute": False,
        "push-to-mute-delay": 0,
        "push-to-talk": False,
        "push-to-talk-delay": 0,
        "hotkeys": {},
        "deinterlace_mode": 0,
        "deinterlace_field_order": 0,
        "monitoring_type": 0,
        "monitoring_enabled": False,
    }


def _scene_item(
    *,
    item_id: int,
    source: dict[str, Any],
    pos_x: float = 0.0,
    pos_y: float = 0.0,
    bounds_type: int = 0,
    bounds_x: float = 0.0,
    bounds_y: float = 0.0,
    bounds_crop: bool = False,
    locked: bool = False,
    scale_filter: str = "disable",
) -> dict[str, Any]:
    return {
        "name": source["name"],
        "source_uuid": source["uuid"],
        "visible": True,
        "locked": locked,
        "rot": 0.0,
        "pos": {"x": float(pos_x), "y": float(pos_y)},
        "scale": {"x": 1.0, "y": 1.0},
        "align": 5,
        "bounds_type": bounds_type,
        "bounds_align": 0,
        "bounds_crop": bounds_crop,
        "bounds": {"x": float(bounds_x), "y": float(bounds_y)},
        "crop_left": 0,
        "crop_top": 0,
        "crop_right": 0,
        "crop_bottom": 0,
        "id": item_id,
        "group_item_backup": False,
        "scale_filter": scale_filter,
        "blend_method": "default",
        "blend_type": "normal",
    }


def _hotkey_binding(os_val: str, key_code: str) -> tuple[dict[str, Any], str]:
    """Return OBS hotkey dict and human-readable label appropriate for the OS."""
    short_key = key_code.replace("OBS_KEY_", "")
    if os_val in ("macos_apple_silicon", "macos_intel"):
        return (
            {"control": True, "alt": True, "key": key_code},
            f"Control + Option + {short_key}",
        )
    return (
        {"control": True, "shift": True, "key": key_code},
        f"Ctrl + Shift + {short_key}",
    )


def _camera_pip_rect(camera_shape: str, camera_corner: str) -> tuple[float, float, float, float]:
    """Return (x, y, w, h) for camera PiP on 1920x1080 canvas."""
    if camera_shape == "circle":
        w, h = 320.0, 320.0
    else:
        w, h = 384.0, 216.0
    margin = 32.0
    if camera_corner == "bottom_left":
        return margin, 1080.0 - margin - h, w, h
    if camera_corner == "top_right":
        return 1920.0 - margin - w, margin, w, h
    # bottom_right default
    return 1920.0 - margin - w, 1080.0 - margin - h, w, h


def _chat_rect(
    chat_position: str,
    has_camera: bool,
    camera_corner: str,
    is_pip_scene: bool,
) -> tuple[float, float]:
    """Return (x, y) for 440x520 chat browser overlay avoiding camera PiP collision."""
    w, h = 440.0, 520.0
    margin = 32.0
    if chat_position == "bottom_left":
        x = margin
        y = 1080.0 - margin - h
        if has_camera and is_pip_scene and camera_corner == "bottom_left":
            y = 180.0
        return x, y
    if chat_position == "top_right":
        x = 1920.0 - margin - w
        y = margin
        if has_camera and is_pip_scene and camera_corner == "top_right":
            y = 380.0
        return x, y
    # bottom_right
    x = 1920.0 - margin - w
    y = 1080.0 - margin - h
    if has_camera and is_pip_scene and camera_corner == "bottom_right":
        y = 180.0
    return x, y


def _build_mic_source(hw: dict[str, Any]) -> tuple[dict[str, Any], str]:
    """Build platform-native global microphone source with tuned 4-stage filter chain."""
    os_val = hw["os"]
    if os_val in ("macos_apple_silicon", "macos_intel"):
        mic_id = "coreaudio_input_capture"
        settings: dict[str, Any] = {"device_id": "default"}
    elif os_val == "windows":
        mic_id = "wasapi_input_capture"
        settings = {"device_id": "default", "use_device_timing": False}
    else:
        mic_id = "pulse_input_capture"
        settings = {"device_id": "default"}

    mute_hk, mute_label = _hotkey_binding(os_val, "OBS_KEY_M")
    mic_filters_meta = get_mic_filter_chain(hw["mic_type"])
    obs_filters = [
        _filter_obj(
            name=f["name"],
            uuid_key=f"mic-filter-{idx}-{f['id']}",
            filter_id=f["id"],
            versioned_id=f["versioned_id"],
            settings=dict(f["params"]),
        )
        for idx, f in enumerate(mic_filters_meta, start=1)
    ]

    mic_source = _base_source(
        name="Микрофон",
        uuid_key="aux-audio-mic",
        source_id=mic_id,
        versioned_id=mic_id,
        settings=settings,
        mixers=63,
        volume=1.0,
        hotkeys={
            "libobs.mute": [mute_hk],
            "libobs.unmute": [mute_hk],
            "libobs.push-to-mute": [],
            "libobs.push-to-talk": [],
        },
        filters=obs_filters,
    )
    return mic_source, mute_label


def _build_camera_source(
    hw: dict[str, Any],
    plan: dict[str, Any],
) -> tuple[dict[str, Any] | None, list[str]]:
    """Build platform-native camera source ONLY when camera_type != 'none'."""
    if hw["camera_type"] == "none":
        return None, []

    os_val = hw["os"]
    cam_label = CAMERA_BY_ID[hw["camera_type"]]["label"]
    if os_val in ("macos_apple_silicon", "macos_intel"):
        cam_id = "av_capture_input_v2"
        preset = (
            "AVCaptureSessionPreset1920x1080"
            if hw["camera_type"] in ("usb_1080p", "usb_4k", "iphone_continuity", "dslr_capture")
            else "AVCaptureSessionPreset1280x720"
        )
        cam_settings: dict[str, Any] = {
            "device": "",
            "use_preset": True,
            "preset": preset,
            "enable_audio": False,
        }
    elif os_val == "windows":
        cam_id = "dshow_input"
        cam_settings = {
            "video_device_id": "",
            "res_type": 0,
            "audio_output_mode": 0,
        }
    else:
        cam_id = "v4l2_input"
        cam_settings = {
            "device_id": "/dev/video0",
            "auto_reset": False,
        }

    filters: list[dict[str, Any]] = []
    referenced_assets: list[str] = []
    shape = plan["camera_shape"]

    if shape == "rounded":
        mask_path = "assets/cam_mask_rounded.png"
        referenced_assets.append(mask_path)
        filters.append(
            _filter_obj(
                name="Маска камеры (скругление)",
                uuid_key="cam-filter-mask-rounded",
                filter_id="mask_filter",
                versioned_id="mask_filter_v2",
                settings={
                    "type": "mask_alpha_filter.effect",
                    "image_path": mask_path,
                    "color": 4294967295,
                    "opacity": 1.0,
                    "stretch": True,
                },
            )
        )
    elif shape == "circle":
        mask_path = "assets/cam_mask_circle.png"
        referenced_assets.append(mask_path)
        filters.append(
            _filter_obj(
                name="Маска камеры (кружок)",
                uuid_key="cam-filter-mask-circle",
                filter_id="mask_filter",
                versioned_id="mask_filter_v2",
                settings={
                    "type": "mask_alpha_filter.effect",
                    "image_path": mask_path,
                    "color": 4294967295,
                    "opacity": 1.0,
                    "stretch": False,
                },
            )
        )
    elif shape == "chromakey":
        filters.append(
            _filter_obj(
                name="Хромакей (зелёный фон)",
                uuid_key="cam-filter-chromakey",
                filter_id="chroma_key_filter",
                versioned_id="chroma_key_filter_v2",
                settings={
                    "key_color_type": "green",
                    "similarity": 400,
                    "smoothness": 80,
                    "spill": 100,
                    "opacity": 1.0,
                },
            )
        )

    cam_source = _base_source(
        name=f"Камера ({cam_label})",
        uuid_key="source-camera",
        source_id=cam_id,
        versioned_id=cam_id,
        settings=cam_settings,
        mixers=0,
        volume=0.0,
        muted=True,
        filters=filters,
    )
    return cam_source, referenced_assets


def _build_music_audio_source(hw: dict[str, Any], mic_name: str) -> dict[str, Any]:
    """Build OS-native separate music/browser audio source with limiter + voice ducking."""
    os_val = hw["os"]
    if os_val in ("macos_apple_silicon", "macos_intel"):
        src_id = "sck_audio_capture"
        settings: dict[str, Any] = {"type": 2, "application": ""}
    elif os_val == "windows":
        src_id = "wasapi_process_output_capture"
        settings = {"window": "", "priority": 2}
    else:
        src_id = "pulse_output_capture"
        settings = {"device_id": "default"}

    filters = [
        _filter_obj(
            name="1. Лимитер музыки (-10 дБ)",
            uuid_key="music-filter-limiter",
            filter_id="limiter_filter",
            versioned_id="limiter_filter",
            settings={"threshold": -10.0, "release_time": 60},
        ),
        _filter_obj(
            name="2. Приглушение под голос (Sidechain)",
            uuid_key="music-filter-ducking",
            filter_id="compressor_filter",
            versioned_id="compressor_filter",
            settings={
                "ratio": 4.0,
                "threshold": -28.0,
                "attack_time": 25,
                "release_time": 420,
                "output_gain": 0.0,
                "sidechain_source": mic_name,
            },
        ),
    ]
    # mixers=1 puts music on stream Track 1 only, keeping Twitch VOD Track 2 clean!
    return _base_source(
        name="Музыка и браузер (отдельная дорожка)",
        uuid_key="source-separate-music",
        source_id=src_id,
        versioned_id=src_id,
        settings=settings,
        mixers=1,
        volume=0.35,
        filters=filters,
    )


def _build_capture_source(os_val: str, format_id: str) -> tuple[dict[str, Any], str]:
    """Build platform-native capture source for a content format."""
    if format_id == "movies_react":
        if os_val in ("macos_apple_silicon", "macos_intel"):
            src = _base_source(
                name="Окно фильма / браузера",
                uuid_key="capture-movies",
                source_id="screen_capture",
                versioned_id="screen_capture",
                settings={
                    "type": 1,
                    "window": 0,
                    "show_cursor": False,
                    "hide_obs": True,
                },
                mixers=1,
                volume=0.45,
            )
            return src, "Захват окна macOS ScreenCaptureKit (видео и звук окна)"
        if os_val == "windows":
            src = _base_source(
                name="Окно фильма / браузера",
                uuid_key="capture-movies",
                source_id="window_capture",
                versioned_id="window_capture",
                settings={"method": 2, "cursor": False, "priority": 1},
                mixers=0,
            )
            return src, "Захват окна Windows (WGC): выбери браузер или плеер"
        src = _base_source(
            name="Окно фильма / браузера",
            uuid_key="capture-movies",
            source_id="pipewire-screen-capture-source",
            versioned_id="pipewire-screen-capture-source",
            settings={"ShowCursor": False},
            mixers=0,
        )
        return src, "Захват окна через PipeWire"

    if format_id in ("games_light", "games_aaa"):
        suffix = "3D" if format_id == "games_aaa" else "основная"
        if os_val in ("macos_apple_silicon", "macos_intel"):
            src = _base_source(
                name=f"Игра (захват экрана, {suffix})",
                uuid_key=f"capture-{format_id}",
                source_id="screen_capture",
                versioned_id="screen_capture",
                settings={
                    "type": 0,
                    "show_cursor": True,
                    "hide_obs": True,
                },
                mixers=3,
                volume=0.65,
            )
            return src, "Захват игры и звука через macOS ScreenCaptureKit"
        if os_val == "windows":
            src = _base_source(
                name=f"Игра ({suffix})",
                uuid_key=f"capture-{format_id}",
                source_id="game_capture",
                versioned_id="game_capture",
                settings={
                    "capture_mode": "any_fullscreen",
                    "allow_transparency": False,
                    "capture_cursor": True,
                    "hook_rate": 1,
                },
                mixers=0,
            )
            return src, "Захват полноэкранной игры Windows (Game Capture)"
        src = _base_source(
            name=f"Игра ({suffix})",
            uuid_key=f"capture-{format_id}",
            source_id="pipewire-screen-capture-source",
            versioned_id="pipewire-screen-capture-source",
            settings={"ShowCursor": True},
            mixers=0,
        )
        return src, "Захват игры через PipeWire"

    # screen_creative
    if os_val in ("macos_apple_silicon", "macos_intel"):
        src = _base_source(
            name="Захват экрана",
            uuid_key="capture-screen",
            source_id="screen_capture",
            versioned_id="screen_capture",
            settings={"type": 0, "show_cursor": True, "hide_obs": True},
            mixers=3,
            volume=0.7,
        )
        return src, "Захват дисплея macOS (окно OBS скрыто автоматически)"
    if os_val == "windows":
        src = _base_source(
            name="Захват экрана",
            uuid_key="capture-screen",
            source_id="monitor_capture",
            versioned_id="monitor_capture",
            settings={"method": 0, "capture_cursor": True},
            mixers=0,
        )
        return src, "Захват монитора Windows (Display Capture)"
    src = _base_source(
        name="Захват экрана",
        uuid_key="capture-screen",
        source_id="pipewire-screen-capture-source",
        versioned_id="pipewire-screen-capture-source",
        settings={"ShowCursor": True},
        mixers=0,
    )
    return src, "Захват экрана через PipeWire"


def generate_scene_collection(
    hardware: dict[str, Any],
    stream_plan: dict[str, Any],
) -> tuple[str, dict[str, Any], dict[str, Any]]:
    """Build OBS Studio 30+ scene collection JSON and structured metadata for preview & guide.

    Returns:
        (scene_filename, collection_dict, meta_dict)
    """
    hw = normalize_hardware(hardware)
    plan = normalize_stream_plan(stream_plan)
    os_val = hw["os"]
    safe_channel = safe_slug(plan["channel_name"], fallback="MyStream")
    collection_name = f"{safe_channel}_Scenes"
    scene_filename = f"scenes/{collection_name}.json"

    mic_source, mute_hotkey_label = _build_mic_source(hw)
    cam_source, referenced_assets = _build_camera_source(hw, plan)
    has_camera = cam_source is not None

    # Shared non-scene sources registry (preserving insertion order, deduplicated by uuid)
    non_scene_sources: list[dict[str, Any]] = []
    source_meta_by_uuid: dict[str, dict[str, str]] = {}

    def register_source(src: dict[str, Any], kind: str, note: str) -> dict[str, Any]:
        if src["uuid"] not in source_meta_by_uuid:
            non_scene_sources.append(src)
            source_meta_by_uuid[src["uuid"]] = {
                "name": src["name"],
                "kind": kind,
                "obs_id": src["versioned_id"],
                "note": note,
            }
        return src

    # Dark studio canvas backdrop
    bg_source = register_source(
        _base_source(
            name="Фон студии",
            uuid_key="source-studio-bg",
            source_id="color_source",
            versioned_id="color_source_v3",
            settings={"color": 4279504653, "width": 1920, "height": 1080},
            mixers=0,
        ),
        kind="background",
        note="Тёмная подложка 1920x1080 под все сцены",
    )

    if cam_source is not None:
        shape_notes = {
            "rounded": "С маской скругления (assets/cam_mask_rounded.png)",
            "circle": "С круглой маской (assets/cam_mask_circle.png)",
            "chromakey": "С фильтром хромакея под зелёный фон",
            "rect": "Классический прямоугольный кадр",
        }
        register_source(cam_source, kind="camera", note=shape_notes[plan["camera_shape"]])

    # Desktop audio on macOS uses sck_audio_capture in scenes; on Win/Linux uses DesktopAudioDevice1
    desktop_audio_device: dict[str, Any] | None = None
    macos_desktop_audio_source: dict[str, Any] | None = None
    if os_val == "windows":
        desktop_audio_device = _base_source(
            name="Звук системы (Desktop)",
            uuid_key="desktop-audio-win",
            source_id="wasapi_output_capture",
            versioned_id="wasapi_output_capture",
            settings={"device_id": "default", "use_device_timing": True},
            mixers=3,
            volume=0.75,
        )
    elif os_val == "linux":
        desktop_audio_device = _base_source(
            name="Звук системы (Desktop)",
            uuid_key="desktop-audio-linux",
            source_id="pulse_output_capture",
            versioned_id="pulse_output_capture",
            settings={"device_id": "default"},
            mixers=3,
            volume=0.75,
        )
    else:
        # macOS system audio source (added to content scenes when needed)
        macos_desktop_audio_source = register_source(
            _base_source(
                name="Звук системы (macOS Audio)",
                uuid_key="source-macos-desktop-audio",
                source_id="sck_audio_capture",
                versioned_id="sck_audio_capture",
                settings={"type": 0},
                mixers=3,
                volume=0.75,
            ),
            kind="audio",
            note="Системный звук macOS через ScreenCaptureKit без сторонних драйверов",
        )

    music_source: dict[str, Any] | None = None
    if plan["separate_music_audio"]:
        music_source = register_source(
            _build_music_audio_source(hw, mic_source["name"]),
            kind="audio",
            note="Отдельная дорожка под музыку и браузер с автоприглушением под голос",
        )

    donation_source: dict[str, Any] | None = None
    if plan["want_donations"] and plan["donation_service"] != "none":
        svc_label = "Echo" if plan["donation_service"] == "echo" else "DonationAlerts"
        don_url = plan["donation_widget_url"] or "about:blank"
        don_note = (
            "Ссылка на виджет алертов уже вставлена"
            if plan["donation_widget_url"]
            else f"Вставь ссылку на виджет оповещений из кабинета {svc_label} (по инструкции)"
        )
        donation_source = register_source(
            _base_source(
                name=f"Донаты ({svc_label})",
                uuid_key="source-donations",
                source_id="browser_source",
                versioned_id="browser_source",
                settings={
                    "url": don_url,
                    "width": 800,
                    "height": 400,
                    "fps": 30,
                    "fps_custom": True,
                    "reroute_audio": True,
                    "shutdown": False,
                    "restart_when_active": False,
                },
                mixers=63,
                volume=0.65,
                monitoring_type=2,
                monitoring_enabled=True,
            ),
            kind="widget",
            note=don_note,
        )

    chat_source: dict[str, Any] | None = None
    if plan["want_chat_overlay"]:
        chat_url = plan["chat_widget_url"] or "about:blank"
        chat_note = (
            "Ссылка на виджет чата уже вставлена"
            if plan["chat_widget_url"]
            else "Вставь ссылку на виджет чата по инструкции"
        )
        chat_source = register_source(
            _base_source(
                name="Чат на экране",
                uuid_key="source-chat-overlay",
                source_id="browser_source",
                versioned_id="browser_source",
                settings={
                    "url": chat_url,
                    "css": CHAT_CSS,
                    "width": 440,
                    "height": 520,
                    "fps": 30,
                    "fps_custom": True,
                    "reroute_audio": False,
                    "shutdown": True,
                    "restart_when_active": False,
                },
                mixers=0,
                volume=0.0,
                muted=True,
            ),
            kind="widget",
            note=chat_note,
        )

    # Build ordered scene list: optional Starting -> selected formats -> optional BRB -> optional Ending
    planned_scenes: list[tuple[str, str, str]] = []  # (kind/format_id, base_title, screen_asset_or_empty)
    if plan["include_starting_screen"]:
        planned_scenes.append(("starting", "Скоро начнём", "assets/screen_starting.png"))

    both_games = "games_light" in plan["formats"] and "games_aaa" in plan["formats"]
    for fmt_id in plan["formats"]:
        if fmt_id == "games_light" and both_games:
            title = "Лёгкие игры"
        elif fmt_id == "games_aaa" and both_games:
            title = "Тяжёлые игры (3D)"
        else:
            title = FORMATS_BY_ID[fmt_id]["default_scene_name"]
        planned_scenes.append((fmt_id, title, ""))

    if plan["include_brb_screen"]:
        planned_scenes.append(("brb", "Пауза (Отошёл)", "assets/screen_brb.png"))
    if plan["include_ending_screen"]:
        planned_scenes.append(("ending", "Конец стрима", "assets/screen_ending.png"))

    scene_sources: list[dict[str, Any]] = []
    scene_order: list[dict[str, str]] = []
    scenes_meta: list[dict[str, Any]] = []
    hotkeys_meta: list[dict[str, str]] = []

    primary_scene_name: str | None = None

    for idx, (kind_id, base_title, screen_asset) in enumerate(planned_scenes, start=1):
        scene_name = f"{idx:02d}. {base_title}"
        if primary_scene_name is None and kind_id not in ("starting", "brb", "ending"):
            primary_scene_name = scene_name

        items: list[dict[str, Any]] = []
        next_item_id = 1
        scene_source_summaries: list[dict[str, str]] = []

        def add_item(src: dict[str, Any], **kwargs: Any) -> None:
            nonlocal next_item_id
            items.append(_scene_item(item_id=next_item_id, source=src, **kwargs))
            next_item_id += 1
            meta = source_meta_by_uuid[src["uuid"]]
            scene_source_summaries.append(dict(meta))

        if kind_id in ("starting", "brb", "ending"):
            referenced_assets.append(screen_asset)
            img_src = register_source(
                _base_source(
                    name=f"Заставка: {base_title}",
                    uuid_key=f"source-screen-{kind_id}",
                    source_id="image_source",
                    versioned_id="image_source",
                    settings={
                        "file": screen_asset,
                        "unload": True,
                        "linear_alpha": False,
                    },
                    mixers=0,
                ),
                kind="screen_image",
                note=f"Стартовая графика ({screen_asset})",
            )
            add_item(
                img_src,
                pos_x=0,
                pos_y=0,
                bounds_type=2,
                bounds_x=1920,
                bounds_y=1080,
                locked=True,
            )
            if music_source is not None and kind_id in ("starting", "brb"):
                add_item(music_source, locked=True)
            if donation_source is not None and kind_id == "brb":
                add_item(donation_source, pos_x=560, pos_y=40)
        elif kind_id == "just_chatting":
            add_item(bg_source, locked=True)
            if cam_source is not None:
                add_item(
                    cam_source,
                    pos_x=0,
                    pos_y=0,
                    bounds_type=3,
                    bounds_x=1920,
                    bounds_y=1080,
                    bounds_crop=True,
                    scale_filter="bicubic",
                )
            if macos_desktop_audio_source is not None:
                add_item(macos_desktop_audio_source, locked=True)
            if music_source is not None:
                add_item(music_source, locked=True)
            if chat_source is not None:
                cx, cy = _chat_rect(plan["chat_position"], has_camera, plan["camera_corner"], False)
                add_item(chat_source, pos_x=cx, pos_y=cy)
            if donation_source is not None:
                add_item(donation_source, pos_x=560, pos_y=40)
        else:
            # Content capture scene: movies_react, games_light, games_aaa, screen_creative
            add_item(bg_source, locked=True)
            cap_src, cap_note = _build_capture_source(os_val, kind_id)
            cap_src = register_source(cap_src, kind="capture", note=cap_note)
            add_item(
                cap_src,
                pos_x=0,
                pos_y=0,
                bounds_type=2,
                bounds_x=1920,
                bounds_y=1080,
                scale_filter="bicubic",
            )
            if macos_desktop_audio_source is not None:
                add_item(macos_desktop_audio_source, locked=True)
            if music_source is not None:
                add_item(music_source, locked=True)
            if cam_source is not None:
                px, py, pw, ph = _camera_pip_rect(plan["camera_shape"], plan["camera_corner"])
                add_item(
                    cam_source,
                    pos_x=px,
                    pos_y=py,
                    bounds_type=3,
                    bounds_x=pw,
                    bounds_y=ph,
                    bounds_crop=True,
                    scale_filter="bicubic",
                )
            if chat_source is not None:
                cx, cy = _chat_rect(plan["chat_position"], has_camera, plan["camera_corner"], True)
                add_item(chat_source, pos_x=cx, pos_y=cy)
            if donation_source is not None:
                add_item(donation_source, pos_x=560, pos_y=40)

        # Hotkey binding for up to 9 scenes
        scene_hotkeys: dict[str, Any] = {}
        hk_label = ""
        if idx <= 9:
            hk_dict, hk_label = _hotkey_binding(os_val, f"OBS_KEY_{idx}")
            scene_hotkeys["OBSBasic.SelectScene"] = [hk_dict]
            hotkeys_meta.append(
                {
                    "action": f"Сцена «{scene_name}»",
                    "keys": hk_label,
                    "scene_name": scene_name,
                }
            )

        scene_obj = _base_source(
            name=scene_name,
            uuid_key=f"scene-{idx}-{kind_id}",
            source_id="scene",
            versioned_id="scene",
            settings={
                "id_counter": next_item_id,
                "custom_size": False,
                "items": items,
            },
            hotkeys=scene_hotkeys,
        )
        scene_sources.append(scene_obj)
        scene_order.append({"name": scene_name})
        scenes_meta.append(
            {
                "name": scene_name,
                "format_id": kind_id,
                "hotkey": hk_label,
                "sources": scene_source_summaries,
            }
        )

    hotkeys_meta.append(
        {
            "action": "Включить / выключить микрофон",
            "keys": mute_hotkey_label,
            "scene_name": "",
        }
    )

    if primary_scene_name is None:
        primary_scene_name = scene_order[0]["name"]

    collection: dict[str, Any] = {
        "AuxAudioDevice1": mic_source,
        "current_program_scene": primary_scene_name,
        "current_scene": primary_scene_name,
        "current_transition": "Fade",
        "transition_duration": 300,
        "transitions": [],
        "groups": [],
        "modules": {},
        "quick_transitions": [
            {"name": "Cut", "duration": 300, "hotkeys": [], "id": 1, "fade_to_black": False},
            {"name": "Fade", "duration": 300, "hotkeys": [], "id": 2, "fade_to_black": False},
        ],
        "name": collection_name,
        "scene_order": scene_order,
        "sources": non_scene_sources + scene_sources,
    }
    if desktop_audio_device is not None:
        collection["DesktopAudioDevice1"] = desktop_audio_device

    all_sources_summary = list(source_meta_by_uuid.values())
    all_sources_summary.insert(
        0,
        {
            "name": mic_source["name"],
            "kind": "microphone",
            "obs_id": mic_source["versioned_id"],
            "note": "Глобальный микрофон с 4 фильтрами (RNNoise, гейт, компрессор, лимитер)",
        },
    )
    if desktop_audio_device is not None:
        all_sources_summary.insert(
            1,
            {
                "name": desktop_audio_device["name"],
                "kind": "audio",
                "obs_id": desktop_audio_device["versioned_id"],
                "note": "Глобальный звук компьютера",
            },
        )

    meta = {
        "collection_name": collection_name,
        "scene_filename": scene_filename,
        "primary_scene": primary_scene_name,
        "scenes": scenes_meta,
        "sources": all_sources_summary,
        "hotkeys": hotkeys_meta,
        "referenced_assets": sorted(set(referenced_assets)),
    }
    return scene_filename, collection, meta


def serialize_scene_collection(collection: dict[str, Any]) -> bytes:
    """Serialize OBS scene collection dict to formatted UTF-8 JSON bytes."""
    return (json.dumps(collection, ensure_ascii=False, indent=2) + "\n").encode("utf-8")
