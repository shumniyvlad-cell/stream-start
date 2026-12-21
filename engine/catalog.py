"""Catalog of hardware presets, options, platforms, formats, and normalization helpers."""

from __future__ import annotations

import re
from typing import Any

DEFAULT_ENV_CFG: dict[str, Any] = {
    "echo_ref_url": "https://echoplay.ru/?ref=SHUMNIIV",
    "price_rub": 1490,
}

_CYRILLIC_MAP: dict[str, str] = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "e",
    "ж": "zh", "з": "z", "и": "i", "й": "y", "к": "k", "л": "l", "м": "m",
    "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u",
    "ф": "f", "х": "h", "ц": "ts", "ч": "ch", "ш": "sh", "щ": "sch",
    "ъ": "", "ы": "y", "ь": "", "э": "e", "ю": "yu", "я": "ya",
}

VALID_OS = ("macos_apple_silicon", "macos_intel", "windows", "linux")
VALID_PRESETS = (
    "custom",
    "mac_m1_8",
    "mac_m2_16",
    "win_rtx_mid",
    "win_gtx_entry",
    "win_igpu_laptop",
)
VALID_CPU_TIERS = ("entry", "mid", "strong", "apple_m1", "apple_m2_m3", "apple_m4_pro")
VALID_GPU_TYPES = (
    "apple_silicon",
    "nvidia_rtx",
    "nvidia_gtx",
    "amd_rx",
    "intel_arc",
    "integrated",
)
VALID_MONITOR_RESOLUTIONS = (
    "1920x1080",
    "2560x1440",
    "2560x1600",
    "3840x2160",
    "1366x768",
)
VALID_CAMERA_TYPES = (
    "none",
    "builtin",
    "usb_1080p",
    "usb_4k",
    "iphone_continuity",
    "dslr_capture",
)
VALID_MIC_TYPES = (
    "builtin",
    "headset",
    "usb_condenser",
    "usb_dynamic",
    "xlr_interface",
)
VALID_FORMATS = (
    "just_chatting",
    "movies_react",
    "games_light",
    "games_aaa",
    "screen_creative",
)
VALID_PLATFORMS = ("twitch", "kick", "youtube", "vkplay", "telegram")
VALID_DONATION_SERVICES = ("echo", "donationalerts", "none")
VALID_CHAT_POSITIONS = ("bottom_left", "bottom_right", "top_right")
VALID_CAMERA_SHAPES = ("rounded", "circle", "rect", "chromakey")
VALID_CAMERA_CORNERS = ("bottom_right", "bottom_left", "top_right")


PRESETS: list[dict[str, Any]] = [
    {
        "id": "mac_m1_8",
        "title": "MacBook Air M1 (8 ГБ)",
        "subtitle": "Базовый Mac на Apple Silicon, 1 экран, встроенная камера",
        "badge": "macOS",
        "hardware": {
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
        },
    },
    {
        "id": "mac_m2_16",
        "title": "MacBook Pro M2 / M3 (16 ГБ)",
        "subtitle": "Запас памяти под браузер, сцены, видео и работу",
        "badge": "macOS",
        "hardware": {
            "os": "macos_apple_silicon",
            "preset_id": "mac_m2_16",
            "cpu_tier": "apple_m2_m3",
            "gpu_type": "apple_silicon",
            "gpu_model": "Apple M2 / M3",
            "ram_gb": 16,
            "monitors_count": 1,
            "monitor_resolution": "2560x1600",
            "upload_mbps": 100,
            "camera_type": "iphone_continuity",
            "mic_type": "usb_dynamic",
        },
    },
    {
        "id": "win_rtx_mid",
        "title": "ПК с RTX 3060 / 4060",
        "subtitle": "Игровой ПК на Windows, 16 ГБ ОЗУ, 2 монитора",
        "badge": "Windows",
        "hardware": {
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
            "mic_type": "usb_dynamic",
        },
    },
    {
        "id": "win_gtx_entry",
        "title": "ПК с GTX 1650 / 1660",
        "subtitle": "Домашний ПК на Windows с отдельной картой GTX",
        "badge": "Windows",
        "hardware": {
            "os": "windows",
            "preset_id": "win_gtx_entry",
            "cpu_tier": "mid",
            "gpu_type": "nvidia_gtx",
            "gpu_model": "NVIDIA GeForce GTX 1660",
            "ram_gb": 16,
            "monitors_count": 1,
            "monitor_resolution": "1920x1080",
            "upload_mbps": 50,
            "camera_type": "usb_1080p",
            "mic_type": "headset",
        },
    },
    {
        "id": "win_igpu_laptop",
        "title": "Обычный ноутбук Windows",
        "subtitle": "Встроенная графика, 8 ГБ ОЗУ, старт без игровой видеокарты",
        "badge": "Windows",
        "hardware": {
            "os": "windows",
            "preset_id": "win_igpu_laptop",
            "cpu_tier": "entry",
            "gpu_type": "integrated",
            "gpu_model": "Встроенная графика",
            "ram_gb": 8,
            "monitors_count": 1,
            "monitor_resolution": "1920x1080",
            "upload_mbps": 30,
            "camera_type": "builtin",
            "mic_type": "builtin",
        },
    },
]

