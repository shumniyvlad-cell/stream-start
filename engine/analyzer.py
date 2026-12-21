"""Hardware capability analyzer, encoder selector, and microphone DSP chain calculator."""

from __future__ import annotations

from typing import Any

from .catalog import (
    FORMATS_BY_ID,
    MIC_BY_ID,
    OS_BY_ID,
    PLATFORMS_BY_ID,
    normalize_hardware,
)


def get_mic_filter_chain(mic_type: str) -> list[dict[str, Any]]:
    """Return ordered OBS audio filter definitions tuned to the user's microphone type."""
    profiles: dict[str, dict[str, Any]] = {
        "builtin": {
            "gate_close": -36.0,
            "gate_open": -28.0,
            "comp_ratio": 4.0,
            "comp_threshold": -22.0,
            "comp_gain": 5.0,
            "note": "более строгий гейт и шумодав от гула ноутбука",
        },
        "headset": {
            "gate_close": -37.0,
            "gate_open": -29.0,
            "comp_ratio": 3.8,
            "comp_threshold": -20.0,
            "comp_gain": 4.5,
            "note": "убираем дыхание и шум провода гарнитуры",
        },
        "usb_condenser": {
            "gate_close": -40.0,
            "gate_open": -32.0,
            "comp_ratio": 3.5,
            "comp_threshold": -19.0,
            "comp_gain": 4.0,
            "note": "сбалансированная отсечка клавиатуры и комнаты",
        },
        "usb_dynamic": {
            "gate_close": -44.0,
            "gate_open": -36.0,
            "comp_ratio": 3.2,
            "comp_threshold": -18.0,
            "comp_gain": 4.5,
            "note": "мягкий гейт и плотная компрессия под близкий голос",
        },
        "xlr_interface": {
            "gate_close": -46.0,
            "gate_open": -38.0,
            "comp_ratio": 3.0,
            "comp_threshold": -18.0,
            "comp_gain": 3.0,
            "note": "деликатная студийная обработка с живой динамикой",
        },
    }
    cfg = profiles.get(mic_type, profiles["usb_condenser"])

    return [
        {
            "id": "noise_suppress_filter",
            "versioned_id": "noise_suppress_filter_v2",
            "name": "1. Шумодав (RNNoise)",
            "summary": "Убирает гул вентиляторов, фон комнаты и щелчки клавиатуры.",
            "params": {
                "method": "rnnoise",
                "suppress_level": -30,
            },
        },
        {
            "id": "noise_gate_filter",
            "versioned_id": "noise_gate_filter",
            "name": "2. Шумовой гейт",
            "summary": (
                f"Глушит микрофон в паузах (закрытие {cfg['gate_close']:.0f} дБ, "
                f"открытие {cfg['gate_open']:.0f} дБ: {cfg['note']})."
            ),
            "params": {
                "close_threshold": cfg["gate_close"],
                "open_threshold": cfg["gate_open"],
                "attack_time": 20,
                "hold_time": 180,
                "release_time": 180,
            },
        },
        {
            "id": "compressor_filter",
            "versioned_id": "compressor_filter",
            "name": "3. Компрессор голоса",
            "summary": (
                f"Выравнивает тихие и громкие фразы (ratio {cfg['comp_ratio']}:1, "
                f"порог {cfg['comp_threshold']:.0f} дБ, усиление +{cfg['comp_gain']:.1f} дБ)."
            ),
            "params": {
                "ratio": cfg["comp_ratio"],
                "threshold": cfg["comp_threshold"],
                "attack_time": 8,
                "release_time": 80,
                "output_gain": cfg["comp_gain"],
                "sidechain_source": "none",
            },
        },
        {
            "id": "limiter_filter",
            "versioned_id": "limiter_filter",
            "name": "4. Лимитер (-1.5 дБ)",
            "summary": "Не даёт голосу уйти в хрип и перегруз, если ты громко засмеялся.",
            "params": {
                "threshold": -1.5,
                "release_time": 60,
            },
        },
    ]


