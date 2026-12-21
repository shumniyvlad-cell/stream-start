"""Comprehensive test suite for the OBS Engine & Hardware Analyzer."""

from __future__ import annotations

import configparser
import io
import json
import re
import struct
import sys
import unittest
import zipfile
from pathlib import Path
from typing import Any

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from engine import (
    analyze_hardware,
    build_bundle,
    get_catalog,
    preview_plan,
    render_guide_html,
    safe_slug,
)
from engine.assets_gen import generate_assets

WINDOWS_ONLY_IDS = {
    "dshow_input",
    "game_capture",
    "monitor_capture",
    "window_capture",
    "wasapi_input_capture",
    "wasapi_output_capture",
    "wasapi_process_output_capture",
}
MACOS_ONLY_IDS = {
    "av_capture_input_v2",
    "av_capture_input",
    "macos-avcapture",
    "screen_capture",
    "sck_audio_capture",
    "coreaudio_input_capture",
}
LINUX_ONLY_IDS = {
    "v4l2_input",
    "pipewire-screen-capture-source",
    "pulse_input_capture",
    "pulse_output_capture",
}

EMOJI_RE = re.compile(
    "["
    "\U0001F300-\U0001F9FF"
    "\U0001FA00-\U0001FAFF"
    "\U00002600-\U000027BF"
    "]",
    flags=re.UNICODE,
)
ANTITHESIS_RE = re.compile(r"\bне\s+[^.!?\n]{1,45},\s+а\s+", flags=re.IGNORECASE)
PLACEHOLDER_RE = re.compile(r"(__[A-Z0-9_]+__|\{\{|\}\}|\[ЦИФРА|TODO)")


def _png_dimensions(png_bytes: bytes) -> tuple[int, int]:
    assert png_bytes[:8] == b"\x89PNG\r\n\x1a\n", "Invalid PNG signature"
    assert png_bytes[12:16] == b"IHDR", "Missing IHDR chunk"
    w, h = struct.unpack(">II", png_bytes[16:24])
    return w, h


def _collect_source_ids(collection: dict[str, Any]) -> set[str]:
    ids: set[str] = set()
    for key in ("AuxAudioDevice1", "DesktopAudioDevice1"):
        if key in collection and isinstance(collection[key], dict):
            ids.add(collection[key]["id"])
            ids.add(collection[key]["versioned_id"])
    for src in collection.get("sources", []):
        ids.add(src["id"])
        ids.add(src["versioned_id"])
    return ids


def _collect_referenced_images(collection: dict[str, Any]) -> set[str]:
    paths: set[str] = set()
    for src in collection.get("sources", []):
        settings = src.get("settings", {})
        if src.get("id") == "image_source" and settings.get("file"):
            paths.add(settings["file"])
        for flt in src.get("filters", []):
            img_path = flt.get("settings", {}).get("image_path")
            if img_path:
                paths.add(img_path)
    return paths


def _extract_strings(obj: Any) -> list[str]:
    out: list[str] = []
    if isinstance(obj, str):
        out.append(obj)
    elif isinstance(obj, dict):
        for v in obj.values():
            out.extend(_extract_strings(v))
    elif isinstance(obj, list):
        for item in obj:
            out.extend(_extract_strings(item))
    return out