PRESETS_BY_ID: dict[str, dict[str, Any]] = {p["id"]: p for p in PRESETS}

OS_OPTIONS: list[dict[str, str]] = [
    {
        "id": "windows",
        "label": "Windows 10 / 11",
        "description": "Стандартный ПК или ноутбук на Windows",
    },
    {
        "id": "macos_apple_silicon",
        "label": "macOS (Apple Silicon M1–M4)",
        "description": "MacBook Air / Pro, iMac или Mac mini на чипах M1, M2, M3, M4",
    },
    {
        "id": "macos_intel",
        "label": "macOS (Intel)",
        "description": "Более ранний Mac на процессоре Intel",
    },
    {
        "id": "linux",
        "label": "Linux",
        "description": "Ubuntu, Arch, Fedora и другие дистрибутивы с PipeWire",
    },
]
OS_BY_ID: dict[str, dict[str, str]] = {item["id"]: item for item in OS_OPTIONS}

CPU_OPTIONS: list[dict[str, str]] = [
    {
        "id": "entry",
        "label": "Базовый (Core i3 / Ryzen 3 / Pentium)",
        "description": "Офисный ноутбук или старый ПК, 2–4 ядра",
        "os_hint": "windows,linux,macos_intel",
    },
    {
        "id": "mid",
        "label": "Средний (Core i5 / Ryzen 5)",
        "description": "Современный процессор на 6 ядер, хватает почти для всего",
        "os_hint": "windows,linux,macos_intel",
    },
    {
        "id": "strong",
        "label": "Мощный (Core i7/i9 / Ryzen 7/9)",
        "description": "8 и больше ядер, уверенный запас под тяжёлые задачи",
        "os_hint": "windows,linux,macos_intel",
    },
    {
        "id": "apple_m1",
        "label": "Apple M1",
        "description": "Встроенный аппаратный кодировщик VideoToolbox",
        "os_hint": "macos_apple_silicon",
    },
    {
        "id": "apple_m2_m3",
        "label": "Apple M2 / M3",
        "description": "Ускоренный медиадвижок, тихая и стабильная работа",
        "os_hint": "macos_apple_silicon",
    },
    {
        "id": "apple_m4_pro",
        "label": "Apple M3 Pro / Max или M4",
        "description": "Максимальный запас мощности на macOS",
        "os_hint": "macos_apple_silicon",
    },
]

GPU_OPTIONS: list[dict[str, str]] = [
    {
        "id": "nvidia_rtx",
        "label": "NVIDIA RTX (2060 / 3060 / 4060 и выше)",
        "description": "Отдельный чип NVENC, идеальная картинка без падения FPS",
        "os_hint": "windows,linux",
    },
    {
        "id": "nvidia_gtx",
        "label": "NVIDIA GTX (1050 / 1650 / 1660)",
        "description": "Аппаратное кодирование NVENC, снимает нагрузку с процессора",
        "os_hint": "windows,linux",
    },
    {
        "id": "amd_rx",
        "label": "AMD Radeon RX (5000 / 6000 / 7000)",
        "description": "Аппаратное кодирование AMD AMF",
        "os_hint": "windows,linux,macos_intel",
    },
    {
        "id": "intel_arc",
        "label": "Intel Arc / современная Iris Xe (QuickSync)",
        "description": "Аппаратный блок Intel QuickSync",
        "os_hint": "windows,linux",
    },
    {
        "id": "apple_silicon",
        "label": "Apple Silicon (встроенная в чип M1–M4)",
        "description": "Кодирование через аппаратный Apple VideoToolbox",
        "os_hint": "macos_apple_silicon",
    },
    {
        "id": "integrated",
        "label": "Встроенная графика (без отдельной видеокарты)",
        "description": "Обычный ноутбук или офисный ПК, настраиваем лёгкий режим",
        "os_hint": "windows,linux,macos_intel",
    },
]