def _determine_tier(hw: dict[str, Any]) -> str:
    os_val = hw["os"]
    cpu = hw["cpu_tier"]
    gpu = hw["gpu_type"]
    ram = hw["ram_gb"]

    if os_val == "macos_apple_silicon":
        if cpu == "apple_m4_pro" and ram >= 16:
            return "pro"
        if cpu in ("apple_m2_m3", "apple_m4_pro") and ram >= 16:
            return "strong"
        return "mid"

    if gpu == "nvidia_rtx":
        if cpu == "strong" and ram >= 32:
            return "pro"
        if ram >= 16 and cpu in ("mid", "strong"):
            return "strong"
        return "mid"

    if gpu in ("amd_rx", "intel_arc"):
        if cpu == "strong" and ram >= 32:
            return "pro"
        if ram >= 16 and cpu in ("mid", "strong"):
            return "strong"
        return "mid"

    if gpu == "nvidia_gtx":
        return "mid"

    # Integrated graphics (Windows / Linux / Intel Mac)
    if cpu == "strong" and ram >= 16:
        return "mid"
    return "entry"


def _pick_encoder_core(hw: dict[str, Any]) -> dict[str, Any]:
    os_val = hw["os"]
    cpu = hw["cpu_tier"]
    gpu = hw["gpu_type"]

    if os_val == "macos_apple_silicon":
        return {
            "obs_encoder_id": "com.apple.videotoolbox.videoencoder.ave.avc",
            "human_name": "Apple VT H.264 Hardware Encoder",
            "audio_encoder_id": "CoreAudio_AAC",
            "encoder_preset": "hardware",
            "preset_note": (
                "Видео кодирует отдельный аппаратный блок чипа Apple Silicon, "
                "система остаётся тихой и отзывчивой."
            ),
            "is_hardware": True,
        }

    if os_val == "macos_intel":
        if gpu == "integrated" and cpu == "entry":
            return {
                "obs_encoder_id": "obs_x264",
                "human_name": "x264 (программный, лёгкий пресет)",
                "audio_encoder_id": "CoreAudio_AAC",
                "encoder_preset": "ultrafast",
                "preset_note": (
                    "На старом Intel Mac без отдельной видеокарты x264 ultrafast в 720p "
                    "даёт самый стабильный поток без зависаний."
                ),
                "is_hardware": False,
            }
        return {
            "obs_encoder_id": "com.apple.videotoolbox.videoencoder.h264.gva",
            "human_name": "Apple VT H.264 Hardware Encoder (Intel Mac)",
            "audio_encoder_id": "CoreAudio_AAC",
            "encoder_preset": "hardware",
            "preset_note": (
                "Аппаратное кодирование VideoToolbox разгружает процессор Intel Mac."
            ),
            "is_hardware": True,
        }

    if os_val == "windows":
        if gpu == "nvidia_rtx":
            return {
                "obs_encoder_id": "obs_nvenc_h264_tex",
                "human_name": "NVIDIA NVENC H.264 (RTX)",
                "audio_encoder_id": "ffmpeg_aac",
                "encoder_preset": "p5",
                "preset_note": (
                    "Отдельный чип NVENC на видеокарте RTX (пресет P5, Look-ahead выкл) "
                    "держит чёткую картинку без падения FPS в играх."
                ),
                "is_hardware": True,
            }
        if gpu == "nvidia_gtx":
            return {
                "obs_encoder_id": "obs_nvenc_h264_tex",
                "human_name": "NVIDIA NVENC H.264 (GTX)",
                "audio_encoder_id": "ffmpeg_aac",
                "encoder_preset": "p4",
                "preset_note": (
                    "Аппаратный кодировщик NVENC (пресет P4) снимает нагрузку с процессора "
                    "и держит стабильный поток."
                ),
                "is_hardware": True,
            }
        if gpu == "amd_rx":
            return {
                "obs_encoder_id": "h264_texture_amf",
                "human_name": "AMD HW H.264 (AMF)",
                "audio_encoder_id": "ffmpeg_aac",
                "encoder_preset": "balanced",
                "preset_note": (
                    "Аппаратный кодировщик AMD AMF (профиль Balanced) оставляет процессор "
                    "свободным под игры и браузер."
                ),
                "is_hardware": True,
            }
        if gpu == "intel_arc":
            return {
                "obs_encoder_id": "obs_qsv11_v2",
                "human_name": "Intel QuickSync H.264 (QSV)",
                "audio_encoder_id": "ffmpeg_aac",
                "encoder_preset": "TU4",
                "preset_note": (
                    "Аппаратный блок Intel QuickSync даёт ровный поток с минимальной "
                    "нагрузкой на процессор."
                ),
                "is_hardware": True,
            }
        # Windows integrated GPU -> x264
        preset = "ultrafast" if cpu == "entry" else "veryfast"
        return {
            "obs_encoder_id": "obs_x264",
            "human_name": f"x264 ({preset}, программный)",
            "audio_encoder_id": "ffmpeg_aac",
            "encoder_preset": preset,
            "preset_note": (
                f"Без отдельной видеокарты включаем x264 ({preset}) и 720p 30 FPS, "
                "чтобы ноутбук справлялся без перегрева и пропуска кадров."
            ),
            "is_hardware": False,
        }

    # Linux
    if gpu in ("nvidia_rtx", "nvidia_gtx"):
        preset = "p5" if gpu == "nvidia_rtx" else "p4"
        return {
            "obs_encoder_id": "ffmpeg_nvenc",
            "human_name": "NVIDIA NVENC H.264 (Linux)",
            "audio_encoder_id": "ffmpeg_aac",
            "encoder_preset": preset,
            "preset_note": "Аппаратное кодирование NVENC под Linux разгружает CPU.",
            "is_hardware": True,
        }
    if gpu in ("amd_rx", "intel_arc"):
        return {
            "obs_encoder_id": "ffmpeg_vaapi_tex",
            "human_name": "VAAPI H.264 Hardware (Linux)",
            "audio_encoder_id": "ffmpeg_aac",
            "encoder_preset": "vaapi",
            "preset_note": "Аппаратное кодирование VAAPI через видеокарту на Linux.",
            "is_hardware": True,
        }
    preset = "ultrafast" if cpu == "entry" else "veryfast"
    return {
        "obs_encoder_id": "obs_x264",
        "human_name": f"x264 ({preset}, программный)",
        "audio_encoder_id": "ffmpeg_aac",
        "encoder_preset": preset,
        "preset_note": f"Универсальный x264 ({preset}) работает на любом дистрибутиве Linux.",
        "is_hardware": False,
    }