class TestOBSEngine(unittest.TestCase):
    def setUp(self) -> None:
        self.env_cfg = {
            "echo_ref_url": "https://echoplay.ru/?ref=TESTSTREAM",
            "price_rub": 1490,
        }

    def _assert_clean_russian_copy(self, texts: list[str], context: str) -> None:
        for txt in texts:
            self.assertIsNone(
                EMOJI_RE.search(txt),
                f"Emoji found in {context}: {txt!r}",
            )
            self.assertIsNone(
                ANTITHESIS_RE.search(txt),
                f"Forbidden 'не X, а Y' pattern in {context}: {txt!r}",
            )
            self.assertIsNone(
                PLACEHOLDER_RE.search(txt),
                f"Leftover placeholder in {context}: {txt!r}",
            )

    def _audit_bundle(
        self,
        hardware: dict[str, Any],
        stream_plan: dict[str, Any],
        *,
        expected_os: str,
        expect_camera: bool,
        expect_echo_ref: bool,
    ) -> tuple[zipfile.ZipFile, configparser.ConfigParser, dict[str, Any], dict[str, Any], dict[str, Any], str, str]:
        preview = preview_plan(hardware, stream_plan, self.env_cfg)
        self.assertEqual(preview["price_rub"], 1490)
        self.assertEqual(preview["echo_ref_url"], self.env_cfg["echo_ref_url"])

        zip_bytes, manifest = build_bundle(hardware, stream_plan, self.env_cfg)
        self.assertGreater(len(zip_bytes), 500)
        self.assertEqual(manifest["size_bytes"], len(zip_bytes))
        self.assertEqual(set(preview["files"]), set(manifest["files"]))

        zf = zipfile.ZipFile(io.BytesIO(zip_bytes), "r")
        self.assertIsNone(zf.testzip(), "Corrupted ZIP archive")
        names = set(zf.namelist())

        # Required top-level files
        self.assertIn("ИНСТРУКЦИЯ.html", names)
        self.assertIn("ИНСТРУКЦИЯ.txt", names)

        profile_ini_paths = [n for n in names if n.startswith("profile/") and n.endswith("/basic.ini")]
        service_paths = [n for n in names if n.startswith("profile/") and n.endswith("/service.json")]
        encoder_paths = [n for n in names if n.startswith("profile/") and n.endswith("/streamEncoder.json")]
        scene_paths = [n for n in names if n.startswith("scenes/") and n.endswith(".json")]

        self.assertEqual(len(profile_ini_paths), 1)
        self.assertEqual(len(service_paths), 1)
        self.assertEqual(len(encoder_paths), 1)
        self.assertEqual(len(scene_paths), 1)

        # Parse basic.ini
        ini_text = zf.read(profile_ini_paths[0]).decode("utf-8")
        parser = configparser.ConfigParser()
        parser.read_string(ini_text)
        for sec in ("General", "Video", "Audio", "Output", "AdvOut", "Hotkeys"):
            self.assertIn(sec, parser, f"Missing [{sec}] in basic.ini")
        self.assertEqual(parser["AdvOut"]["RecFormat2"], "mkv")

        service_obj = json.loads(zf.read(service_paths[0]).decode("utf-8"))
        encoder_obj = json.loads(zf.read(encoder_paths[0]).decode("utf-8"))
        scene_obj = json.loads(zf.read(scene_paths[0]).decode("utf-8"))

        # OBS Scene Collection schema integrity
        for key in (
            "AuxAudioDevice1",
            "current_scene",
            "current_program_scene",
            "scene_order",
            "name",
            "sources",
            "groups",
            "transitions",
            "modules",
        ):
            self.assertIn(key, scene_obj, f"Missing {key} in scene collection")

        # Every scene item source_uuid resolves to an existing source
        all_source_uuids = {s["uuid"] for s in scene_obj["sources"]}
        for src in scene_obj["sources"]:
            if src["id"] == "scene":
                for item in src["settings"]["items"]:
                    self.assertIn(
                        item["source_uuid"],
                        all_source_uuids,
                        f"Dangling source_uuid in scene {src['name']}: {item['name']}",
                    )

        # Mic 4-stage DSP filter chain
        mic_filters = [f["versioned_id"] for f in scene_obj["AuxAudioDevice1"].get("filters", [])]
        self.assertEqual(
            mic_filters,
            [
                "noise_suppress_filter_v2",
                "noise_gate_filter",
                "compressor_filter",
                "limiter_filter",
            ],
        )

        # Strict OS-native source ID separation (zero cross-OS leakage)
        used_ids = _collect_source_ids(scene_obj)
        if expected_os.startswith("macos"):
            self.assertTrue(used_ids.isdisjoint(WINDOWS_ONLY_IDS), f"Windows IDs leaked on macOS: {used_ids & WINDOWS_ONLY_IDS}")
            self.assertTrue(used_ids.isdisjoint(LINUX_ONLY_IDS), f"Linux IDs leaked on macOS: {used_ids & LINUX_ONLY_IDS}")
            self.assertIn("coreaudio_input_capture", used_ids)
        elif expected_os == "windows":
            self.assertTrue(used_ids.isdisjoint(MACOS_ONLY_IDS), f"macOS IDs leaked on Windows: {used_ids & MACOS_ONLY_IDS}")
            self.assertTrue(used_ids.isdisjoint(LINUX_ONLY_IDS), f"Linux IDs leaked on Windows: {used_ids & LINUX_ONLY_IDS}")
            self.assertIn("wasapi_input_capture", used_ids)
        else:
            self.assertTrue(used_ids.isdisjoint(MACOS_ONLY_IDS), f"macOS IDs leaked on Linux: {used_ids & MACOS_ONLY_IDS}")
            self.assertTrue(used_ids.isdisjoint(WINDOWS_ONLY_IDS), f"Windows IDs leaked on Linux: {used_ids & WINDOWS_ONLY_IDS}")
            self.assertIn("pulse_input_capture", used_ids)

        cam_ids = {"av_capture_input_v2", "dshow_input", "v4l2_input"}
        if expect_camera:
            self.assertTrue(bool(used_ids & cam_ids), "Expected camera source in scene collection")
        else:
            self.assertFalse(bool(used_ids & cam_ids), f"Unexpected camera source when camera_type=none: {used_ids & cam_ids}")
            self.assertFalse(any("cam_mask_" in n for n in names), "Unexpected camera mask PNG when camera_type=none")

        # Verify ALL referenced PNG assets exist inside ZIP and are valid PNGs
        referenced = _collect_referenced_images(scene_obj)
        for asset_path in referenced:
            self.assertIn(asset_path, names, f"Referenced asset missing in ZIP: {asset_path}")
        for asset_path in [n for n in names if n.startswith("assets/") and n.endswith(".png")]:
            png_bytes = zf.read(asset_path)
            w, h = _png_dimensions(png_bytes)
            if asset_path.endswith("cam_mask_circle.png"):
                self.assertEqual((w, h), (1080, 1080))
            else:
                self.assertEqual((w, h), (1920, 1080))

        guide_html = zf.read("ИНСТРУКЦИЯ.html").decode("utf-8")
        guide_txt = zf.read("ИНСТРУКЦИЯ.txt").decode("utf-8")

        # Direct render_guide_html matches ZIP byte-for-byte + v3 Awwwards Broadcast Studio checks
        self.assertEqual(render_guide_html(hardware, stream_plan, self.env_cfg), guide_html)
        self.assertIn('rel="icon"', guide_html)
        self.assertIn("#53FC18", guide_html)
        self.assertIn("#9146FF", guide_html)
        self.assertIn("#08080A", guide_html)
        self.assertIn("#FF2E54", guide_html)
        self.assertIn("Manrope", guide_html)
        self.assertIn("text-wrap: balance", guide_html)
        self.assertIn("text-wrap: pretty", guide_html)
        self.assertIn('<span class="nowrap">', guide_html)
        self.assertIn('кбит/с</span>', guide_html)
        self.assertNotIn("Oswald", guide_html)
        self.assertNotIn("linear-gradient", guide_html)
        self.assertNotIn("text-transform: uppercase", guide_html)
        self.assertNotIn("backdrop-filter", guide_html)
        self.assertNotIn("border-radius: 16px", guide_html)
        self.assertNotIn("border-radius: 999px", guide_html)
        self.assertNotIn("step-badge", guide_html)
        self.assertNotIn("live-pill", guide_html)
        self.assertNotIn("rotateX", guide_html)
        self.assertNotIn("rotateY", guide_html)
        self.assertNotIn("•", guide_html)

        if expect_echo_ref:
            self.assertIn(self.env_cfg["echo_ref_url"], guide_html)
            self.assertIn(self.env_cfg["echo_ref_url"], guide_txt)

        # Voice / anti-cliche audit
        self._assert_clean_russian_copy([guide_html, guide_txt], f"guide ({expected_os})")
        self._assert_clean_russian_copy(_extract_strings(preview), f"preview ({expected_os})")

        return zf, parser, service_obj, encoder_obj, scene_obj, guide_html, guide_txt

    def test_catalog_structure_and_copy(self) -> None:
        cat = get_catalog(self.env_cfg)
        self.assertEqual(cat["price_rub"], 1490)
        self.assertEqual(cat["echo_ref_url"], "https://echoplay.ru/?ref=TESTSTREAM")
        self.assertEqual(cat["donation_info"]["ref_url"], "https://echoplay.ru/?ref=TESTSTREAM")
        preset_ids = {p["id"] for p in cat["presets"]}
        self.assertEqual(
            preset_ids,
            {"mac_m1_8", "mac_m2_16", "win_rtx_mid", "win_gtx_entry", "win_igpu_laptop"},
        )
        platform_ids = {p["id"] for p in cat["platforms"]}
        self.assertEqual(platform_ids, {"twitch", "kick", "youtube", "vkplay", "telegram"})
        self._assert_clean_russian_copy(_extract_strings(cat), "catalog")

    def test_macos_m1_8gb_case(self) -> None:
        hw = {
            "os": "macos_apple_silicon",
            "preset_id": "mac_m1_8",
            "cpu_tier": "apple_m1",
            "gpu_type": "apple_silicon",
            "ram_gb": 8,
            "monitors_count": 1,
            "monitor_resolution": "2560x1600",
            "upload_mbps": 50,
            "camera_type": "builtin",
            "mic_type": "usb_condenser",
        }
        plan = {
            "channel_name": "SHUMNIIV",
            "formats": ["just_chatting", "movies_react"],
            "platform": "twitch",
            "has_platform_account": False,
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
            "include_ending_screen": False,
        }
        res = analyze_hardware(hw)
        self.assertEqual(res["tier"], "mid")
        self.assertEqual(
            res["encoder_recommendation"]["obs_encoder_id"],
            "com.apple.videotoolbox.videoencoder.ave.avc",
        )
        fmt_map = {f["id"]: f["status"] for f in res["formats_assessment"]}
        self.assertEqual(fmt_map["just_chatting"], "recommended")
        self.assertEqual(fmt_map["movies_react"], "recommended")
        self.assertEqual(fmt_map["games_aaa"], "not_recommended")
        self.assertTrue(any("8 ГБ" in w for w in res["warnings"]))
        self._assert_clean_russian_copy(_extract_strings(res), "analyze_mac_m1")

        zf, parser, service_obj, encoder_obj, scene_obj, guide_html, _ = self._audit_bundle(
            hw, plan, expected_os="macos_apple_silicon", expect_camera=True, expect_echo_ref=True
        )
        with zf:
            self.assertEqual(parser["AdvOut"]["Encoder"], "com.apple.videotoolbox.videoencoder.ave.avc")
            self.assertEqual(parser["AdvOut"]["AudioEncoder"], "CoreAudio_AAC")
            self.assertEqual(parser["AdvOut"]["VodTrackEnabled"], "true")
            self.assertEqual(service_obj["settings"]["service"], "Twitch")
            self.assertEqual(encoder_obj["rate_control"], "CBR")
            self.assertIn("Системные настройки", guide_html)
            self.assertIn("Control + Option + 1", guide_html)
            # Only 4 scenes: starting + just_chatting + movies_react + brb (no ending, no games)
            self.assertEqual(len(scene_obj["scene_order"]), 4)

    def test_macos_intel_circle_youtube(self) -> None:
        hw = {
            "os": "macos_intel",
            "preset_id": "custom",
            "cpu_tier": "mid",
            "gpu_type": "amd_rx",
            "ram_gb": 16,
            "monitors_count": 2,
            "monitor_resolution": "2560x1440",
            "upload_mbps": 40,
            "camera_type": "usb_1080p",
            "mic_type": "usb_dynamic",
        }
        plan = {
            "channel_name": "Шумный Эфир",
            "formats": ["screen_creative"],
            "platform": "youtube",
            "has_platform_account": True,
            "want_donations": True,
            "has_donation_account": True,
            "donation_service": "echo",
            "donation_widget_url": "https://echoplay.ru/widget/alerts/abc123",
            "want_chat_overlay": False,
            "camera_shape": "circle",
            "camera_corner": "top_right",
            "separate_music_audio": False,
            "include_starting_screen": False,
            "include_brb_screen": False,
            "include_ending_screen": True,
        }
        zf, parser, service_obj, _, scene_obj, _, _ = self._audit_bundle(
            hw, plan, expected_os="macos_intel", expect_camera=True, expect_echo_ref=True
        )
        with zf:
            self.assertEqual(parser["AdvOut"]["Encoder"], "com.apple.videotoolbox.videoencoder.h264.gva")
            self.assertEqual(service_obj["settings"]["service"], "YouTube - RTMPS")
            self.assertEqual(len(scene_obj["scene_order"]), 2)
            # Verify circle mask filter is attached
            cam_src = next(s for s in scene_obj["sources"] if s["id"] == "av_capture_input_v2")
            self.assertEqual(cam_src["filters"][0]["versioned_id"], "mask_filter_v2")
            self.assertEqual(cam_src["filters"][0]["settings"]["image_path"], "assets/cam_mask_circle.png")

    def test_windows_rtx_4060_kick_aaa_games(self) -> None:
        hw = {
            "os": "windows",
            "preset_id": "win_rtx_mid",
            "cpu_tier": "mid",
            "gpu_type": "nvidia_rtx",
            "gpu_model": "NVIDIA GeForce RTX 4060",
            "ram_gb": 16,
            "monitors_count": 2,
            "monitor_resolution": "1920x1080",
            "upload_mbps": 100,
            "camera_type": "usb_1080p",
            "mic_type": "xlr_interface",
        }
        plan = {
            "channel_name": "ProGamerRU",
            "formats": ["games_aaa", "just_chatting"],
            "platform": "kick",
            "has_platform_account": True,
            "want_donations": False,
            "has_donation_account": False,
            "donation_service": "none",
            "want_chat_overlay": False,
            "camera_shape": "chromakey",
            "camera_corner": "bottom_left",
            "separate_music_audio": True,
            "include_starting_screen": True,
            "include_brb_screen": False,
            "include_ending_screen": False,
        }
        res = analyze_hardware(hw)
        self.assertEqual(res["tier"], "strong")
        self.assertEqual(res["encoder_recommendation"]["obs_encoder_id"], "obs_nvenc_h264_tex")
        self.assertEqual(res["encoder_recommendation"]["fps"], 60)
        fmt_map = {f["id"]: f["status"] for f in res["formats_assessment"]}
        self.assertEqual(fmt_map["games_aaa"], "recommended")

        zf, parser, service_obj, encoder_obj, scene_obj, guide_html, _ = self._audit_bundle(
            hw, plan, expected_os="windows", expect_camera=True, expect_echo_ref=False
        )
        with zf:
            self.assertEqual(parser["AdvOut"]["Encoder"], "obs_nvenc_h264_tex")
            self.assertEqual(parser["Video"]["FPSCommon"], "60")
            self.assertEqual(service_obj["type"], "rtmp_custom")
            self.assertEqual(encoder_obj["preset2"], "p5")
            self.assertIn("имени администратора", guide_html)
            self.assertIn("Ctrl + Shift + 1", guide_html)
            used_ids = _collect_source_ids(scene_obj)
            self.assertIn("game_capture", used_ids)
            self.assertIn("wasapi_process_output_capture", used_ids)
            cam_src = next(s for s in scene_obj["sources"] if s["id"] == "dshow_input")
            self.assertEqual(cam_src["filters"][0]["versioned_id"], "chroma_key_filter_v2")

    def test_windows_weak_igpu_no_camera(self) -> None:
        hw = {
            "os": "windows",
            "preset_id": "win_igpu_laptop",
            "cpu_tier": "entry",
            "gpu_type": "integrated",
            "ram_gb": 8,
            "monitors_count": 1,
            "monitor_resolution": "1366x768",
            "upload_mbps": 5,
            "camera_type": "none",
            "mic_type": "builtin",
        }
        plan = {
            "channel_name": "CleanAudio",
            "formats": ["screen_creative"],
            "platform": "vkplay",
            "has_platform_account": False,
            "want_donations": True,
            "has_donation_account": True,
            "donation_service": "echo",
            "donation_widget_url": "https://echoplay.ru/w/custom-alert",
            "want_chat_overlay": True,
            "chat_position": "bottom_right",
            "chat_widget_url": "https://example.com/chat",
            "camera_shape": "rounded",
            "camera_corner": "bottom_right",
            "separate_music_audio": False,
            "include_starting_screen": False,
            "include_brb_screen": False,
            "include_ending_screen": False,
        }
        res = analyze_hardware(hw)
        self.assertEqual(res["tier"], "entry")
        self.assertEqual(res["encoder_recommendation"]["obs_encoder_id"], "obs_x264")
        self.assertEqual(res["encoder_recommendation"]["resolution"], "1280x720")
        self.assertEqual(res["encoder_recommendation"]["fps"], 30)
        # Strict conservative upload cap: 5 * 650 = 3250
        self.assertLessEqual(res["encoder_recommendation"]["bitrate_kbps"], 5 * 650)

        zf, parser, service_obj, encoder_obj, scene_obj, guide_html, _ = self._audit_bundle(
            hw, plan, expected_os="windows", expect_camera=False, expect_echo_ref=True
        )
        with zf:
            self.assertEqual(parser["Video"]["OutputCX"], "1280")
            self.assertEqual(parser["Video"]["OutputCY"], "720")
            self.assertEqual(encoder_obj["preset"], "ultrafast")
            self.assertIn("vkvideo", guide_html)
            self.assertIn("ovsu.mycdn.me", service_obj["settings"]["server"])
            # Custom donation URL embedded
            don_src = next(s for s in scene_obj["sources"] if "Донаты" in s["name"])
            self.assertEqual(don_src["settings"]["url"], "https://echoplay.ru/w/custom-alert")
            self.assertIn("без слоя камеры", guide_html.replace("\u00a0", " "))

    def test_linux_telegram_and_amd_intel_encoders(self) -> None:
        # Windows AMD & Intel encoders quick check
        amd_res = analyze_hardware({"os": "windows", "gpu_type": "amd_rx", "cpu_tier": "mid", "ram_gb": 16, "upload_mbps": 50})
        self.assertEqual(amd_res["encoder_recommendation"]["obs_encoder_id"], "h264_texture_amf")
        qsv_res = analyze_hardware({"os": "windows", "gpu_type": "intel_arc", "cpu_tier": "mid", "ram_gb": 16, "upload_mbps": 50})
        self.assertEqual(qsv_res["encoder_recommendation"]["obs_encoder_id"], "obs_qsv11_v2")

        hw_linux = {
            "os": "linux",
            "preset_id": "custom",
            "cpu_tier": "strong",
            "gpu_type": "amd_rx",
            "ram_gb": 32,
            "monitors_count": 2,
            "monitor_resolution": "2560x1440",
            "upload_mbps": 80,
            "camera_type": "usb_4k",
            "mic_type": "headset",
        }
        plan_linux = {
            "channel_name": "LinuxDev",
            "formats": ["games_light", "just_chatting"],
            "platform": "telegram",
            "has_platform_account": True,
            "want_donations": False,
            "want_chat_overlay": False,
            "camera_shape": "rect",
            "camera_corner": "bottom_right",
            "separate_music_audio": False,
            "include_starting_screen": False,
            "include_brb_screen": False,
            "include_ending_screen": False,
        }
        zf, parser, service_obj, _, scene_obj, guide_html, _ = self._audit_bundle(
            hw_linux, plan_linux, expected_os="linux", expect_camera=True, expect_echo_ref=False
        )
        with zf:
            self.assertEqual(parser["AdvOut"]["Encoder"], "ffmpeg_vaapi_tex")
            self.assertIn("rtmp.t.me", service_obj["settings"]["server"])
            self.assertIn("PipeWire", guide_html)
            used_ids = _collect_source_ids(scene_obj)
            self.assertIn("v4l2_input", used_ids)
            self.assertIn("pipewire-screen-capture-source", used_ids)

    def test_pure_python_png_fallback_and_xss_safety(self) -> None:
        hw = {"os": "windows", "camera_type": "builtin"}
        plan = {
            "channel_name": "<script>alert(1)</script>",
            "include_starting_screen": True,
            "include_brb_screen": True,
            "include_ending_screen": True,
        }
        assets = generate_assets(hw, plan, use_pil=False)
        self.assertEqual(
            set(assets.keys()),
            {
                "assets/cam_mask_rounded.png",
                "assets/cam_mask_circle.png",
                "assets/screen_starting.png",
                "assets/screen_brb.png",
                "assets/screen_ending.png",
            },
        )
        for path, raw in assets.items():
            w, h = _png_dimensions(raw)
            expected = (1080, 1080) if "circle" in path else (1920, 1080)
            self.assertEqual((w, h), expected, f"Bad pure-Python PNG dims for {path}")

        guide_html = render_guide_html(hw, plan, self.env_cfg)
        self.assertNotIn("<script>alert(1)</script>", guide_html)
        self.assertIn("&lt;script&gt;alert(1)&lt;/script&gt;", guide_html)
        self.assertEqual(safe_slug("Шумный Стрим!"), "Shumnyy_Strim")


if __name__ == "__main__":
    unittest.main()