RAM_OPTIONS: list[dict[str, Any]] = [
    {"value": 8, "label": "8 ГБ"},
    {"value": 16, "label": "16 ГБ"},
    {"value": 32, "label": "32 ГБ"},
    {"value": 64, "label": "64 ГБ и больше"},
]

MONITOR_COUNT_OPTIONS: list[dict[str, Any]] = [
    {"value": 1, "label": "1 монитор"},
    {"value": 2, "label": "2 монитора"},
    {"value": 3, "label": "3 и больше"},
]

MONITOR_RESOLUTIONS: list[dict[str, str]] = [
    {"id": "1920x1080", "label": "1920x1080 (Full HD)"},
    {"id": "2560x1440", "label": "2560x1440 (2K QHD)"},
    {"id": "2560x1600", "label": "2560x1600 (Retina MacBook)"},
    {"id": "3840x2160", "label": "3840x2160 (4K UHD)"},
    {"id": "1366x768", "label": "1366x768 (HD ноутбук)"},
]

UPLOAD_PRESETS: list[dict[str, Any]] = [
    {"value": 10, "label": "10 Мбит/с", "note": "Хватит для 720p и базового 1080p"},
    {"value": 25, "label": "25 Мбит/с", "note": "Спокойный запас для 1080p 30–60 FPS"},
    {"value": 50, "label": "50 Мбит/с", "note": "Комфортный домашний интернет"},
    {"value": 100, "label": "100 Мбит/с", "note": "Отличный запас без просадок"},
    {"value": 300, "label": "300+ Мбит/с", "note": "Максимальный запас под любой битрейт"},
]

CAMERA_OPTIONS: list[dict[str, str]] = [
    {
        "id": "none",
        "label": "Без камеры",
        "description": "Соберём сцены без слоя вебки, только экран, голос, донаты и чат",
    },
    {
        "id": "builtin",
        "label": "Встроенная камера ноутбука",
        "description": "Стандартная камера MacBook или ноутбука",
    },
    {
        "id": "usb_1080p",
        "label": "USB веб-камера Full HD",
        "description": "Logitech C920, Brio 100, Razer Kiyo и похожие",
    },
    {
        "id": "usb_4k",
        "label": "USB веб-камера 4K",
        "description": "Logitech Brio 4K, Insta360 Link, Elgato Facecam Pro",
    },
    {
        "id": "iphone_continuity",
        "label": "iPhone как веб-камера",
        "description": "На Mac подключается без проводов (Continuity Camera), на Windows через Camo",
    },
    {
        "id": "dslr_capture",
        "label": "Фотоаппарат через карту захвата",
        "description": "Sony / Canon / Fujifilm + Cam Link или HDMI-карта захвата",
    },
]
CAMERA_BY_ID: dict[str, dict[str, str]] = {c["id"]: c for c in CAMERA_OPTIONS}

MIC_OPTIONS: list[dict[str, str]] = [
    {
        "id": "builtin",
        "label": "Встроенный микрофон ноутбука",
        "description": "Поставим более строгий шумодав и гейт, чтобы убрать гул и клавиатуру",
    },
    {
        "id": "headset",
        "label": "Микрофон игровой гарнитуры",
        "description": "Уберём фоновый шум и выровняем громкость голоса",
    },
    {
        "id": "usb_condenser",
        "label": "USB конденсаторный (HyperX, Fifine, Yeti)",
        "description": "Сбалансированная цепочка фильтров от комнатного эха и кликов",
    },
    {
        "id": "usb_dynamic",
        "label": "USB динамический (Shure MV7, Fifine K688, Maono)",
        "description": "Мягкий гейт и тёплая компрессия под плотный голос",
    },
    {
        "id": "xlr_interface",
        "label": "XLR микрофон со звуковой картой",
        "description": "Аккуратная студийная обработка с запасом по динамике",
    },
]
MIC_BY_ID: dict[str, dict[str, str]] = {m["id"]: m for m in MIC_OPTIONS}