def compute_encoder_recommendation(
    hardware: dict[str, Any],
    platform: str | None = None,
    formats: list[str] | None = None,
) -> dict[str, Any]:
    """Compute safe, accurate OBS encoder settings for the given hardware and platform."""
    hw = normalize_hardware(hardware)
    tier = _determine_tier(hw)
    core = _pick_encoder_core(hw)
    upload = hw["upload_mbps"]
    gpu = hw["gpu_type"]
    os_val = hw["os"]
    ram = hw["ram_gb"]

    platform_cap = 6000
    if platform and platform in PLATFORMS_BY_ID:
        platform_cap = int(PLATFORMS_BY_ID[platform]["max_bitrate_kbps"])

    # Determine output resolution and FPS
    if tier == "entry":
        resolution = "1280x720"
        fps = 30
    elif tier == "mid":
        if gpu == "integrated" and hw["cpu_tier"] != "strong":
            resolution = "1280x720"
            fps = 30
        elif upload < 8:
            resolution = "1280x720"
            fps = 30
        else:
            resolution = "1920x1080"
            fps = 30
    else:
        # strong / pro
        if upload < 7:
            resolution = "1280x720"
            fps = 30
        elif upload < 11:
            resolution = "1920x1080"
            fps = 30
        else:
            resolution = "1920x1080"
            # On macOS M2/M3 16GB for pure talking/movies, 60 FPS is fine; for games too
            fps = 60

    # If user explicitly picked AAA games on weak/entry or 8GB RAM system, keep lightweight fallback
    if formats and "games_aaa" in formats and (tier == "entry" or (ram <= 8 and gpu != "nvidia_rtx")):
        resolution = "1280x720"
        fps = 30

    # Conservative bitrate cap: never exceed upload_mbps * 650 or platform_cap
    if resolution == "1280x720" and fps <= 30:
        res_target = 3000
    elif resolution == "1280x720":
        res_target = 4500
    elif fps <= 30:
        res_target = 5200 if os_val == "macos_apple_silicon" else 5000
    else:
        res_target = 6000 if platform_cap <= 6000 else min(7500, platform_cap)

    upload_cap = int(upload * 650)
    raw_bitrate = min(upload_cap, platform_cap, res_target)
    bitrate_kbps = (raw_bitrate // 100) * 100
    if bitrate_kbps < 1200:
        bitrate_kbps = max(800, (upload_cap // 100) * 100)
    # Guarantee strict upload & platform cap invariant
    bitrate_kbps = min(bitrate_kbps, upload_cap, platform_cap)
    if bitrate_kbps < 500:
        bitrate_kbps = max(400, upload_cap)

    audio_bitrate_kbps = 128 if upload < 6 else 160

    return {
        "obs_encoder_id": core["obs_encoder_id"],
        "human_name": core["human_name"],
        "audio_encoder_id": core["audio_encoder_id"],
        "resolution": resolution,
        "base_canvas": "1920x1080",
        "fps": fps,
        "bitrate_kbps": int(bitrate_kbps),
        "audio_bitrate_kbps": audio_bitrate_kbps,
        "rate_control": "CBR",
        "keyint_sec": 2,
        "encoder_preset": core["encoder_preset"],
        "preset_note": core["preset_note"],
    }


def _status_label(status: str) -> str:
    return {
        "recommended": "Потянет отлично",
        "possible_with_limits": "С ограничениями",
        "not_recommended": "Тяжело для этой системы",
    }[status]


def _assess_formats(hw: dict[str, Any], tier: str, enc: dict[str, Any]) -> list[dict[str, Any]]:
    os_val = hw["os"]
    gpu = hw["gpu_type"]
    ram = hw["ram_gb"]
    cpu = hw["cpu_tier"]
    res_short = "1080p" if enc["resolution"] == "1920x1080" else "720p"
    base_str = f"{res_short} {enc['fps']} FPS, {enc['bitrate_kbps']} кбит/с"

    assessments: list[dict[str, Any]] = []

    # 1. Just Chatting
    jc_status = "recommended"
    if tier == "entry":
        jc_reason = (
            "Камера, голос и виджеты требуют минимум ресурсов: "
            "даже базовый ноутбук спокойно вытянет такой эфир в 720p 30 FPS."
        )
    elif os_val == "macos_apple_silicon":
        jc_reason = (
            "Аппаратный VideoToolbox на Apple Silicon ведёт болталку легко: "
            "картинка ровная, нагрузка минимальная."
        )
    else:
        jc_reason = "Система с большим запасом тянет камеру, микрофон с фильтрами, чат и донаты."
    assessments.append({
        "id": "just_chatting",
        "title": FORMATS_BY_ID["just_chatting"]["title"],
        "description": FORMATS_BY_ID["just_chatting"]["short_desc"],
        "status": jc_status,
        "status_label": _status_label(jc_status),
        "reason": jc_reason,
        "suggested_settings": base_str,
    })

    # 2. Movies & React
    if tier == "entry" and ram <= 8:
        mr_status = "possible_with_limits"
        mr_reason = (
            "Потянет в 720p 30 FPS, если закрыть лишние вкладки браузера: "
            "8 ГБ памяти быстро забиваются плеером и OBS вместе."
        )
        mr_settings = f"720p 30 FPS, {min(enc['bitrate_kbps'], 3000)} кбит/с, закрыть лишние вкладки"
    else:
        mr_status = "recommended"
        if os_val == "macos_apple_silicon" and ram <= 8:
            mr_reason = (
                "Фильмы и YouTube в 1080p 30 FPS идут плавно через аппаратное кодирование; "
                "просто держи открытым один браузер с нужной вкладкой."
            )
        else:
            mr_reason = (
                "Захват окна плеера или браузера даёт минимальную нагрузку, "
                "стрим пойдёт ровно без рассинхрона звука."
            )
        mr_settings = f"{res_short} 30 FPS, {min(enc['bitrate_kbps'], 5200)} кбит/с"
    assessments.append({
        "id": "movies_react",
        "title": FORMATS_BY_ID["movies_react"]["title"],
        "description": FORMATS_BY_ID["movies_react"]["short_desc"],
        "status": mr_status,
        "status_label": _status_label(mr_status),
        "reason": mr_reason,
        "suggested_settings": mr_settings,
    })

    # 3. Screen & Creative
    if tier == "entry" and ram <= 8:
        sc_status = "possible_with_limits"
        sc_reason = (
            "Презентации, браузер и лёгкие программы пойдут в 720p 30 FPS, "
            "тяжёлый монтаж или 3D-редакторы одновременно с OBS будут подтормаживать."
        )
        sc_settings = f"720p 30 FPS, {min(enc['bitrate_kbps'], 3000)} кбит/с"
    else:
        sc_status = "recommended"
        if ram <= 8:
            sc_reason = (
                "Показ экрана и рабочего софта работает стабильно. "
                "При 8 ГБ памяти закрывай лишние программы перед эфиром."
            )
        else:
            sc_reason = "Захват экрана и рабочих программ идёт плавно, текст и интерфейс остаются чёткими."
        sc_settings = f"{res_short} 30 FPS, {min(enc['bitrate_kbps'], 5500)} кбит/с"
    assessments.append({
        "id": "screen_creative",
        "title": FORMATS_BY_ID["screen_creative"]["title"],
        "description": FORMATS_BY_ID["screen_creative"]["short_desc"],
        "status": sc_status,
        "status_label": _status_label(sc_status),
        "reason": sc_reason,
        "suggested_settings": sc_settings,
    })

    # 4. Light Games
    if gpu in ("nvidia_rtx", "nvidia_gtx", "amd_rx", "intel_arc"):
        gl_status = "recommended"
        gl_reason = (
            "Отдельная видеокарта берёт кодирование на себя, "
            "онлайн-игры и инди идут ровно без просадок."
        )
        gl_settings = base_str
    elif os_val == "macos_apple_silicon" and ram >= 16:
        gl_status = "recommended"
        gl_reason = (
            "16 ГБ памяти и аппаратный VideoToolbox спокойно вытягивают нативные лёгкие игры "
            "в 1080p."
        )
        gl_settings = base_str
    elif os_val == "macos_apple_silicon":
        gl_status = "possible_with_limits"
        gl_reason = (
            "На Mac с 8 ГБ общей памяти лёгкие игры пойдут в 720p или 1080p 30 FPS "
            "на средних настройках, следи за свободным ОЗУ."
        )
        gl_settings = f"720p–1080p 30 FPS, {min(enc['bitrate_kbps'], 4500)} кбит/с"
    elif gpu == "integrated" and cpu == "strong" and ram >= 16:
        gl_status = "possible_with_limits"
        gl_reason = (
            "Сильный процессор вытянет лёгкие 2D/инди-игры в 720p 30 FPS, "
            "в 3D-играх возможны просадки FPS без отдельной видеокарты."
        )
        gl_settings = f"720p 30 FPS, {min(enc['bitrate_kbps'], 3000)} кбит/с"
    else:
        gl_status = "not_recommended"
        gl_reason = (
            "Встроенной графике и программному кодированию x264 тяжело одновременно "
            "рендерить игру и отдавать поток: возможны лаги и пропуск кадров."
        )
        gl_settings = f"Лёгкий fallback: 720p 30 FPS, {min(enc['bitrate_kbps'], 2800)} кбит/с"
    assessments.append({
        "id": "games_light",
        "title": FORMATS_BY_ID["games_light"]["title"],
        "description": FORMATS_BY_ID["games_light"]["short_desc"],
        "status": gl_status,
        "status_label": _status_label(gl_status),
        "reason": gl_reason,
        "suggested_settings": gl_settings,
    })

    # 5. AAA Games
    if gpu == "nvidia_rtx" and ram >= 16 and cpu in ("mid", "strong"):
        aaa_status = "recommended"
        aaa_reason = (
            "Видеокарта RTX с NVENC и 16+ ГБ памяти созданы под тяжёлые 3D-игры: "
            "поток идёт в 1080p 60 FPS без сильной потери кадров."
        )
        aaa_settings = base_str
    elif gpu in ("amd_rx", "intel_arc") and ram >= 16 and cpu in ("mid", "strong"):
        aaa_status = "recommended"
        aaa_reason = (
            "Аппаратный кодировщик видеокарты и 16+ ГБ памяти уверенно держат современные игры "
            "в Full HD."
        )
        aaa_settings = base_str
    elif gpu in ("nvidia_gtx", "nvidia_rtx", "amd_rx", "intel_arc"):
        aaa_status = "possible_with_limits"
        aaa_reason = (
            "Стрим тяжёлых игр возможен в 1080p 30 FPS или 720p 60 FPS "
            "при средних настройках графики и ограничении FPS в игре."
        )
        aaa_settings = f"1080p 30 FPS или 720p 60 FPS, {min(enc['bitrate_kbps'], 5000)} кбит/с"
    elif os_val == "macos_apple_silicon" and ram >= 16 and cpu in ("apple_m2_m3", "apple_m4_pro"):
        aaa_status = "possible_with_limits"
        aaa_reason = (
            "Мощности чипа хватит для 1080p 30 FPS или стрима с консоли через карту захвата, "
            "но часть Windows-новинок на macOS просто отсутствует."
        )
        aaa_settings = f"1080p 30 FPS, {min(enc['bitrate_kbps'], 5000)} кбит/с"
    else:
        aaa_status = "not_recommended"
        if os_val == "macos_apple_silicon" and ram <= 8:
            aaa_reason = (
                "8 ГБ общей памяти на Mac M1 и встроенная графика быстро упрутся в лимит "
                "при запуске тяжёлых 3D-игр вместе с OBS."
            )
        else:
            aaa_reason = (
                "Для современных тяжёлых 3D-игр со стримом нужна отдельная видеокарта "
                "и от 16 ГБ оперативной памяти."
            )
        aaa_settings = f"Лёгкий fallback: 720p 30 FPS, {min(enc['bitrate_kbps'], 2800)} кбит/с"
    assessments.append({
        "id": "games_aaa",
        "title": FORMATS_BY_ID["games_aaa"]["title"],
        "description": FORMATS_BY_ID["games_aaa"]["short_desc"],
        "status": aaa_status,
        "status_label": _status_label(aaa_status),
        "reason": aaa_reason,
        "suggested_settings": aaa_settings,
    })

    return assessments


def analyze_hardware(
    hardware: dict[str, Any],
    platform: str | None = None,
) -> dict[str, Any]:
    """Analyze user hardware and return verdicts, warnings, encoder settings, and format matrix."""
    hw = normalize_hardware(hardware)
    tier = _determine_tier(hw)
    enc = compute_encoder_recommendation(hw, platform=platform)
    mic_chain = get_mic_filter_chain(hw["mic_type"])
    formats_assessment = _assess_formats(hw, tier, enc)

    tier_labels = {
        "entry": "Базовый старт",
        "mid": "Уверенный старт",
        "strong": "Сильная система",
        "pro": "Профессиональный запас",
    }

    res_label = "1080p" if enc["resolution"] == "1920x1080" else "720p"
    os_label = OS_BY_ID[hw["os"]]["label"]

    if tier == "pro":
        headline = f"Отличный комп для стримов: {res_label} {enc['fps']} FPS без компромиссов"
        summary = (
            f"Система на {os_label} с запасом тянет игры, болталки, реакции и рабочие эфиры. "
            f"Настроим аппаратный {enc['human_name']} на {enc['bitrate_kbps']} кбит/с."
        )
    elif tier == "strong":
        headline = f"Сильная база для стримов: комфортные {res_label} {enc['fps']} FPS"
        summary = (
            f"Компьютер на {os_label} спокойно потянет выбранные форматы. "
            f"Кодирование пойдёт через {enc['human_name']} ({enc['bitrate_kbps']} кбит/с)."
        )
    elif tier == "mid":
        headline = f"Хороший старт: стабильный эфир в {res_label} {enc['fps']} FPS"
        summary = (
            f"На {os_label} оптимальный режим для ровной картинки без лагов: "
            f"{res_label} {enc['fps']} FPS, кодировщик {enc['human_name']}, {enc['bitrate_kbps']} кбит/с."
        )
    else:
        headline = f"Можно стартовать уже сегодня в лёгком режиме {res_label} {enc['fps']} FPS"
        summary = (
            f"Для этого устройства на {os_label} подберём бережный профиль "
            f"({enc['human_name']}, {enc['bitrate_kbps']} кбит/с): болталка, видео и экран пойдут ровно."
        )

    warnings: list[str] = []
    if hw["ram_gb"] <= 8:
        warnings.append(
            "У тебя 8 ГБ оперативной памяти: перед выходом в эфир закрывай лишние вкладки браузера, "
            "Telegram Desktop с десятком чатов и тяжёлые фоновые программы."
        )
    if hw["upload_mbps"] < 10:
        warnings.append(
            f"Скорость отдачи {hw['upload_mbps']} Мбит/с довольно скромная, поэтому битрейт "
            f"аккуратно ограничен до {enc['bitrate_kbps']} кбит/с. Если есть возможность, "
            "подключи интернет по кабелю вместо Wi-Fi."
        )
    if hw["camera_type"] == "none":
        warnings.append(
            "Ты выбрал старт без камеры: соберём чистые сцены без слоя вебки, "
            "камеру всегда сможешь добавить позже."
        )
    if hw["camera_type"] == "iphone_continuity" and hw["os"] not in (
        "macos_apple_silicon",
        "macos_intel",
    ):
        warnings.append(
            "Штатная Continuity Camera для iPhone работает на macOS. На твоей ОС телефон "
            "подключается через бесплатные Camo или DroidCam, шаг добавим в инструкцию."
        )
    if hw["os"] in ("macos_apple_silicon", "macos_intel"):
        warnings.append(
            "После первого запуска OBS macOS запросит разрешения на «Запись экрана», «Камеру» "
            "и «Микрофон» в Системных настройках. Это делается один раз за минуту."
        )
    if hw["os"] == "windows" and hw["gpu_type"] == "integrated":
        warnings.append(
            "Отдельной видеокарты нет, поэтому выставляем 720p 30 FPS (x264): "
            "картинка останется чёткой, а ноутбук избежит перегрева."
        )

    if hw["monitors_count"] == 1:
        monitor_tip = (
            "У тебя 1 монитор: удобнее всего открыть чат зрителей на телефоне рядом с экраном "
            "и включить виджет чата в OBS. В играх ставь режим «Окно без рамки», чтобы быстро "
            "переключаться клавишами."
        )
    else:
        monitor_tip = (
            f"У тебя {hw['monitors_count']} монитора: держи игру, фильм или рабочее окно "
            "на главном экране, а OBS, чат зрителей и ленту донатов вынеси на второй."
        )

    return {
        "tier": tier,
        "tier_label": tier_labels[tier],
        "headline": headline,
        "summary": summary,
        "warnings": warnings,
        "monitor_tip": monitor_tip,
        "encoder_recommendation": enc,
        "mic_chain_summary": mic_chain,
        "mic_label": MIC_BY_ID[hw["mic_type"]]["label"],
        "formats_assessment": formats_assessment,
        "normalized_hardware": hw,
    }