PLATFORMS: list[dict[str, Any]] = [
    {
        "id": "twitch",
        "name": "Twitch",
        "short_desc": "Главная площадка для игр, болталок и просмотров",
        "register_url": "https://www.twitch.tv/signup",
        "stream_key_url": "https://dashboard.twitch.tv/settings/stream",
        "stream_key_path": "Панель управления автора -> Настройки -> Трансляция -> Основной ключ трансляции",
        "max_bitrate_kbps": 6000,
        "rtmp_type": "rtmp_common",
        "rtmp_service": "Twitch",
        "rtmp_server": "auto",
        "rtmp_protocol": "RTMP",
        "beginner_note": "Регистрация занимает 2 минуты, ключ трансляции доступен сразу.",
    },
    {
        "id": "kick",
        "name": "Kick",
        "short_desc": "Высокий битрейт, лояльные правила и быстрый старт",
        "register_url": "https://kick.com/",
        "stream_key_url": "https://dashboard.kick.com/channel/stream",
        "stream_key_path": "Панель создателя -> Настройки -> Ключ трансляции (URL сервера и ключ)",
        "max_bitrate_kbps": 8000,
        "rtmp_type": "rtmp_custom",
        "rtmp_service": "Kick",
        "rtmp_server": "rtmps://fa723fc1b171.global-contribute.live-video.net/app/",
        "rtmp_protocol": "RTMPS",
        "beginner_note": "В кабинете Kick возьми URL сервера и ключ потока, в OBS уже прописан шаблон RTMP.",
    },
    {
        "id": "youtube",
        "name": "YouTube",
        "short_desc": "Записи сохраняются навсегда, отлично для экспертных и игровых эфиров",
        "register_url": "https://studio.youtube.com/",
        "stream_key_url": "https://studio.youtube.com/",
        "stream_key_path": "Творческая студия YouTube -> Создать -> Начать трансляцию -> Ключ трансляции",
        "max_bitrate_kbps": 9000,
        "rtmp_type": "rtmp_common",
        "rtmp_service": "YouTube - RTMPS",
        "rtmp_server": "rtmps://a.rtmps.youtube.com:443/live2",
        "rtmp_protocol": "RTMPS",
        "beginner_note": "Важно: на новом канале YouTube включает доступ к прямым эфирам через 24 часа после подтверждения номера.",
    },
    {
        "id": "vkplay",
        "name": "VK Видео Live",
        "short_desc": "Удобно для аудитории из РФ, вход через VK ID",
        "register_url": "https://live.vkvideo.ru/",
        "stream_key_url": "https://live.vkvideo.ru/",
        "stream_key_path": "Студия VK Видео Live -> Настройки трансляции -> Ключ трансляции",
        "max_bitrate_kbps": 8000,
        "rtmp_type": "rtmp_custom",
        "rtmp_service": "VK Video Live",
        "rtmp_server": "rtmp://ovsu.mycdn.me/input/",
        "rtmp_protocol": "RTMP",
        "beginner_note": "Сервер rtmp://ovsu.mycdn.me/input/ уже прописан в профиле, останется вставить ключ из студии.",
    },
    {
        "id": "telegram",
        "name": "Telegram",
        "short_desc": "Эфиры прямо в своём Telegram-канале без сторонних площадок",
        "register_url": "https://telegram.org/",
        "stream_key_url": "https://telegram.org/",
        "stream_key_path": "Твой канал -> Начать трансляцию -> Транслировать через (скопировать URL сервера и ключ)",
        "max_bitrate_kbps": 5500,
        "rtmp_type": "rtmp_custom",
        "rtmp_service": "Telegram",
        "rtmp_server": "rtmps://dc4-1.rtmp.t.me/s/",
        "rtmp_protocol": "RTMPS",
        "beginner_note": "Telegram выдаёт свой RTMPS URL для каждого канала. Проверь, что адрес сервера в OBS совпадает с тем, что показал Telegram.",
    },
]
PLATFORMS_BY_ID: dict[str, dict[str, Any]] = {p["id"]: p for p in PLATFORMS}

FORMATS: list[dict[str, str]] = [
    {
        "id": "just_chatting",
        "title": "Болталка и общение",
        "short_desc": "Крупный план камеры, чат зрителей и алерты донатов",
        "default_scene_name": "Болталка",
    },
    {
        "id": "movies_react",
        "title": "Фильмы, YouTube и реакции",
        "short_desc": "Окно плеера или браузера на весь экран + твоя камера в углу",
        "default_scene_name": "Фильмы и реакции",
    },
    {
        "id": "games_light",
        "title": "Лёгкие и онлайн-игры",
        "short_desc": "CS2, Dota 2, Minecraft, Valorant, инди и соревновательные игры",
        "default_scene_name": "Игры",
    },
    {
        "id": "games_aaa",
        "title": "Тяжёлые 3D-игры",
        "short_desc": "Cyberpunk 2077, GTA V RP, Warzone, свежие сюжетные релизы",
        "default_scene_name": "Игры 3D",
    },
    {
        "id": "screen_creative",
        "title": "Экран, работа и творчество",
        "short_desc": "Показ экрана: дизайн, код, музыка, презентации и разборы",
        "default_scene_name": "Экран и работа",
    },
]
FORMATS_BY_ID: dict[str, dict[str, str]] = {f["id"]: f for f in FORMATS}

CAMERA_SHAPES: list[dict[str, str]] = [
    {
        "id": "rounded",
        "label": "Скруглённые углы",
        "description": "Аккуратная маска с мягкими краями в углу кадра",
    },
    {
        "id": "circle",
        "label": "Кружок",
        "description": "Компактная круглая камера, занимает меньше места на экране",
    },
    {
        "id": "rect",
        "label": "Обычный прямоугольник",
        "description": "Классический кадр 16:9 без масок",
    },
    {
        "id": "chromakey",
        "label": "Хромакей (зелёный фон)",
        "description": "Сразу добавим фильтр удаления зелёного фона на слой камеры",
    },
]

CAMERA_CORNERS: list[dict[str, str]] = [
    {"id": "bottom_right", "label": "Справа снизу"},
    {"id": "bottom_left", "label": "Слева снизу"},
    {"id": "top_right", "label": "Справа сверху"},
]

CHAT_POSITIONS: list[dict[str, str]] = [
    {"id": "bottom_left", "label": "Слева снизу"},
    {"id": "bottom_right", "label": "Справа снизу"},
    {"id": "top_right", "label": "Справа сверху"},
]


def safe_slug(name: str | None, fallback: str = "MyStream", max_len: int = 32) -> str:
    """Convert any Russian or Latin channel name into a clean ASCII folder/file slug."""
    raw = (name or "").strip()
    if not raw:
        return fallback
    translit_chars: list[str] = []
    for ch in raw:
        low = ch.lower()
        if low in _CYRILLIC_MAP:
            mapped = _CYRILLIC_MAP[low]
            if ch.isupper() and mapped:
                mapped = mapped[0].upper() + mapped[1:]
            translit_chars.append(mapped)
        elif ch.isascii() and (ch.isalnum() or ch in ("_", "-")):
            translit_chars.append(ch)
        elif ch in (" ", ".", "/", "\\"):
            translit_chars.append("_")
    slug = "".join(translit_chars)
    slug = re.sub(r"_+", "_", slug).strip("_-")
    if len(slug) > max_len:
        slug = slug[:max_len].rstrip("_-")
    return slug or fallback


def normalize_env_cfg(env_cfg: dict[str, Any] | None = None) -> dict[str, Any]:
    """Return normalized environment config with safe defaults."""
    cfg = dict(DEFAULT_ENV_CFG)
    if isinstance(env_cfg, dict):
        ref = str(env_cfg.get("echo_ref_url") or "").strip()
        if ref:
            cfg["echo_ref_url"] = ref
        price = env_cfg.get("price_rub")
        if price is not None:
            try:
                price_int = int(price)
                if price_int > 0:
                    cfg["price_rub"] = price_int
            except (TypeError, ValueError):
                pass
    return cfg


def normalize_hardware(hardware: dict[str, Any] | None = None) -> dict[str, Any]:
    """Normalize hardware payload into canonical contract fields with safe defaults."""
    raw = dict(hardware) if isinstance(hardware, dict) else {}

    preset_id = str(raw.get("preset_id") or "custom").strip()
    if preset_id not in VALID_PRESETS:
        preset_id = "custom"

    base: dict[str, Any] = {
        "os": "windows",
        "preset_id": preset_id,
        "cpu_tier": "mid",
        "gpu_type": "integrated",
        "gpu_model": "",
        "ram_gb": 16,
        "monitors_count": 1,
        "monitor_resolution": "1920x1080",
        "upload_mbps": 50,
        "camera_type": "builtin",
        "mic_type": "usb_condenser",
    }
    if preset_id in PRESETS_BY_ID:
        base.update(PRESETS_BY_ID[preset_id]["hardware"])

    for key in base:
        if key in raw and raw[key] is not None and raw[key] != "":
            base[key] = raw[key]

    os_val = str(base["os"]).strip()
    if os_val not in VALID_OS:
        os_val = "windows"
    base["os"] = os_val

    cpu_val = str(base["cpu_tier"]).strip()
    if cpu_val not in VALID_CPU_TIERS:
        cpu_val = "apple_m1" if os_val == "macos_apple_silicon" else "mid"
    base["cpu_tier"] = cpu_val

    gpu_val = str(base["gpu_type"]).strip()
    if gpu_val not in VALID_GPU_TYPES:
        gpu_val = "apple_silicon" if os_val == "macos_apple_silicon" else "integrated"

    # Prevent impossible cross-OS GPU states cleanly
    if os_val == "macos_apple_silicon":
        gpu_val = "apple_silicon"
        if cpu_val not in ("apple_m1", "apple_m2_m3", "apple_m4_pro"):
            cpu_val = "apple_m1"
            base["cpu_tier"] = cpu_val
    elif gpu_val == "apple_silicon":
        gpu_val = "integrated"
    base["gpu_type"] = gpu_val

    base["gpu_model"] = str(base.get("gpu_model") or "").strip()[:80]

    try:
        ram_gb = int(base["ram_gb"])
    except (TypeError, ValueError):
        ram_gb = 16
    base["ram_gb"] = max(4, min(256, ram_gb))

    try:
        monitors_count = int(base["monitors_count"])
    except (TypeError, ValueError):
        monitors_count = 1
    base["monitors_count"] = max(1, min(6, monitors_count))

    mon_res = str(base["monitor_resolution"]).strip()
    if mon_res not in VALID_MONITOR_RESOLUTIONS:
        mon_res = "1920x1080"
    base["monitor_resolution"] = mon_res

    try:
        upload_mbps = int(round(float(base["upload_mbps"])))
    except (TypeError, ValueError):
        upload_mbps = 50
    base["upload_mbps"] = max(1, min(10000, upload_mbps))

    cam = str(base["camera_type"]).strip()
    if cam not in VALID_CAMERA_TYPES:
        cam = "builtin"
    base["camera_type"] = cam

    mic = str(base["mic_type"]).strip()
    if mic not in VALID_MIC_TYPES:
        mic = "usb_condenser"
    base["mic_type"] = mic

    return base


def _to_bool(val: Any, default: bool) -> bool:
    if isinstance(val, bool):
        return val
    if val is None:
        return default
    if isinstance(val, (int, float)):
        return bool(val)
    if isinstance(val, str):
        low = val.strip().lower()
        if low in ("true", "1", "yes", "on"):
            return True
        if low in ("false", "0", "no", "off"):
            return False
    return default


def normalize_stream_plan(stream_plan: dict[str, Any] | None = None) -> dict[str, Any]:
    """Normalize stream_plan payload into canonical contract fields with safe defaults."""
    raw = dict(stream_plan) if isinstance(stream_plan, dict) else {}

    channel_name = str(raw.get("channel_name") or "").strip()[:60]
    if not channel_name:
        channel_name = "MyStream"

    raw_formats = raw.get("formats")
    formats: list[str] = []
    if isinstance(raw_formats, list):
        for item in raw_formats:
            fid = str(item).strip()
            if fid in VALID_FORMATS and fid not in formats:
                formats.append(fid)
    if not formats:
        formats = ["just_chatting"]

    platform = str(raw.get("platform") or "twitch").strip()
    if platform not in VALID_PLATFORMS:
        platform = "twitch"

    want_donations = _to_bool(raw.get("want_donations"), True)
    donation_service = str(raw.get("donation_service") or ("echo" if want_donations else "none")).strip()
    if donation_service not in VALID_DONATION_SERVICES:
        donation_service = "echo" if want_donations else "none"
    if not want_donations:
        donation_service = "none"
    elif donation_service == "none":
        donation_service = "echo"

    donation_widget_url = str(raw.get("donation_widget_url") or "").strip()[:500]
    want_chat_overlay = _to_bool(raw.get("want_chat_overlay"), True)
    chat_position = str(raw.get("chat_position") or "bottom_left").strip()
    if chat_position not in VALID_CHAT_POSITIONS:
        chat_position = "bottom_left"
    chat_widget_url = str(raw.get("chat_widget_url") or "").strip()[:500]

    camera_shape = str(raw.get("camera_shape") or "rounded").strip()
    if camera_shape not in VALID_CAMERA_SHAPES:
        camera_shape = "rounded"

    camera_corner = str(raw.get("camera_corner") or "bottom_right").strip()
    if camera_corner not in VALID_CAMERA_CORNERS:
        camera_corner = "bottom_right"

    return {
        "channel_name": channel_name,
        "formats": formats,
        "platform": platform,
        "has_platform_account": _to_bool(raw.get("has_platform_account"), False),
        "want_donations": want_donations,
        "has_donation_account": _to_bool(raw.get("has_donation_account"), False),
        "donation_service": donation_service,
        "donation_widget_url": donation_widget_url,
        "want_chat_overlay": want_chat_overlay,
        "chat_position": chat_position,
        "chat_widget_url": chat_widget_url,
        "camera_shape": camera_shape,
        "camera_corner": camera_corner,
        "separate_music_audio": _to_bool(raw.get("separate_music_audio"), True),
        "include_starting_screen": _to_bool(raw.get("include_starting_screen"), True),
        "include_brb_screen": _to_bool(raw.get("include_brb_screen"), True),
        "include_ending_screen": _to_bool(raw.get("include_ending_screen"), False),
    }


def get_catalog(env_cfg: dict[str, Any] | None = None) -> dict[str, Any]:
    """Return full structured Russian-labeled catalog for the wizard UI and API."""
    cfg = normalize_env_cfg(env_cfg)
    echo_ref_url = cfg["echo_ref_url"]
    return {
        "price_rub": cfg["price_rub"],
        "echo_ref_url": echo_ref_url,
        "presets": PRESETS,
        "os_options": OS_OPTIONS,
        "cpu_options": CPU_OPTIONS,
        "gpu_options": GPU_OPTIONS,
        "ram_options": RAM_OPTIONS,
        "monitor_count_options": MONITOR_COUNT_OPTIONS,
        "monitor_resolutions": MONITOR_RESOLUTIONS,
        "upload_presets": UPLOAD_PRESETS,
        "camera_options": CAMERA_OPTIONS,
        "mic_options": MIC_OPTIONS,
        "platforms": PLATFORMS,
        "formats": FORMATS,
        "camera_shapes": CAMERA_SHAPES,
        "camera_corners": CAMERA_CORNERS,
        "chat_positions": CHAT_POSITIONS,
        "donation_info": {
            "recommended_service": "echo",
            "name": "Echo",
            "site": "echoplay.ru",
            "ref_url": echo_ref_url,
            "headline": "Echo: удобные донаты для стримеров из РФ и СНГ",
            "summary": (
                "Вывод на российские карты и СБП, готовые виджеты алертов "
                "и простая вставка ссылки в OBS за 10 секунд."
            ),
            "benefits": [
                "Работает с российскими картами и СБП без лишних посредников",
                "Готовая ссылка на оповещения сразу вставляется в наш слой OBS",
                "Понятный кабинет для первого стрима: донаты, сборы и звуки",
            ],
            "services": [
                {
                    "id": "echo",
                    "name": "Echo (рекомендуем)",
                    "url": echo_ref_url,
                    "note": "Удобный вывод и быстрая настройка алертов",
                },
                {
                    "id": "donationalerts",
                    "name": "DonationAlerts",
                    "url": "https://www.donationalerts.com/",
                    "note": "Если у тебя уже настроен старый аккаунт",
                },
                {
                    "id": "none",
                    "name": "Без донатов",
                    "url": "",
                    "note": "Слой алертов добавлять не будем",
                },
            ],
        },
    }
