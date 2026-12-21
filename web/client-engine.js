/* Stream Start — Browser Local Engine (Zero-dependency fallback for GitHub Pages)
 * 100% schema parity with Python engine/ (catalog, analyzer, obs_profile, obs_scenes, assets_gen, guide_gen, bundler).
 * Exposes window.StreamStartLocalEngine:
 *   - getCatalog()
 *   - analyzeHardware(hardware)
 *   - previewPlan(hardware, streamPlan)
 *   - createDemoOrder(hardware, streamPlan, customerEmail)
 *   - getDemoOrder(orderId)
 *   - buildGuideHtml(hardware, streamPlan)
 *   - buildGuideTxt(hardware, streamPlan)
 *   - buildZipBlob(hardware, streamPlan) -> Promise<Blob>
 */
(function (global) {
  "use strict";

  const PRICE_RUB = 1490;
  const PAYMENT_MODE = "demo";
  const ECHO_REF_URL = "https://echoplay.ru/?ref=SHUMNIIV";
  const STORAGE_KEY = "stream_start_demo_orders";
  const OBS_PREV_VER = 553648131;

  const CYR_TO_LAT = {
    а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "e",
    ж: "zh", з: "z", и: "i", й: "y", к: "k", л: "l", м: "m",
    н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u",
    ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch",
    ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya",
  };

  function safeSlug(name, fallback, maxLen) {
    const fb = fallback || "MyStream";
    const limit = maxLen || 32;
    const raw = String(name || "").trim();
    if (!raw) return fb;
    let out = "";
    for (let i = 0; i < raw.length; i += 1) {
      const ch = raw[i];
      const low = ch.toLowerCase();
      if (Object.prototype.hasOwnProperty.call(CYR_TO_LAT, low)) {
        const mapped = CYR_TO_LAT[low];
        if (ch !== low && mapped) {
          out += mapped.charAt(0).toUpperCase() + mapped.slice(1);
        } else {
          out += mapped;
        }
      } else if (/^[A-Za-z0-9_-]$/.test(ch)) {
        out += ch;
      } else if (ch === " " || ch === "." || ch === "/" || ch === "\\") {
        out += "_";
      }
    }
    let cleaned = out.replace(/_+/g, "_").replace(/^[_-]+|[_-]+$/g, "");
    if (cleaned.length > limit) {
      cleaned = cleaned.slice(0, limit).replace(/[_-]+$/g, "");
    }
    return cleaned || fb;
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function makeUuid(seed) {
    let h1 = 0xdeadbeef ^ seed.length;
    let h2 = 0x41c6ce57 ^ seed.length;
    for (let i = 0; i < seed.length; i += 1) {
      const ch = seed.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    const p1 = (h1 >>> 0).toString(16).padStart(8, "0");
    const p2 = (h2 >>> 0).toString(16).padStart(8, "0");
    const p3 = ((h1 ^ h2) >>> 0).toString(16).padStart(8, "0");
    const p4 = ((Math.imul(h1, 31) ^ h2) >>> 0).toString(16).padStart(8, "0");
    const hex = (p1 + p2 + p3 + p4).slice(0, 32);
    return (
      hex.slice(0, 8) + "-" +
      hex.slice(8, 12) + "-4" +
      hex.slice(13, 16) + "-a" +
      hex.slice(17, 20) + "-" +
      hex.slice(20, 32)
    );
  }

  function randomHex(len) {
    const chars = "0123456789abcdef";
    let res = "";
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const buf = new Uint8Array(Math.ceil(len / 2));
      crypto.getRandomValues(buf);
      for (let i = 0; i < buf.length; i += 1) {
        res += buf[i].toString(16).padStart(2, "0");
      }
      return res.slice(0, len);
    }
    for (let i = 0; i < len; i += 1) {
      res += chars[Math.floor(Math.random() * 16)];
    }
    return res;
  }

  // ---------------------------------------------------------------------------
  // Catalog data (100% parity with engine/catalog.py)
  // ---------------------------------------------------------------------------

  const PRESETS = [
    {
      id: "mac_m1_8",
      title: "MacBook Air M1 (8 ГБ)",
      subtitle: "Базовый Mac на Apple Silicon, 1 экран, встроенная камера",
      badge: "macOS",
      hardware: {
        os: "macos_apple_silicon",
        preset_id: "mac_m1_8",
        cpu_tier: "apple_m1",
        gpu_type: "apple_silicon",
        gpu_model: "Apple M1",
        ram_gb: 8,
        monitors_count: 1,
        monitor_resolution: "2560x1600",
        upload_mbps: 50,
        camera_type: "builtin",
        mic_type: "usb_condenser",
      },
    },
    {
      id: "mac_m2_16",
      title: "MacBook Pro M2 / M3 (16 ГБ)",
      subtitle: "Запас памяти под браузер, сцены, видео и работу",
      badge: "macOS",
      hardware: {
        os: "macos_apple_silicon",
        preset_id: "mac_m2_16",
        cpu_tier: "apple_m2_m3",
        gpu_type: "apple_silicon",
        gpu_model: "Apple M2 / M3",
        ram_gb: 16,
        monitors_count: 1,
        monitor_resolution: "2560x1600",
        upload_mbps: 100,
        camera_type: "iphone_continuity",
        mic_type: "usb_dynamic",
      },
    },
    {
      id: "win_rtx_mid",
      title: "ПК с RTX 3060 / 4060",
      subtitle: "Игровой ПК на Windows, 16 ГБ ОЗУ, 2 монитора",
      badge: "Windows",
      hardware: {
        os: "windows",
        preset_id: "win_rtx_mid",
        cpu_tier: "mid",
        gpu_type: "nvidia_rtx",
        gpu_model: "NVIDIA GeForce RTX 4060",
        ram_gb: 16,
        monitors_count: 2,
        monitor_resolution: "1920x1080",
        upload_mbps: 100,
        camera_type: "usb_1080p",
        mic_type: "usb_dynamic",
      },
    },
    {
      id: "win_gtx_entry",
      title: "ПК с GTX 1650 / 1660",
      subtitle: "Домашний ПК на Windows с отдельной картой GTX",
      badge: "Windows",
      hardware: {
        os: "windows",
        preset_id: "win_gtx_entry",
        cpu_tier: "mid",
        gpu_type: "nvidia_gtx",
        gpu_model: "NVIDIA GeForce GTX 1660",
        ram_gb: 16,
        monitors_count: 1,
        monitor_resolution: "1920x1080",
        upload_mbps: 50,
        camera_type: "usb_1080p",
        mic_type: "headset",
      },
    },
    {
      id: "win_igpu_laptop",
      title: "Обычный ноутбук Windows",
      subtitle: "Встроенная графика, 8 ГБ ОЗУ, старт без игровой видеокарты",
      badge: "Windows",
      hardware: {
        os: "windows",
        preset_id: "win_igpu_laptop",
        cpu_tier: "entry",
        gpu_type: "integrated",
        gpu_model: "Встроенная графика",
        ram_gb: 8,
        monitors_count: 1,
        monitor_resolution: "1920x1080",
        upload_mbps: 30,
        camera_type: "builtin",
        mic_type: "builtin",
      },
    },
  ];
  const PRESETS_BY_ID = Object.fromEntries(PRESETS.map((p) => [p.id, p]));

  const OS_OPTIONS = [
    { id: "windows", label: "Windows 10 / 11", description: "Стандартный ПК или ноутбук на Windows" },
    { id: "macos_apple_silicon", label: "macOS (Apple Silicon M1–M4)", description: "MacBook Air / Pro, iMac или Mac mini на чипах M1, M2, M3, M4" },
    { id: "macos_intel", label: "macOS (Intel)", description: "Более ранний Mac на процессоре Intel" },
    { id: "linux", label: "Linux", description: "Ubuntu, Arch, Fedora и другие дистрибутивы с PipeWire" },
  ];
  const OS_BY_ID = Object.fromEntries(OS_OPTIONS.map((o) => [o.id, o]));

  const CPU_OPTIONS = [
    { id: "entry", label: "Базовый (Core i3 / Ryzen 3 / Pentium)", description: "Офисный ноутбук или старый ПК, 2–4 ядра", os_hint: "windows,linux,macos_intel" },
    { id: "mid", label: "Средний (Core i5 / Ryzen 5)", description: "Современный процессор на 6 ядер, хватает почти для всего", os_hint: "windows,linux,macos_intel" },
    { id: "strong", label: "Мощный (Core i7/i9 / Ryzen 7/9)", description: "8 и больше ядер, уверенный запас под тяжёлые задачи", os_hint: "windows,linux,macos_intel" },
    { id: "apple_m1", label: "Apple M1", description: "Встроенный аппаратный кодировщик VideoToolbox", os_hint: "macos_apple_silicon" },
    { id: "apple_m2_m3", label: "Apple M2 / M3", description: "Ускоренный медиадвижок, тихая и стабильная работа", os_hint: "macos_apple_silicon" },
    { id: "apple_m4_pro", label: "Apple M3 Pro / Max или M4", description: "Максимальный запас мощности на macOS", os_hint: "macos_apple_silicon" },
  ];

  const GPU_OPTIONS = [
    { id: "nvidia_rtx", label: "NVIDIA RTX (2060 / 3060 / 4060 и выше)", description: "Отдельный чип NVENC, идеальная картинка без падения FPS", os_hint: "windows,linux" },
    { id: "nvidia_gtx", label: "NVIDIA GTX (1050 / 1650 / 1660)", description: "Аппаратное кодирование NVENC, снимает нагрузку с процессора", os_hint: "windows,linux" },
    { id: "amd_rx", label: "AMD Radeon RX (5000 / 6000 / 7000)", description: "Аппаратное кодирование AMD AMF", os_hint: "windows,linux,macos_intel" },
    { id: "intel_arc", label: "Intel Arc / современная Iris Xe (QuickSync)", description: "Аппаратный блок Intel QuickSync", os_hint: "windows,linux" },
    { id: "apple_silicon", label: "Apple Silicon (встроенная в чип M1–M4)", description: "Кодирование через аппаратный Apple VideoToolbox", os_hint: "macos_apple_silicon" },
    { id: "integrated", label: "Встроенная графика (без отдельной видеокарты)", description: "Обычный ноутбук или офисный ПК, настраиваем лёгкий режим", os_hint: "windows,linux,macos_intel" },
  ];

  const RAM_OPTIONS = [
    { value: 8, label: "8 ГБ" },
    { value: 16, label: "16 ГБ" },
    { value: 32, label: "32 ГБ" },
    { value: 64, label: "64 ГБ и больше" },
  ];

  const MONITOR_COUNT_OPTIONS = [
    { value: 1, label: "1 монитор" },
    { value: 2, label: "2 монитора" },
    { value: 3, label: "3 и больше" },
  ];

  const MONITOR_RESOLUTIONS = [
    { id: "1920x1080", label: "1920x1080 (Full HD)" },
    { id: "2560x1440", label: "2560x1440 (2K QHD)" },
    { id: "2560x1600", label: "2560x1600 (Retina MacBook)" },
    { id: "3840x2160", label: "3840x2160 (4K UHD)" },
    { id: "1366x768", label: "1366x768 (HD ноутбук)" },
  ];

  const UPLOAD_PRESETS = [
    { value: 10, label: "10 Мбит/с", note: "Хватит для 720p и базового 1080p" },
    { value: 25, label: "25 Мбит/с", note: "Спокойный запас для 1080p 30–60 FPS" },
    { value: 50, label: "50 Мбит/с", note: "Комфортный домашний интернет" },
    { value: 100, label: "100 Мбит/с", note: "Отличный запас без просадок" },
    { value: 300, label: "300+ Мбит/с", note: "Максимальный запас под любой битрейт" },
  ];

  const CAMERA_OPTIONS = [
    { id: "none", label: "Без камеры", description: "Соберём сцены без слоя вебки, только экран, голос, донаты и чат" },
    { id: "builtin", label: "Встроенная камера ноутбука", description: "Стандартная камера MacBook или ноутбука" },
    { id: "usb_1080p", label: "USB веб-камера Full HD", description: "Logitech C920, Brio 100, Razer Kiyo и похожие" },
    { id: "usb_4k", label: "USB веб-камера 4K", description: "Logitech Brio 4K, Insta360 Link, Elgato Facecam Pro" },
    { id: "iphone_continuity", label: "iPhone как веб-камера", description: "На Mac подключается без проводов (Continuity Camera), на Windows через Camo" },
    { id: "dslr_capture", label: "Фотоаппарат через карту захвата", description: "Sony / Canon / Fujifilm + Cam Link или HDMI-карта захвата" },
  ];
  const CAMERA_BY_ID = Object.fromEntries(CAMERA_OPTIONS.map((c) => [c.id, c]));

  const MIC_OPTIONS = [
    { id: "builtin", label: "Встроенный микрофон ноутбука", description: "Поставим более строгий шумодав и гейт, чтобы убрать гул и клавиатуру" },
    { id: "headset", label: "Микрофон игровой гарнитуры", description: "Уберём фоновый шум и выровняем громкость голоса" },
    { id: "usb_condenser", label: "USB конденсаторный (HyperX, Fifine, Yeti)", description: "Сбалансированная цепочка фильтров от комнатного эха и кликов" },
    { id: "usb_dynamic", label: "USB динамический (Shure MV7, Fifine K688, Maono)", description: "Мягкий гейт и тёплая компрессия под плотный голос" },
    { id: "xlr_interface", label: "XLR микрофон со звуковой картой", description: "Аккуратная студийная обработка с запасом по динамике" },
  ];
  const MIC_BY_ID = Object.fromEntries(MIC_OPTIONS.map((m) => [m.id, m]));

  const PLATFORMS = [
    {
      id: "twitch",
      name: "Twitch",
      short_desc: "Главная площадка для игр, болталок и просмотров",
      register_url: "https://www.twitch.tv/signup",
      stream_key_url: "https://dashboard.twitch.tv/settings/stream",
      stream_key_path: "Панель управления автора -> Настройки -> Трансляция -> Основной ключ трансляции",
      max_bitrate_kbps: 6000,
      rtmp_type: "rtmp_common",
      rtmp_service: "Twitch",
      rtmp_server: "auto",
      rtmp_protocol: "RTMP",
      beginner_note: "Регистрация занимает 2 минуты, ключ трансляции доступен сразу.",
    },
    {
      id: "kick",
      name: "Kick",
      short_desc: "Высокий битрейт, лояльные правила и быстрый старт",
      register_url: "https://kick.com/",
      stream_key_url: "https://dashboard.kick.com/channel/stream",
      stream_key_path: "Панель создателя -> Настройки -> Ключ трансляции (URL сервера и ключ)",
      max_bitrate_kbps: 8000,
      rtmp_type: "rtmp_custom",
      rtmp_service: "Kick",
      rtmp_server: "rtmps://fa723fc1b171.global-contribute.live-video.net/app/",
      rtmp_protocol: "RTMPS",
      beginner_note: "В кабинете Kick возьми URL сервера и ключ потока, в OBS уже прописан шаблон RTMP.",
    },
    {
      id: "youtube",
      name: "YouTube",
      short_desc: "Записи сохраняются навсегда, отлично для экспертных и игровых эфиров",
      register_url: "https://studio.youtube.com/",
      stream_key_url: "https://studio.youtube.com/",
      stream_key_path: "Творческая студия YouTube -> Создать -> Начать трансляцию -> Ключ трансляции",
      max_bitrate_kbps: 9000,
      rtmp_type: "rtmp_common",
      rtmp_service: "YouTube - RTMPS",
      rtmp_server: "rtmps://a.rtmps.youtube.com:443/live2",
      rtmp_protocol: "RTMPS",
      beginner_note: "Важно: на новом канале YouTube включает доступ к прямым эфирам через 24 часа после подтверждения номера.",
    },
    {
      id: "vkplay",
      name: "VK Видео Live",
      short_desc: "Удобно для аудитории из РФ, вход через VK ID",
      register_url: "https://live.vkvideo.ru/",
      stream_key_url: "https://live.vkvideo.ru/",
      stream_key_path: "Студия VK Видео Live -> Настройки трансляции -> Ключ трансляции",
      max_bitrate_kbps: 8000,
      rtmp_type: "rtmp_custom",
      rtmp_service: "VK Video Live",
      rtmp_server: "rtmp://ovsu.mycdn.me/input/",
      rtmp_protocol: "RTMP",
      beginner_note: "Сервер rtmp://ovsu.mycdn.me/input/ уже прописан в профиле, останется вставить ключ из студии.",
    },
    {
      id: "telegram",
      name: "Telegram",
      short_desc: "Эфиры прямо в своём Telegram-канале без сторонних площадок",
      register_url: "https://telegram.org/",
      stream_key_url: "https://telegram.org/",
      stream_key_path: "Твой канал -> Начать трансляцию -> Транслировать через (скопировать URL сервера и ключ)",
      max_bitrate_kbps: 5500,
      rtmp_type: "rtmp_custom",
      rtmp_service: "Telegram",
      rtmp_server: "rtmps://dc4-1.rtmp.t.me/s/",
      rtmp_protocol: "RTMPS",
      beginner_note: "Telegram выдаёт свой RTMPS URL для каждого канала. Проверь, что адрес сервера в OBS совпадает с тем, что показал Telegram.",
    },
  ];
  const PLATFORMS_BY_ID = Object.fromEntries(PLATFORMS.map((p) => [p.id, p]));

  const FORMATS = [
    { id: "just_chatting", title: "Болталка и общение", short_desc: "Крупный план камеры, чат зрителей и алерты донатов", default_scene_name: "Болталка" },
    { id: "movies_react", title: "Фильмы, YouTube и реакции", short_desc: "Окно плеера или браузера на весь экран + твоя камера в углу", default_scene_name: "Фильмы и реакции" },
    { id: "games_light", title: "Лёгкие и онлайн-игры", short_desc: "CS2, Dota 2, Minecraft, Valorant, инди и соревновательные игры", default_scene_name: "Игры" },
    { id: "games_aaa", title: "Тяжёлые 3D-игры", short_desc: "Cyberpunk 2077, GTA V RP, Warzone, свежие сюжетные релизы", default_scene_name: "Игры 3D" },
    { id: "screen_creative", title: "Экран, работа и творчество", short_desc: "Показ экрана: дизайн, код, музыка, презентации и разборы", default_scene_name: "Экран и работа" },
  ];
  const FORMATS_BY_ID = Object.fromEntries(FORMATS.map((f) => [f.id, f]));

  const CAMERA_SHAPES = [
    { id: "rounded", label: "Скруглённые углы", description: "Аккуратная маска с мягкими краями в углу кадра" },
    { id: "circle", label: "Кружок", description: "Компактная круглая камера, занимает меньше места на экране" },
    { id: "rect", label: "Обычный прямоугольник", description: "Классический кадр 16:9 без масок" },
    { id: "chromakey", label: "Хромакей (зелёный фон)", description: "Сразу добавим фильтр удаления зелёного фона на слой камеры" },
  ];

  const CAMERA_CORNERS = [
    { id: "bottom_right", label: "Справа снизу" },
    { id: "bottom_left", label: "Слева снизу" },
    { id: "top_right", label: "Справа сверху" },
  ];

  const CHAT_POSITIONS = [
    { id: "bottom_left", label: "Слева снизу" },
    { id: "bottom_right", label: "Справа снизу" },
    { id: "top_right", label: "Справа сверху" },
  ];

  const CHAT_CSS =
    'body, #chat_container { background-color: rgba(0, 0, 0, 0) !important; margin: 0 auto !important; overflow: hidden !important; font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Arial, sans-serif !important; -webkit-font-smoothing: antialiased !important; }\n' +
    "#chat_container { padding: 6px !important; }\n" +
    ".chat_line { background: rgba(13, 15, 20, 0.55) !important; border-radius: 8px !important; padding: 4px 10px !important; margin-bottom: 6px !important; font-size: 20px !important; line-height: 1.3 !important; font-weight: 700 !important; color: #FFFFFF !important; text-shadow: 0 1px 3px rgba(0, 0, 0, 0.9) !important; }";

  function getCatalog() {
    return {
      price_rub: PRICE_RUB,
      payment_mode: PAYMENT_MODE,
      echo_ref_url: ECHO_REF_URL,
      presets: PRESETS.map((p) => ({ ...p, hardware: { ...p.hardware } })),
      os_options: OS_OPTIONS.map((o) => ({ ...o })),
      cpu_options: CPU_OPTIONS.map((o) => ({ ...o })),
      gpu_options: GPU_OPTIONS.map((o) => ({ ...o })),
      ram_options: RAM_OPTIONS.map((o) => ({ ...o })),
      monitor_count_options: MONITOR_COUNT_OPTIONS.map((o) => ({ ...o })),
      monitor_resolutions: MONITOR_RESOLUTIONS.map((o) => ({ ...o })),
      upload_presets: UPLOAD_PRESETS.map((o) => ({ ...o })),
      camera_options: CAMERA_OPTIONS.map((o) => ({ ...o })),
      mic_options: MIC_OPTIONS.map((o) => ({ ...o })),
      platforms: PLATFORMS.map((o) => ({ ...o })),
      formats: FORMATS.map((o) => ({ ...o })),
      camera_shapes: CAMERA_SHAPES.map((o) => ({ ...o })),
      camera_corners: CAMERA_CORNERS.map((o) => ({ ...o })),
      chat_positions: CHAT_POSITIONS.map((o) => ({ ...o })),
      donation_info: {
        recommended_service: "echo",
        name: "Echo",
        site: "echoplay.ru",
        ref_url: ECHO_REF_URL,
        headline: "Echo: удобные донаты для стримеров из РФ и СНГ",
        summary: "Вывод на российские карты и СБП, готовые виджеты алертов и простая вставка ссылки в OBS за 10 секунд.",
        benefits: [
          "Работает с российскими картами и СБП без лишних посредников",
          "Готовая ссылка на оповещения сразу вставляется в наш слой OBS",
          "Понятный кабинет для первого стрима: донаты, сборы и звуки",
        ],
        services: [
          { id: "echo", name: "Echo (рекомендуем)", url: ECHO_REF_URL, note: "Удобный вывод и быстрая настройка алертов" },
          { id: "donationalerts", name: "DonationAlerts", url: "https://www.donationalerts.com/", note: "Если у тебя уже настроен старый аккаунт" },
          { id: "none", name: "Без донатов", url: "", note: "Слой алертов добавлять не будем" },
        ],
      },
    };
  }

  // ---------------------------------------------------------------------------
  // Normalization (100% parity with engine/catalog.py)
  // ---------------------------------------------------------------------------

  function normalizeHardware(rawHardware) {
    const raw = rawHardware && typeof rawHardware === "object" ? rawHardware : {};
    const validOs = OS_OPTIONS.map((o) => o.id);
    const validCpu = CPU_OPTIONS.map((o) => o.id);
    const validGpu = GPU_OPTIONS.map((o) => o.id);
    const validRes = MONITOR_RESOLUTIONS.map((o) => o.id);
    const validCam = CAMERA_OPTIONS.map((o) => o.id);
    const validMic = MIC_OPTIONS.map((o) => o.id);

    let presetId = String(raw.preset_id || "custom").trim();
    if (presetId !== "custom" && !Object.prototype.hasOwnProperty.call(PRESETS_BY_ID, presetId)) {
      presetId = "custom";
    }

    const base = {
      os: "windows",
      preset_id: presetId,
      cpu_tier: "mid",
      gpu_type: "integrated",
      gpu_model: "",
      ram_gb: 16,
      monitors_count: 1,
      monitor_resolution: "1920x1080",
      upload_mbps: 50,
      camera_type: "builtin",
      mic_type: "usb_condenser",
    };

    if (Object.prototype.hasOwnProperty.call(PRESETS_BY_ID, presetId)) {
      Object.assign(base, PRESETS_BY_ID[presetId].hardware);
    }

    Object.keys(base).forEach((k) => {
      if (raw[k] !== undefined && raw[k] !== null && raw[k] !== "") {
        base[k] = raw[k];
      }
    });

    const osVal = validOs.includes(String(base.os).trim()) ? String(base.os).trim() : "windows";
    base.os = osVal;

    let cpuVal = String(base.cpu_tier).trim();
    if (!validCpu.includes(cpuVal)) {
      cpuVal = osVal === "macos_apple_silicon" ? "apple_m1" : "mid";
    }

    let gpuVal = String(base.gpu_type).trim();
    if (!validGpu.includes(gpuVal)) {
      gpuVal = osVal === "macos_apple_silicon" ? "apple_silicon" : "integrated";
    }

    if (osVal === "macos_apple_silicon") {
      gpuVal = "apple_silicon";
      if (!["apple_m1", "apple_m2_m3", "apple_m4_pro"].includes(cpuVal)) {
        cpuVal = "apple_m1";
      }
    } else if (gpuVal === "apple_silicon") {
      gpuVal = "integrated";
    }

    base.cpu_tier = cpuVal;
    base.gpu_type = gpuVal;
    base.gpu_model = String(base.gpu_model || "").trim().slice(0, 80);

    const parsedRam = parseInt(base.ram_gb, 10);
    base.ram_gb = Math.max(4, Math.min(256, Number.isFinite(parsedRam) ? parsedRam : 16));

    const parsedMon = parseInt(base.monitors_count, 10);
    base.monitors_count = Math.max(1, Math.min(6, Number.isFinite(parsedMon) ? parsedMon : 1));

    base.monitor_resolution = validRes.includes(String(base.monitor_resolution).trim())
      ? String(base.monitor_resolution).trim()
      : "1920x1080";

    const parsedUp = Math.round(Number(base.upload_mbps));
    base.upload_mbps = Math.max(1, Math.min(10000, Number.isFinite(parsedUp) ? parsedUp : 50));

    base.camera_type = validCam.includes(String(base.camera_type).trim())
      ? String(base.camera_type).trim()
      : "builtin";

    base.mic_type = validMic.includes(String(base.mic_type).trim())
      ? String(base.mic_type).trim()
      : "usb_condenser";

    return base;
  }

  function toBool(val, defVal) {
    if (typeof val === "boolean") return val;
    if (val === undefined || val === null) return defVal;
    if (typeof val === "number") return Boolean(val);
    if (typeof val === "string") {
      const low = val.trim().toLowerCase();
      if (["true", "1", "yes", "on"].includes(low)) return true;
      if (["false", "0", "no", "off"].includes(low)) return false;
    }
    return defVal;
  }

  function normalizeStreamPlan(rawPlan) {
    const raw = rawPlan && typeof rawPlan === "object" ? rawPlan : {};
    const validFormats = FORMATS.map((f) => f.id);
    const validPlatforms = PLATFORMS.map((p) => p.id);
    const validDon = ["echo", "donationalerts", "none"];
    const validChatPos = CHAT_POSITIONS.map((c) => c.id);
    const validShapes = CAMERA_SHAPES.map((s) => s.id);
    const validCorners = CAMERA_CORNERS.map((c) => c.id);

    const channelName = String(raw.channel_name || "").trim().slice(0, 60) || "MyStream";

    const formats = [];
    if (Array.isArray(raw.formats)) {
      raw.formats.forEach((item) => {
        const fid = String(item).trim();
        if (validFormats.includes(fid) && !formats.includes(fid)) {
          formats.push(fid);
        }
      });
    }
    if (formats.length === 0) formats.push("just_chatting");

    const platform = validPlatforms.includes(String(raw.platform || "twitch").trim())
      ? String(raw.platform || "twitch").trim()
      : "twitch";

    const wantDonations = toBool(raw.want_donations, true);
    let donationService = String(raw.donation_service || (wantDonations ? "echo" : "none")).trim();
    if (!validDon.includes(donationService)) {
      donationService = wantDonations ? "echo" : "none";
    }
    if (!wantDonations) {
      donationService = "none";
    } else if (donationService === "none") {
      donationService = "echo";
    }

    const chatPos = validChatPos.includes(String(raw.chat_position || "bottom_left").trim())
      ? String(raw.chat_position || "bottom_left").trim()
      : "bottom_left";

    const camShape = validShapes.includes(String(raw.camera_shape || "rounded").trim())
      ? String(raw.camera_shape || "rounded").trim()
      : "rounded";

    const camCorner = validCorners.includes(String(raw.camera_corner || "bottom_right").trim())
      ? String(raw.camera_corner || "bottom_right").trim()
      : "bottom_right";

    return {
      channel_name: channelName,
      formats,
      platform,
      has_platform_account: toBool(raw.has_platform_account, false),
      want_donations: wantDonations,
      has_donation_account: toBool(raw.has_donation_account, false),
      donation_service: donationService,
      donation_widget_url: String(raw.donation_widget_url || "").trim().slice(0, 500),
      want_chat_overlay: toBool(raw.want_chat_overlay, true),
      chat_position: chatPos,
      chat_widget_url: String(raw.chat_widget_url || "").trim().slice(0, 500),
      camera_shape: camShape,
      camera_corner: camCorner,
      separate_music_audio: toBool(raw.separate_music_audio, true),
      include_starting_screen: toBool(raw.include_starting_screen, true),
      include_brb_screen: toBool(raw.include_brb_screen, true),
      include_ending_screen: toBool(raw.include_ending_screen, false),
    };
  }

  // ---------------------------------------------------------------------------
  // Mic DSP Chain & Hardware Analyzer (100% parity with engine/analyzer.py)
  // ---------------------------------------------------------------------------

  function getMicFilterChain(micType) {
    const profiles = {
      builtin: { gate_close: -36.0, gate_open: -28.0, comp_ratio: 4.0, comp_threshold: -22.0, comp_gain: 5.0, note: "более строгий гейт и шумодав от гула ноутбука" },
      headset: { gate_close: -37.0, gate_open: -29.0, comp_ratio: 3.8, comp_threshold: -20.0, comp_gain: 4.5, note: "убираем дыхание и шум провода гарнитуры" },
      usb_condenser: { gate_close: -40.0, gate_open: -32.0, comp_ratio: 3.5, comp_threshold: -19.0, comp_gain: 4.0, note: "сбалансированная отсечка клавиатуры и комнаты" },
      usb_dynamic: { gate_close: -44.0, gate_open: -36.0, comp_ratio: 3.2, comp_threshold: -18.0, comp_gain: 4.5, note: "мягкий гейт и плотная компрессия под близкий голос" },
      xlr_interface: { gate_close: -46.0, gate_open: -38.0, comp_ratio: 3.0, comp_threshold: -18.0, comp_gain: 3.0, note: "деликатная студийная обработка с живой динамикой" },
    };
    const cfg = profiles[micType] || profiles.usb_condenser;

    const s1 = "Убирает гул вентиляторов, фон комнаты и щелчки клавиатуры.";
    const s2 =
      "Глушит микрофон в паузах (закрытие " + cfg.gate_close.toFixed(0) +
      " дБ, открытие " + cfg.gate_open.toFixed(0) + " дБ: " + cfg.note + ").";
    const s3 =
      "Выравнивает тихие и громкие фразы (ratio " + cfg.comp_ratio +
      ":1, порог " + cfg.comp_threshold.toFixed(0) + " дБ, усиление +" + cfg.comp_gain.toFixed(1) + " дБ).";
    const s4 = "Не даёт голосу уйти в хрип и перегруз, если ты громко засмеялся.";

    return [
      {
        id: "noise_suppress_filter",
        versioned_id: "noise_suppress_filter_v2",
        name: "1. Шумодав (RNNoise)",
        summary: s1,
        description: s1,
        params: { method: "rnnoise", suppress_level: -30 },
      },
      {
        id: "noise_gate_filter",
        versioned_id: "noise_gate_filter",
        name: "2. Шумовой гейт",
        summary: s2,
        description: s2,
        params: {
          close_threshold: cfg.gate_close,
          open_threshold: cfg.gate_open,
          attack_time: 20,
          hold_time: 180,
          release_time: 180,
        },
      },
      {
        id: "compressor_filter",
        versioned_id: "compressor_filter",
        name: "3. Компрессор голоса",
        summary: s3,
        description: s3,
        params: {
          ratio: cfg.comp_ratio,
          threshold: cfg.comp_threshold,
          attack_time: 8,
          release_time: 80,
          output_gain: cfg.comp_gain,
          sidechain_source: "none",
        },
      },
      {
        id: "limiter_filter",
        versioned_id: "limiter_filter",
        name: "4. Лимитер (-1.5 дБ)",
        summary: s4,
        description: s4,
        params: { threshold: -1.5, release_time: 60 },
      },
    ];
  }

  function determineTier(hw) {
    const { os: osVal, cpu_tier: cpu, gpu_type: gpu, ram_gb: ram } = hw;
    if (osVal === "macos_apple_silicon") {
      if (cpu === "apple_m4_pro" && ram >= 16) return "pro";
      if ((cpu === "apple_m2_m3" || cpu === "apple_m4_pro") && ram >= 16) return "strong";
      return "mid";
    }
    if (gpu === "nvidia_rtx" || gpu === "amd_rx" || gpu === "intel_arc") {
      if (cpu === "strong" && ram >= 32) return "pro";
      if (ram >= 16 && (cpu === "mid" || cpu === "strong")) return "strong";
      return "mid";
    }
    if (gpu === "nvidia_gtx") return "mid";
    if (cpu === "strong" && ram >= 16) return "mid";
    return "entry";
  }

  function pickEncoderCore(hw) {
    const { os: osVal, cpu_tier: cpu, gpu_type: gpu } = hw;
    if (osVal === "macos_apple_silicon") {
      return {
        obs_encoder_id: "com.apple.videotoolbox.videoencoder.ave.avc",
        human_name: "Apple VT H.264 Hardware Encoder",
        audio_encoder_id: "CoreAudio_AAC",
        encoder_preset: "hardware",
        preset_note: "Видео кодирует отдельный аппаратный блок чипа Apple Silicon, система остаётся тихой и отзывчивой.",
        is_hardware: true,
      };
    }
    if (osVal === "macos_intel") {
      if (gpu === "integrated" && cpu === "entry") {
        return {
          obs_encoder_id: "obs_x264",
          human_name: "x264 (программный, лёгкий пресет)",
          audio_encoder_id: "CoreAudio_AAC",
          encoder_preset: "ultrafast",
          preset_note: "На старом Intel Mac без отдельной видеокарты x264 ultrafast в 720p даёт самый стабильный поток без зависаний.",
          is_hardware: false,
        };
      }
      return {
        obs_encoder_id: "com.apple.videotoolbox.videoencoder.h264.gva",
        human_name: "Apple VT H.264 Hardware Encoder (Intel Mac)",
        audio_encoder_id: "CoreAudio_AAC",
        encoder_preset: "hardware",
        preset_note: "Аппаратное кодирование VideoToolbox разгружает процессор Intel Mac.",
        is_hardware: true,
      };
    }
    if (osVal === "windows") {
      if (gpu === "nvidia_rtx") {
        return {
          obs_encoder_id: "obs_nvenc_h264_tex",
          human_name: "NVIDIA NVENC H.264 (RTX)",
          audio_encoder_id: "ffmpeg_aac",
          encoder_preset: "p5",
          preset_note: "Отдельный чип NVENC на видеокарте RTX (пресет P5, Look-ahead выкл) держит чёткую картинку без падения FPS в играх.",
          is_hardware: true,
        };
      }
      if (gpu === "nvidia_gtx") {
        return {
          obs_encoder_id: "obs_nvenc_h264_tex",
          human_name: "NVIDIA NVENC H.264 (GTX)",
          audio_encoder_id: "ffmpeg_aac",
          encoder_preset: "p4",
          preset_note: "Аппаратный кодировщик NVENC (пресет P4) снимает нагрузку с процессора и держит стабильный поток.",
          is_hardware: true,
        };
      }
      if (gpu === "amd_rx") {
        return {
          obs_encoder_id: "h264_texture_amf",
          human_name: "AMD HW H.264 (AMF)",
          audio_encoder_id: "ffmpeg_aac",
          encoder_preset: "balanced",
          preset_note: "Аппаратный кодировщик AMD AMF (профиль Balanced) оставляет процессор свободным под игры и браузер.",
          is_hardware: true,
        };
      }
      if (gpu === "intel_arc") {
        return {
          obs_encoder_id: "obs_qsv11_v2",
          human_name: "Intel QuickSync H.264 (QSV)",
          audio_encoder_id: "ffmpeg_aac",
          encoder_preset: "TU4",
          preset_note: "Аппаратный блок Intel QuickSync даёт ровный поток с минимальной нагрузкой на процессор.",
          is_hardware: true,
        };
      }
      const preset = cpu === "entry" ? "ultrafast" : "veryfast";
      return {
        obs_encoder_id: "obs_x264",
        human_name: "x264 (" + preset + ", программный)",
        audio_encoder_id: "ffmpeg_aac",
        encoder_preset: preset,
        preset_note: "Без отдельной видеокарты включаем x264 (" + preset + ") и 720p 30 FPS, чтобы ноутбук справлялся без перегрева и пропуска кадров.",
        is_hardware: false,
      };
    }

    // Linux
    if (gpu === "nvidia_rtx" || gpu === "nvidia_gtx") {
      const preset = gpu === "nvidia_rtx" ? "p5" : "p4";
      return {
        obs_encoder_id: "ffmpeg_nvenc",
        human_name: "NVIDIA NVENC H.264 (Linux)",
        audio_encoder_id: "ffmpeg_aac",
        encoder_preset: preset,
        preset_note: "Аппаратное кодирование NVENC под Linux разгружает CPU.",
        is_hardware: true,
      };
    }
    if (gpu === "amd_rx" || gpu === "intel_arc") {
      return {
        obs_encoder_id: "ffmpeg_vaapi_tex",
        human_name: "VAAPI H.264 Hardware (Linux)",
        audio_encoder_id: "ffmpeg_aac",
        encoder_preset: "vaapi",
        preset_note: "Аппаратное кодирование VAAPI через видеокарту на Linux.",
        is_hardware: true,
      };
    }
    const lPreset = cpu === "entry" ? "ultrafast" : "veryfast";
    return {
      obs_encoder_id: "obs_x264",
      human_name: "x264 (" + lPreset + ", программный)",
      audio_encoder_id: "ffmpeg_aac",
      encoder_preset: lPreset,
      preset_note: "Универсальный x264 (" + lPreset + ") работает на любом дистрибутиве Linux.",
      is_hardware: false,
    };
  }

  function computeEncoderRecommendation(hardware, platform, formats) {
    const hw = normalizeHardware(hardware);
    const tier = determineTier(hw);
    const core = pickEncoderCore(hw);
    const upload = hw.upload_mbps;
    const gpu = hw.gpu_type;
    const osVal = hw.os;
    const ram = hw.ram_gb;

    const platformCap =
      platform && Object.prototype.hasOwnProperty.call(PLATFORMS_BY_ID, platform)
        ? PLATFORMS_BY_ID[platform].max_bitrate_kbps
        : 6000;

    let resolution = "1920x1080";
    let fps = 30;
    if (tier === "entry") {
      resolution = "1280x720";
      fps = 30;
    } else if (tier === "mid") {
      if ((gpu === "integrated" && hw.cpu_tier !== "strong") || upload < 8) {
        resolution = "1280x720";
        fps = 30;
      } else {
        resolution = "1920x1080";
        fps = 30;
      }
    } else {
      if (upload < 7) {
        resolution = "1280x720";
        fps = 30;
      } else if (upload < 11) {
        resolution = "1920x1080";
        fps = 30;
      } else {
        resolution = "1920x1080";
        fps = 60;
      }
    }

    if (Array.isArray(formats) && formats.includes("games_aaa") && (tier === "entry" || (ram <= 8 && gpu !== "nvidia_rtx"))) {
      resolution = "1280x720";
      fps = 30;
    }

    let resTarget;
    if (resolution === "1280x720" && fps <= 30) {
      resTarget = 3000;
    } else if (resolution === "1280x720") {
      resTarget = 4500;
    } else if (fps <= 30) {
      resTarget = osVal === "macos_apple_silicon" ? 5200 : 5000;
    } else {
      resTarget = platformCap <= 6000 ? 6000 : Math.min(7500, platformCap);
    }

    const uploadCap = Math.floor(upload * 650);
    const rawBitrate = Math.min(uploadCap, platformCap, resTarget);
    let bitrateKbps = Math.floor(rawBitrate / 100) * 100;
    if (bitrateKbps < 1200) {
      bitrateKbps = Math.max(800, Math.floor(uploadCap / 100) * 100);
    }
    bitrateKbps = Math.min(bitrateKbps, uploadCap, platformCap);
    if (bitrateKbps < 500) {
      bitrateKbps = Math.max(400, uploadCap);
    }

    const audioBitrateKbps = upload < 6 ? 128 : 160;

    return {
      obs_encoder_id: core.obs_encoder_id,
      human_name: core.human_name,
      audio_encoder_id: core.audio_encoder_id,
      resolution,
      base_canvas: "1920x1080",
      fps,
      bitrate_kbps: bitrateKbps,
      audio_bitrate_kbps: audioBitrateKbps,
      rate_control: "CBR",
      keyint_sec: 2,
      encoder_preset: core.encoder_preset,
      preset_note: core.preset_note,
    };
  }

  function statusLabel(status) {
    return {
      recommended: "Потянет отлично",
      possible_with_limits: "С ограничениями",
      not_recommended: "Тяжело для этой системы",
    }[status];
  }

  function assessFormats(hw, tier, enc) {
    const osVal = hw.os;
    const gpu = hw.gpu_type;
    const ram = hw.ram_gb;
    const cpu = hw.cpu_tier;
    const resShort = enc.resolution === "1920x1080" ? "1080p" : "720p";
    const baseStr = resShort + " " + enc.fps + " FPS, " + enc.bitrate_kbps + " кбит/с";

    const list = [];

    // 1. Just Chatting
    let jcReason;
    if (tier === "entry") {
      jcReason = "Камера, голос и виджеты требуют минимум ресурсов: даже базовый ноутбук спокойно вытянет такой эфир в 720p 30 FPS.";
    } else if (osVal === "macos_apple_silicon") {
      jcReason = "Аппаратный VideoToolbox на Apple Silicon ведёт болталку легко: картинка ровная, нагрузка минимальная.";
    } else {
      jcReason = "Система с большим запасом тянет камеру, микрофон с фильтрами, чат и донаты.";
    }
    list.push({
      id: "just_chatting",
      title: FORMATS_BY_ID.just_chatting.title,
      description: FORMATS_BY_ID.just_chatting.short_desc,
      status: "recommended",
      status_label: statusLabel("recommended"),
      reason: jcReason,
      suggested_settings: baseStr,
    });

    // 2. Movies & React
    let mrStatus, mrReason, mrSettings;
    if (tier === "entry" && ram <= 8) {
      mrStatus = "possible_with_limits";
      mrReason = "Потянет в 720p 30 FPS, если закрыть лишние вкладки браузера: 8 ГБ памяти быстро забиваются плеером и OBS вместе.";
      mrSettings = "720p 30 FPS, " + Math.min(enc.bitrate_kbps, 3000) + " кбит/с, закрыть лишние вкладки";
    } else {
      mrStatus = "recommended";
      mrReason =
        osVal === "macos_apple_silicon" && ram <= 8
          ? "Фильмы и YouTube в 1080p 30 FPS идут плавно через аппаратное кодирование; просто держи открытым один браузер с нужной вкладкой."
          : "Захват окна плеера или браузера даёт минимальную нагрузку, стрим пойдёт ровно без рассинхрона звука.";
      mrSettings = resShort + " 30 FPS, " + Math.min(enc.bitrate_kbps, 5200) + " кбит/с";
    }
    list.push({
      id: "movies_react",
      title: FORMATS_BY_ID.movies_react.title,
      description: FORMATS_BY_ID.movies_react.short_desc,
      status: mrStatus,
      status_label: statusLabel(mrStatus),
      reason: mrReason,
      suggested_settings: mrSettings,
    });

    // 3. Screen & Creative
    let scStatus, scReason, scSettings;
    if (tier === "entry" && ram <= 8) {
      scStatus = "possible_with_limits";
      scReason = "Презентации, браузер и лёгкие программы пойдут в 720p 30 FPS, тяжёлый монтаж или 3D-редакторы одновременно с OBS будут подтормаживать.";
      scSettings = "720p 30 FPS, " + Math.min(enc.bitrate_kbps, 3000) + " кбит/с";
    } else {
      scStatus = "recommended";
      scReason =
        ram <= 8
          ? "Показ экрана и рабочего софта работает стабильно. При 8 ГБ памяти закрывай лишние программы перед эфиром."
          : "Захват экрана и рабочих программ идёт плавно, текст и интерфейс остаются чёткими.";
      scSettings = resShort + " 30 FPS, " + Math.min(enc.bitrate_kbps, 5500) + " кбит/с";
    }
    list.push({
      id: "screen_creative",
      title: FORMATS_BY_ID.screen_creative.title,
      description: FORMATS_BY_ID.screen_creative.short_desc,
      status: scStatus,
      status_label: statusLabel(scStatus),
      reason: scReason,
      suggested_settings: scSettings,
    });

    // 4. Light Games
    let glStatus, glReason, glSettings;
    if (["nvidia_rtx", "nvidia_gtx", "amd_rx", "intel_arc"].includes(gpu)) {
      glStatus = "recommended";
      glReason = "Отдельная видеокарта берёт кодирование на себя, онлайн-игры и инди идут ровно без просадок.";
      glSettings = baseStr;
    } else if (osVal === "macos_apple_silicon" && ram >= 16) {
      glStatus = "recommended";
      glReason = "16 ГБ памяти и аппаратный VideoToolbox спокойно вытягивают нативные лёгкие игры в 1080p.";
      glSettings = baseStr;
    } else if (osVal === "macos_apple_silicon") {
      glStatus = "possible_with_limits";
      glReason = "На Mac с 8 ГБ общей памяти лёгкие игры пойдут в 720p или 1080p 30 FPS на средних настройках, следи за свободным ОЗУ.";
      glSettings = "720p–1080p 30 FPS, " + Math.min(enc.bitrate_kbps, 4500) + " кбит/с";
    } else if (gpu === "integrated" && cpu === "strong" && ram >= 16) {
      glStatus = "possible_with_limits";
      glReason = "Сильный процессор вытянет лёгкие 2D/инди-игры в 720p 30 FPS, в 3D-играх возможны просадки FPS без отдельной видеокарты.";
      glSettings = "720p 30 FPS, " + Math.min(enc.bitrate_kbps, 3000) + " кбит/с";
    } else {
      glStatus = "not_recommended";
      glReason = "Встроенной графике и программному кодированию x264 тяжело одновременно рендерить игру и отдавать поток: возможны лаги и пропуск кадров.";
      glSettings = "Лёгкий fallback: 720p 30 FPS, " + Math.min(enc.bitrate_kbps, 2800) + " кбит/с";
    }
    list.push({
      id: "games_light",
      title: FORMATS_BY_ID.games_light.title,
      description: FORMATS_BY_ID.games_light.short_desc,
      status: glStatus,
      status_label: statusLabel(glStatus),
      reason: glReason,
      suggested_settings: glSettings,
    });

    // 5. AAA Games
    let aaaStatus, aaaReason, aaaSettings;
    if (gpu === "nvidia_rtx" && ram >= 16 && (cpu === "mid" || cpu === "strong")) {
      aaaStatus = "recommended";
      aaaReason = "Видеокарта RTX с NVENC и 16+ ГБ памяти созданы под тяжёлые 3D-игры: поток идёт в 1080p 60 FPS без сильной потери кадров.";
      aaaSettings = baseStr;
    } else if ((gpu === "amd_rx" || gpu === "intel_arc") && ram >= 16 && (cpu === "mid" || cpu === "strong")) {
      aaaStatus = "recommended";
      aaaReason = "Аппаратный кодировщик видеокарты и 16+ ГБ памяти уверенно держат современные игры в Full HD.";
      aaaSettings = baseStr;
    } else if (["nvidia_gtx", "nvidia_rtx", "amd_rx", "intel_arc"].includes(gpu)) {
      aaaStatus = "possible_with_limits";
      aaaReason = "Стрим тяжёлых игр возможен в 1080p 30 FPS или 720p 60 FPS при средних настройках графики и ограничении FPS в игре.";
      aaaSettings = "1080p 30 FPS или 720p 60 FPS, " + Math.min(enc.bitrate_kbps, 5000) + " кбит/с";
    } else if (osVal === "macos_apple_silicon" && ram >= 16 && (cpu === "apple_m2_m3" || cpu === "apple_m4_pro")) {
      aaaStatus = "possible_with_limits";
      aaaReason = "Мощности чипа хватит для 1080p 30 FPS или стрима с консоли через карту захвата, но часть Windows-новинок на macOS просто отсутствует.";
      aaaSettings = "1080p 30 FPS, " + Math.min(enc.bitrate_kbps, 5000) + " кбит/с";
    } else {
      aaaStatus = "not_recommended";
      aaaReason =
        osVal === "macos_apple_silicon" && ram <= 8
          ? "8 ГБ общей памяти на Mac M1 и встроенная графика быстро упрутся в лимит при запуске тяжёлых 3D-игр вместе с OBS."
          : "Для современных тяжёлых 3D-игр со стримом нужна отдельная видеокарта и от 16 ГБ оперативной памяти.";
      aaaSettings = "Лёгкий fallback: 720p 30 FPS, " + Math.min(enc.bitrate_kbps, 2800) + " кбит/с";
    }
    list.push({
      id: "games_aaa",
      title: FORMATS_BY_ID.games_aaa.title,
      description: FORMATS_BY_ID.games_aaa.short_desc,
      status: aaaStatus,
      status_label: statusLabel(aaaStatus),
      reason: aaaReason,
      suggested_settings: aaaSettings,
    });

    return list;
  }

  function analyzeHardware(rawHardware, platform) {
    const hw = normalizeHardware(rawHardware);
    const tier = determineTier(hw);
    const enc = computeEncoderRecommendation(hw, platform || null, null);
    const micChain = getMicFilterChain(hw.mic_type);
    const formatsAssessment = assessFormats(hw, tier, enc);

    const tierLabels = {
      entry: "Базовый старт",
      mid: "Уверенный старт",
      strong: "Сильная система",
      pro: "Профессиональный запас",
    };

    const resLabel = enc.resolution === "1920x1080" ? "1080p" : "720p";
    const osLabel = OS_BY_ID[hw.os].label;

    let headline, summary;
    if (tier === "pro") {
      headline = "Отличный комп для стримов: " + resLabel + " " + enc.fps + " FPS без компромиссов";
      summary = "Система на " + osLabel + " с запасом тянет игры, болталки, реакции и рабочие эфиры. Настроим аппаратный " + enc.human_name + " на " + enc.bitrate_kbps + " кбит/с.";
    } else if (tier === "strong") {
      headline = "Сильная база для стримов: комфортные " + resLabel + " " + enc.fps + " FPS";
      summary = "Компьютер на " + osLabel + " спокойно потянет выбранные форматы. Кодирование пойдёт через " + enc.human_name + " (" + enc.bitrate_kbps + " кбит/с).";
    } else if (tier === "mid") {
      headline = "Хороший старт: стабильный эфир в " + resLabel + " " + enc.fps + " FPS";
      summary = "На " + osLabel + " оптимальный режим для ровной картинки без лагов: " + resLabel + " " + enc.fps + " FPS, кодировщик " + enc.human_name + ", " + enc.bitrate_kbps + " кбит/с.";
    } else {
      headline = "Можно стартовать уже сегодня в лёгком режиме " + resLabel + " " + enc.fps + " FPS";
      summary = "Для этого устройства на " + osLabel + " подберём бережный профиль (" + enc.human_name + ", " + enc.bitrate_kbps + " кбит/с): болталка, видео и экран пойдут ровно.";
    }

    const warnings = [];
    if (hw.ram_gb <= 8) {
      warnings.push("У тебя 8 ГБ оперативной памяти: перед выходом в эфир закрывай лишние вкладки браузера, Telegram Desktop с десятком чатов и тяжёлые фоновые программы.");
    }
    if (hw.upload_mbps < 10) {
      warnings.push("Скорость отдачи " + hw.upload_mbps + " Мбит/с довольно скромная, поэтому битрейт аккуратно ограничен до " + enc.bitrate_kbps + " кбит/с. Если есть возможность, подключи интернет по кабелю вместо Wi-Fi.");
    }
    if (hw.camera_type === "none") {
      warnings.push("Ты выбрал старт без камеры: соберём чистые сцены без слоя вебки, камеру всегда сможешь добавить позже.");
    }
    if (hw.camera_type === "iphone_continuity" && hw.os !== "macos_apple_silicon" && hw.os !== "macos_intel") {
      warnings.push("Штатная Continuity Camera для iPhone работает на macOS. На твоей ОС телефон подключается через бесплатные Camo или DroidCam, шаг добавим в инструкцию.");
    }
    if (hw.os === "macos_apple_silicon" || hw.os === "macos_intel") {
      warnings.push("После первого запуска OBS macOS запросит разрешения на «Запись экрана», «Камеру» и «Микрофон» в Системных настройках. Это делается один раз за минуту.");
    }
    if (hw.os === "windows" && hw.gpu_type === "integrated") {
      warnings.push("Отдельной видеокарты нет, поэтому выставляем 720p 30 FPS (x264): картинка останется чёткой, а ноутбук избежит перегрева.");
    }

    const monitorTip =
      hw.monitors_count === 1
        ? "У тебя 1 монитор: удобнее всего открыть чат зрителей на телефоне рядом с экраном и включить виджет чата в OBS. В играх ставь режим «Окно без рамки», чтобы быстро переключаться клавишами."
        : "У тебя " + hw.monitors_count + " монитора: держи игру, фильм или рабочее окно на главном экране, а OBS, чат зрителей и ленту донатов вынеси на второй.";

    return {
      tier,
      tier_label: tierLabels[tier],
      headline,
      summary,
      warnings,
      monitor_tip: monitorTip,
      encoder_recommendation: enc,
      mic_chain_summary: micChain,
      mic_label: MIC_BY_ID[hw.mic_type].label,
      formats_assessment: formatsAssessment,
      normalized_hardware: hw,
    };
  }

  // ---------------------------------------------------------------------------
  // OBS Profile & Scene Collection Builders (100% parity with engine/)
  // ---------------------------------------------------------------------------

  function makeProfileName(channelName, encoder) {
    const slug = safeSlug(channelName, "MyStream", 24);
    const resTag = encoder.resolution === "1920x1080" ? "1080p" : "720p";
    const fps = parseInt(encoder.fps, 10) || 30;
    return slug + "_" + resTag + fps;
  }

  function parseResolution(res) {
    const parts = String(res || "1920x1080").toLowerCase().split("x");
    const w = parseInt(parts[0], 10);
    const h = parseInt(parts[1], 10);
    return [Number.isFinite(w) ? w : 1920, Number.isFinite(h) ? h : 1080];
  }

  function buildBasicIni(profileName, hw, plan, encoder) {
    const [baseW, baseH] = parseResolution(encoder.base_canvas);
    const [outW, outH] = parseResolution(encoder.resolution);
    const fps = parseInt(encoder.fps, 10) || 30;
    const audioBr = parseInt(encoder.audio_bitrate_kbps, 10) || 160;
    const obsEncoderId = encoder.obs_encoder_id || "obs_x264";
    const audioEncoderId =
      encoder.audio_encoder_id || (hw.os.startsWith("macos") ? "CoreAudio_AAC" : "ffmpeg_aac");
    const vodTrackEnabled = plan.separate_music_audio && plan.platform === "twitch" ? "true" : "false";

    return [
      "[General]",
      "Name=" + profileName,
      "",
      "[Video]",
      "BaseCX=" + baseW,
      "BaseCY=" + baseH,
      "OutputCX=" + outW,
      "OutputCY=" + outH,
      "FPSType=0",
      "FPSCommon=" + fps,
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
      "Encoder=" + obsEncoderId,
      "AudioEncoder=" + audioEncoderId,
      "TrackIndex=1",
      "VodTrackEnabled=" + vodTrackEnabled,
      "VodTrackIndex=2",
      "Track1Bitrate=" + audioBr,
      "Track2Bitrate=" + audioBr,
      "Track3Bitrate=" + audioBr,
      "RecType=Standard",
      "RecFormat2=mkv",
      "RecTracks=1",
      "RecEncoder=none",
      "RecAudioEncoder=" + audioEncoderId,
      "",
      "[Hotkeys]",
      'OBSBasic.StartStreaming={"bindings":[]}',
      'OBSBasic.StopStreaming={"bindings":[]}',
      'OBSBasic.StartRecording={"bindings":[]}',
      'OBSBasic.StopRecording={"bindings":[]}',
      "",
    ].join("\n");
  }

  function buildServiceJson(plan) {
    const plat = PLATFORMS_BY_ID[plan.platform] || PLATFORMS_BY_ID.twitch;
    if (plat.rtmp_type === "rtmp_common") {
      return {
        type: "rtmp_common",
        settings: {
          service: plat.rtmp_service,
          server: plat.rtmp_server,
          protocol: plat.rtmp_protocol,
          key: "",
          bwtest: false,
        },
      };
    }
    return {
      type: "rtmp_custom",
      settings: {
        server: plat.rtmp_server,
        key: "",
        use_auth: false,
        bwtest: false,
      },
    };
  }

  function buildStreamEncoderJson(hw, encoder) {
    const encId = encoder.obs_encoder_id || "obs_x264";
    const bitrate = parseInt(encoder.bitrate_kbps, 10) || 4500;
    const keyint = parseInt(encoder.keyint_sec, 10) || 2;
    const preset = encoder.encoder_preset || "";

    if (encId.startsWith("com.apple.videotoolbox")) {
      let maxBr = Math.min(bitrate + 300, Math.floor(hw.upload_mbps * 650));
      if (maxBr < bitrate) maxBr = bitrate;
      return {
        rate_control: "CBR",
        bitrate,
        limit_bitrate: true,
        max_bitrate: maxBr,
        max_bitrate_window: 1.5,
        keyint_sec: keyint,
        profile: "high",
        bframes: true,
      };
    }
    if (encId === "obs_nvenc_h264_tex" || encId === "ffmpeg_nvenc") {
      const isRtx = hw.gpu_type === "nvidia_rtx";
      return {
        rate_control: "CBR",
        bitrate,
        keyint_sec: keyint,
        preset2: preset || (isRtx ? "p5" : "p4"),
        tuning: "hq",
        multipass: isRtx ? "qres" : "disabled",
        profile: "high",
        lookahead: false,
        psycho_aq: true,
        bf: 2,
      };
    }
    if (encId === "h264_texture_amf") {
      return {
        rate_control: "CBR",
        bitrate,
        keyint_sec: keyint,
        preset: preset || "balanced",
        profile: "high",
        bf: 2,
      };
    }
    if (encId === "obs_qsv11_v2") {
      return {
        rate_control: "CBR",
        bitrate,
        keyint_sec: keyint,
        target_usage: preset || "TU4",
        profile: "high",
        bframes: 2,
      };
    }
    if (encId === "ffmpeg_vaapi_tex") {
      return {
        rate_control: "CBR",
        bitrate,
        keyint_sec: keyint,
        profile: 100,
      };
    }
    return {
      rate_control: "CBR",
      bitrate,
      keyint_sec: keyint,
      preset: preset || (hw.cpu_tier === "entry" ? "ultrafast" : "veryfast"),
      profile: "main",
      tune: "zerolatency",
    };
  }

  function makeObsSource(opts) {
    const obj = {
      prev_ver: OBS_PREV_VER,
      name: opts.name,
      uuid: makeUuid(opts.uuid_key || opts.name),
      id: opts.source_id,
      versioned_id: opts.versioned_id || opts.source_id,
      settings: opts.settings || {},
      mixers: opts.mixers !== undefined ? opts.mixers : 0,
      sync: 0,
      flags: 0,
      volume: opts.volume !== undefined ? opts.volume : 1.0,
      balance: 0.5,
      enabled: true,
      muted: Boolean(opts.muted),
      "push-to-mute": false,
      "push-to-mute-delay": 0,
      "push-to-talk": false,
      "push-to-talk-delay": 0,
      hotkeys: opts.hotkeys || {},
      deinterlace_mode: 0,
      deinterlace_field_order: 0,
      monitoring_type: opts.monitoring_type || 0,
      monitoring_enabled: Boolean(opts.monitoring_enabled),
    };
    if (opts.filters && opts.filters.length > 0) {
      obj.filters = opts.filters;
    }
    return obj;
  }

  function makeFilterObj(opts) {
    return {
      prev_ver: OBS_PREV_VER,
      name: opts.name,
      uuid: makeUuid(opts.uuid_key || opts.name),
      id: opts.filter_id,
      versioned_id: opts.versioned_id || opts.filter_id,
      settings: opts.settings || {},
      mixers: 0,
      sync: 0,
      flags: 0,
      volume: 1.0,
      balance: 0.5,
      enabled: true,
      muted: false,
      "push-to-mute": false,
      "push-to-mute-delay": 0,
      "push-to-talk": false,
      "push-to-talk-delay": 0,
      hotkeys: {},
      deinterlace_mode: 0,
      deinterlace_field_order: 0,
      monitoring_type: 0,
      monitoring_enabled: false,
    };
  }

  function makeSceneItem(opts) {
    return {
      name: opts.source.name,
      source_uuid: opts.source.uuid,
      visible: true,
      locked: Boolean(opts.locked),
      rot: 0.0,
      pos: { x: Number(opts.pos_x || 0), y: Number(opts.pos_y || 0) },
      scale: { x: 1.0, y: 1.0 },
      align: 5,
      bounds_type: opts.bounds_type || 0,
      bounds_align: 0,
      bounds_crop: Boolean(opts.bounds_crop),
      bounds: { x: Number(opts.bounds_x || 0), y: Number(opts.bounds_y || 0) },
      crop_left: 0,
      crop_top: 0,
      crop_right: 0,
      crop_bottom: 0,
      id: opts.item_id,
      group_item_backup: false,
      scale_filter: opts.scale_filter || "disable",
      blend_method: "default",
      blend_type: "normal",
    };
  }

  function hotkeyBinding(osVal, keyCode) {
    const shortKey = keyCode.replace("OBS_KEY_", "");
    if (osVal === "macos_apple_silicon" || osVal === "macos_intel") {
      return [
        { control: true, alt: true, key: keyCode },
        "Control + Option + " + shortKey,
      ];
    }
    return [
      { control: true, shift: true, key: keyCode },
      "Ctrl + Shift + " + shortKey,
    ];
  }

  function cameraPipRect(cameraShape, cameraCorner) {
    const w = cameraShape === "circle" ? 320.0 : 384.0;
    const h = cameraShape === "circle" ? 320.0 : 216.0;
    const margin = 32.0;
    if (cameraCorner === "bottom_left") return [margin, 1080.0 - margin - h, w, h];
    if (cameraCorner === "top_right") return [1920.0 - margin - w, margin, w, h];
    return [1920.0 - margin - w, 1080.0 - margin - h, w, h];
  }

  function chatRect(chatPos, hasCamera, cameraCorner, isPipScene) {
    const w = 440.0;
    const h = 520.0;
    const margin = 32.0;
    if (chatPos === "bottom_left") {
      let y = 1080.0 - margin - h;
      if (hasCamera && isPipScene && cameraCorner === "bottom_left") y = 180.0;
      return [margin, y];
    }
    if (chatPos === "top_right") {
      let y = margin;
      if (hasCamera && isPipScene && cameraCorner === "top_right") y = 380.0;
      return [1920.0 - margin - w, y];
    }
    let y = 1080.0 - margin - h;
    if (hasCamera && isPipScene && cameraCorner === "bottom_right") y = 180.0;
    return [1920.0 - margin - w, y];
  }

  function generateSceneCollection(hw, plan) {
    const osVal = hw.os;
    const isMac = osVal === "macos_apple_silicon" || osVal === "macos_intel";
    const isWin = osVal === "windows";
    const safeChannel = safeSlug(plan.channel_name, "MyStream", 32);
    const collectionName = safeChannel + "_Scenes";
    const sceneFilename = "scenes/" + collectionName + ".json";
    const hasCamera = hw.camera_type !== "none";

    // Mic source strictly OS-native
    let micId, micSettings;
    if (isMac) {
      micId = "coreaudio_input_capture";
      micSettings = { device_id: "default" };
    } else if (isWin) {
      micId = "wasapi_input_capture";
      micSettings = { device_id: "default", use_device_timing: false };
    } else {
      micId = "pulse_input_capture";
      micSettings = { device_id: "default" };
    }

    const [muteHk, muteLabel] = hotkeyBinding(osVal, "OBS_KEY_M");
    const micFiltersMeta = getMicFilterChain(hw.mic_type);
    const micObsFilters = micFiltersMeta.map((f, idx) =>
      makeFilterObj({
        name: f.name,
        uuid_key: "mic-filter-" + (idx + 1) + "-" + f.id,
        filter_id: f.id,
        versioned_id: f.versioned_id,
        settings: { ...f.params },
      })
    );

    const micSource = makeObsSource({
      name: "Микрофон",
      uuid_key: "aux-audio-mic",
      source_id: micId,
      versioned_id: micId,
      settings: micSettings,
      mixers: 63,
      volume: 1.0,
      hotkeys: {
        "libobs.mute": [muteHk],
        "libobs.unmute": [muteHk],
        "libobs.push-to-mute": [],
        "libobs.push-to-talk": [],
      },
      filters: micObsFilters,
    });

    const nonSceneSources = [];
    const sourceMetaByUuid = {};
    const referencedAssets = [];

    function registerSource(src, kind, note) {
      nonSceneSources.push(src);
      sourceMetaByUuid[src.uuid] = {
        name: src.name,
        kind,
        obs_id: src.versioned_id,
        note,
      };
      return src;
    }

    // Background color
    const bgSource = registerSource(
      makeObsSource({
        name: "Тёмный фон студии",
        uuid_key: "source-bg-dark",
        source_id: "color_source",
        versioned_id: "color_source_v3",
        settings: { color: 4279046669, width: 1920, height: 1080 },
      }),
      "background",
      "Базовый тёмный фон 1920x1080"
    );

    // Camera source ONLY if camera_type !== "none"
    let camSource = null;
    if (hasCamera) {
      const camLabel = CAMERA_BY_ID[hw.camera_type].label;
      let camId, camSettings;
      if (isMac) {
        camId = "av_capture_input_v2";
        const preset = ["usb_1080p", "usb_4k", "iphone_continuity", "dslr_capture"].includes(hw.camera_type)
          ? "AVCaptureSessionPreset1920x1080"
          : "AVCaptureSessionPreset1280x720";
        camSettings = { device: "", use_preset: true, preset, enable_audio: false };
      } else if (isWin) {
        camId = "dshow_input";
        camSettings = { video_device_id: "", res_type: 0, audio_output_mode: 0 };
      } else {
        camId = "v4l2_input";
        camSettings = { device_id: "/dev/video0", auto_reset: false };
      }

      const camFilters = [];
      if (plan.camera_shape === "rounded") {
        referencedAssets.push("assets/cam_mask_rounded.png");
        camFilters.push(
          makeFilterObj({
            name: "Маска камеры (скругление)",
            uuid_key: "cam-filter-mask-rounded",
            filter_id: "mask_filter",
            versioned_id: "mask_filter_v2",
            settings: {
              type: "mask_alpha_filter.effect",
              image_path: "assets/cam_mask_rounded.png",
              color: 4294967295,
              opacity: 1.0,
              stretch: true,
            },
          })
        );
      } else if (plan.camera_shape === "circle") {
        referencedAssets.push("assets/cam_mask_circle.png");
        camFilters.push(
          makeFilterObj({
            name: "Маска камеры (кружок)",
            uuid_key: "cam-filter-mask-circle",
            filter_id: "mask_filter",
            versioned_id: "mask_filter_v2",
            settings: {
              type: "mask_alpha_filter.effect",
              image_path: "assets/cam_mask_circle.png",
              color: 4294967295,
              opacity: 1.0,
              stretch: false,
            },
          })
        );
      } else if (plan.camera_shape === "chromakey") {
        camFilters.push(
          makeFilterObj({
            name: "Хромакей (зелёный фон)",
            uuid_key: "cam-filter-chromakey",
            filter_id: "chroma_key_filter",
            versioned_id: "chroma_key_filter_v2",
            settings: {
              key_color_type: "green",
              similarity: 400,
              smoothness: 80,
              spill: 100,
              opacity: 1.0,
            },
          })
        );
      }

      camSource = registerSource(
        makeObsSource({
          name: "Камера (" + camLabel + ")",
          uuid_key: "source-camera",
          source_id: camId,
          versioned_id: camId,
          settings: camSettings,
          mixers: 0,
          volume: 0.0,
          muted: true,
          filters: camFilters,
        }),
        "camera",
        "Выбери своё устройство в свойствах источника"
      );
    }

    // Desktop audio (macOS uses sck_audio_capture scene item, Win/Linux use global DesktopAudioDevice1)
    let desktopAudioDevice = null;
    let macosDesktopAudioSource = null;
    if (isMac) {
      macosDesktopAudioSource = registerSource(
        makeObsSource({
          name: "Звук системы (macOS)",
          uuid_key: "source-macos-desktop-audio",
          source_id: "sck_audio_capture",
          versioned_id: "sck_audio_capture",
          settings: { type: 0 },
          mixers: 63,
          volume: 0.7,
        }),
        "audio",
        "Системный звук macOS через ScreenCaptureKit"
      );
    } else if (isWin) {
      desktopAudioDevice = makeObsSource({
        name: "Звук компьютера",
        uuid_key: "desktop-audio-win",
        source_id: "wasapi_output_capture",
        versioned_id: "wasapi_output_capture",
        settings: { device_id: "default" },
        mixers: 63,
        volume: 0.7,
      });
    } else {
      desktopAudioDevice = makeObsSource({
        name: "Звук компьютера",
        uuid_key: "desktop-audio-linux",
        source_id: "pulse_output_capture",
        versioned_id: "pulse_output_capture",
        settings: { device_id: "default" },
        mixers: 63,
        volume: 0.7,
      });
    }

    // Separate music/browser audio track (mixer 1 live only, excluded from VOD track 2)
    let musicSource = null;
    if (plan.separate_music_audio) {
      const musicFilters = [
        makeFilterObj({
          name: "Лимитер музыки (-12 дБ)",
          uuid_key: "music-limiter",
          filter_id: "limiter_filter",
          versioned_id: "limiter_filter",
          settings: { threshold: -12.0, release_time: 60 },
        }),
        makeFilterObj({
          name: "Дакинг под голос (Sidechain)",
          uuid_key: "music-ducking",
          filter_id: "compressor_filter",
          versioned_id: "compressor_filter",
          settings: {
            ratio: 4.0,
            threshold: -30.0,
            attack_time: 25,
            release_time: 400,
            output_gain: 0.0,
            sidechain_source: micSource.name,
          },
        }),
      ];
      if (isMac) {
        musicSource = registerSource(
          makeObsSource({
            name: "Музыка / Браузер (отдельно)",
            uuid_key: "source-music-audio",
            source_id: "sck_audio_capture",
            versioned_id: "sck_audio_capture",
            settings: { type: 2, application: "" },
            mixers: 1,
            volume: 0.35,
            filters: musicFilters,
          }),
          "audio",
          "Отдельная дорожка (не попадает в VOD-запись), с автоприглушением под голос"
        );
      } else if (isWin) {
        musicSource = registerSource(
          makeObsSource({
            name: "Музыка / Браузер (отдельно)",
            uuid_key: "source-music-audio",
            source_id: "wasapi_process_output_capture",
            versioned_id: "wasapi_process_output_capture",
            settings: { window: "" },
            mixers: 1,
            volume: 0.35,
            filters: musicFilters,
          }),
          "audio",
          "Захват звука конкретного браузера или плеера на отдельную дорожку"
        );
      } else {
        musicSource = registerSource(
          makeObsSource({
            name: "Музыка / Браузер (отдельно)",
            uuid_key: "source-music-audio",
            source_id: "pulse_output_capture",
            versioned_id: "pulse_output_capture",
            settings: { device_id: "default" },
            mixers: 1,
            volume: 0.35,
            filters: musicFilters,
          }),
          "audio",
          "Отдельная дорожка музыки с автоприглушением под голос"
        );
      }
    }

    // Donations browser_source
    let donationSource = null;
    if (plan.want_donations && plan.donation_service !== "none") {
      const label = plan.donation_service === "echo" ? "Донаты (Echo)" : "Донаты (DonationAlerts)";
      donationSource = registerSource(
        makeObsSource({
          name: label,
          uuid_key: "source-donations",
          source_id: "browser_source",
          versioned_id: "browser_source",
          settings: {
            url: plan.donation_widget_url || "about:blank",
            width: 800,
            height: 400,
            fps: 30,
            fps_custom: true,
            reroute_audio: true,
            shutdown: false,
            restart_when_active: false,
          },
          mixers: 63,
          volume: 0.65,
          monitoring_type: 2,
          monitoring_enabled: true,
        }),
        "donations",
        plan.donation_widget_url ? "Ссылка на виджет алертов уже подключена" : "Вставь ссылку виджета из кабинета Echo"
      );
    }

    // Chat browser_source
    let chatSource = null;
    if (plan.want_chat_overlay) {
      const chatUrl =
        plan.chat_widget_url ||
        (plan.platform === "twitch"
          ? "https://giambaj.it/twitch/jchat/v2/?channel=" + encodeURIComponent(safeChannel.toLowerCase()) + "&size=1&font=0&animate=true&hide_commands=true&shadow=2"
          : "about:blank");
      chatSource = registerSource(
        makeObsSource({
          name: "Чат зрителей",
          uuid_key: "source-chat-overlay",
          source_id: "browser_source",
          versioned_id: "browser_source",
          settings: {
            url: chatUrl,
            css: CHAT_CSS,
            width: 440,
            height: 520,
            fps: 30,
            fps_custom: true,
            reroute_audio: false,
            shutdown: true,
            restart_when_active: false,
          },
          mixers: 0,
          volume: 0.0,
          muted: true,
        }),
        "chat",
        plan.chat_widget_url ? "Виджет чата с твоей ссылкой" : "Прозрачный чат поверх экрана"
      );
    }

    function buildCaptureSource(kindId) {
      if (isMac) {
        if (kindId === "screen_creative") {
          return [
            makeObsSource({
              name: "Захват экрана (macOS)",
              uuid_key: "capture-" + kindId,
              source_id: "screen_capture",
              versioned_id: "screen_capture",
              settings: { type: 0, show_cursor: true, hide_obs: true },
            }),
            "Полный экран macOS (ScreenCaptureKit)",
          ];
        }
        const capName = kindId === "movies_react" ? "Окно фильма / браузера" : "Окно игры (macOS)";
        const filters =
          kindId === "movies_react"
            ? [
                makeFilterObj({
                  name: "Лимитер видео (-12 дБ)",
                  uuid_key: "movie-limiter",
                  filter_id: "limiter_filter",
                  versioned_id: "limiter_filter",
                  settings: { threshold: -12.0, release_time: 60 },
                }),
                makeFilterObj({
                  name: "Дакинг видео под голос",
                  uuid_key: "movie-ducking",
                  filter_id: "compressor_filter",
                  versioned_id: "compressor_filter",
                  settings: {
                    ratio: 4.5,
                    threshold: -30.0,
                    attack_time: 25,
                    release_time: 450,
                    output_gain: 0.0,
                    sidechain_source: micSource.name,
                  },
                }),
              ]
            : [];
        return [
          makeObsSource({
            name: capName,
            uuid_key: "capture-" + kindId,
            source_id: "screen_capture",
            versioned_id: "screen_capture",
            settings: { type: 1, window: 0, show_cursor: kindId !== "movies_react", hide_obs: true },
            mixers: 1,
            volume: kindId === "movies_react" ? 0.38 : 0.75,
            filters,
          }),
          kindId === "movies_react" ? "Захват окна браузера/плеера с автоприглушением под голос" : "Захват окна игры на macOS",
        ];
      }

      if (isWin) {
        if (kindId === "games_light" || kindId === "games_aaa") {
          return [
            makeObsSource({
              name: kindId === "games_aaa" ? "Захват игры 3D" : "Захват игры",
              uuid_key: "capture-" + kindId,
              source_id: "game_capture",
              versioned_id: "game_capture",
              settings: { capture_mode: "any_fullscreen", capture_cursor: true, anti_cheat_hook: true },
            }),
            "Автоматический захват полноэкранной игры (Game Capture)",
          ];
        }
        if (kindId === "movies_react") {
          return [
            makeObsSource({
              name: "Окно фильма / браузера",
              uuid_key: "capture-" + kindId,
              source_id: "window_capture",
              versioned_id: "window_capture",
              settings: { window: "", method: 2, cursor: false },
            }),
            "Захват окна браузера или плеера (Window Capture)",
          ];
        }
        return [
          makeObsSource({
            name: "Захват экрана",
            uuid_key: "capture-" + kindId,
            source_id: "monitor_capture",
            versioned_id: "monitor_capture",
            settings: { monitor: 0, capture_cursor: true },
          }),
          "Захват основного монитора (Display Capture)",
        ];
      }

      // Linux (PipeWire)
      const linuxNames = {
        movies_react: "Окно фильма / браузера",
        games_light: "Захват игры (PipeWire)",
        games_aaa: "Захват игры 3D (PipeWire)",
        screen_creative: "Захват экрана (PipeWire)",
      };
      return [
        makeObsSource({
          name: linuxNames[kindId] || "Захват экрана (PipeWire)",
          uuid_key: "capture-" + kindId,
          source_id: "pipewire-screen-capture-source",
          versioned_id: "pipewire-screen-capture-source",
          settings: { ShowCursor: kindId !== "movies_react" },
        }),
        "Захват экрана или окна через PipeWire",
      ];
    }

    // Build ordered scenes matching engine/obs_scenes.py
    const plannedScenes = [];
    if (plan.include_starting_screen) {
      plannedScenes.push(["starting", "Скоро начнём", "assets/screen_starting.png"]);
    }
    const bothGames = plan.formats.includes("games_light") && plan.formats.includes("games_aaa");
    plan.formats.forEach((fid) => {
      let title = FORMATS_BY_ID[fid].default_scene_name;
      if (fid === "games_light" && bothGames) title = "Лёгкие игры";
      if (fid === "games_aaa" && bothGames) title = "Тяжёлые игры (3D)";
      plannedScenes.push([fid, title, ""]);
    });
    if (plan.include_brb_screen) {
      plannedScenes.push(["brb", "Пауза (Отошёл)", "assets/screen_brb.png"]);
    }
    if (plan.include_ending_screen) {
      plannedScenes.push(["ending", "Конец стрима", "assets/screen_ending.png"]);
    }

    const sceneSources = [];
    const sceneOrder = [];
    const scenesMeta = [];
    const hotkeysMeta = [];
    let primarySceneName = null;

    plannedScenes.forEach(([kindId, baseTitle, screenAsset], i) => {
      const idx = i + 1;
      const sceneName = String(idx).padStart(2, "0") + ". " + baseTitle;
      if (!primarySceneName && !["starting", "brb", "ending"].includes(kindId)) {
        primarySceneName = sceneName;
      }

      const items = [];
      let nextItemId = 1;
      const sceneSourceSummaries = [];

      function addItem(src, opts) {
        items.push(makeSceneItem({ item_id: nextItemId++, source: src, ...(opts || {}) }));
        sceneSourceSummaries.push({ ...sourceMetaByUuid[src.uuid] });
      }

      if (["starting", "brb", "ending"].includes(kindId)) {
        referencedAssets.push(screenAsset);
        const imgSrc = registerSource(
          makeObsSource({
            name: "Заставка: " + baseTitle,
            uuid_key: "source-screen-" + kindId,
            source_id: "image_source",
            versioned_id: "image_source",
            settings: { file: screenAsset, unload: true, linear_alpha: false },
          }),
          "screen_image",
          "Стартовая графика (" + screenAsset + ")"
        );
        addItem(imgSrc, { pos_x: 0, pos_y: 0, bounds_type: 2, bounds_x: 1920, bounds_y: 1080, locked: true });
        if (musicSource && (kindId === "starting" || kindId === "brb")) {
          addItem(musicSource, { locked: true });
        }
        if (donationSource && kindId === "brb") {
          addItem(donationSource, { pos_x: 560, pos_y: 40 });
        }
      } else if (kindId === "just_chatting") {
        addItem(bgSource, { locked: true });
        if (camSource) {
          addItem(camSource, { pos_x: 0, pos_y: 0, bounds_type: 3, bounds_x: 1920, bounds_y: 1080, bounds_crop: true, scale_filter: "bicubic" });
        }
        if (macosDesktopAudioSource) addItem(macosDesktopAudioSource, { locked: true });
        if (musicSource) addItem(musicSource, { locked: true });
        if (chatSource) {
          const [cx, cy] = chatRect(plan.chat_position, hasCamera, plan.camera_corner, false);
          addItem(chatSource, { pos_x: cx, pos_y: cy });
        }
        if (donationSource) addItem(donationSource, { pos_x: 560, pos_y: 40 });
      } else {
        addItem(bgSource, { locked: true });
        const [rawCap, capNote] = buildCaptureSource(kindId);
        const capSrc = registerSource(rawCap, "capture", capNote);
        addItem(capSrc, { pos_x: 0, pos_y: 0, bounds_type: 2, bounds_x: 1920, bounds_y: 1080, scale_filter: "bicubic" });
        if (macosDesktopAudioSource) addItem(macosDesktopAudioSource, { locked: true });
        if (musicSource) addItem(musicSource, { locked: true });
        if (camSource) {
          const [px, py, pw, ph] = cameraPipRect(plan.camera_shape, plan.camera_corner);
          addItem(camSource, { pos_x: px, pos_y: py, bounds_type: 3, bounds_x: pw, bounds_y: ph, bounds_crop: true, scale_filter: "bicubic" });
        }
        if (chatSource) {
          const [cx, cy] = chatRect(plan.chat_position, hasCamera, plan.camera_corner, true);
          addItem(chatSource, { pos_x: cx, pos_y: cy });
        }
        if (donationSource) addItem(donationSource, { pos_x: 560, pos_y: 40 });
      }

      const sceneHotkeys = {};
      let hkLabel = "";
      if (idx <= 9) {
        const [hkDict, label] = hotkeyBinding(osVal, "OBS_KEY_" + idx);
        hkLabel = label;
        sceneHotkeys["OBSBasic.SelectScene"] = [hkDict];
        hotkeysMeta.push({ action: "Сцена «" + sceneName + "»", keys: hkLabel, scene_name: sceneName });
      }

      sceneSources.push(
        makeObsSource({
          name: sceneName,
          uuid_key: "scene-" + idx + "-" + kindId,
          source_id: "scene",
          versioned_id: "scene",
          settings: { id_counter: nextItemId, custom_size: false, items },
          hotkeys: sceneHotkeys,
        })
      );
      sceneOrder.push({ name: sceneName });
      scenesMeta.push({
        name: sceneName,
        format_id: kindId,
        hotkey: hkLabel,
        sources: sceneSourceSummaries,
      });
    });

    hotkeysMeta.push({
      action: "Включить / выключить микрофон",
      keys: muteLabel,
      scene_name: "",
    });

    if (!primarySceneName && sceneOrder.length > 0) {
      primarySceneName = sceneOrder[0].name;
    }

    const collection = {
      AuxAudioDevice1: micSource,
      current_program_scene: primarySceneName,
      current_scene: primarySceneName,
      current_transition: "Fade",
      transition_duration: 300,
      transitions: [],
      groups: [],
      modules: {},
      quick_transitions: [
        { name: "Cut", duration: 300, hotkeys: [], id: 1, fade_to_black: false },
        { name: "Fade", duration: 300, hotkeys: [], id: 2, fade_to_black: false },
      ],
      name: collectionName,
      scene_order: sceneOrder,
      sources: nonSceneSources.concat(sceneSources),
    };
    if (desktopAudioDevice) {
      collection.DesktopAudioDevice1 = desktopAudioDevice;
    }

    const allSourcesSummary = Object.values(sourceMetaByUuid);
    allSourcesSummary.unshift({
      name: micSource.name,
      kind: "microphone",
      obs_id: micSource.versioned_id,
      note: "Глобальный микрофон с 4 фильтрами (RNNoise, гейт, компрессор, лимитер)",
    });
    if (desktopAudioDevice) {
      allSourcesSummary.splice(1, 0, {
        name: desktopAudioDevice.name,
        kind: "audio",
        obs_id: desktopAudioDevice.versioned_id,
        note: "Глобальный звук компьютера",
      });
    }

    return {
      sceneFilename,
      collection,
      meta: {
        collection_name: collectionName,
        scene_filename: sceneFilename,
        primary_scene: primarySceneName,
        scenes: scenesMeta,
        sources: allSourcesSummary,
        hotkeys: hotkeysMeta,
        referenced_assets: Array.from(new Set(referencedAssets)).sort(),
      },
    };
  }

  function listExpectedAssetPaths(hw, plan) {
    const paths = [];
    if (hw.camera_type !== "none") {
      paths.push("assets/cam_mask_rounded.png");
      paths.push("assets/cam_mask_circle.png");
    }
    if (plan.include_starting_screen) paths.push("assets/screen_starting.png");
    if (plan.include_brb_screen) paths.push("assets/screen_brb.png");
    if (plan.include_ending_screen) paths.push("assets/screen_ending.png");
    return paths.sort();
  }

  function planCore(rawHardware, rawStreamPlan) {
    const hw = normalizeHardware(rawHardware);
    const plan = normalizeStreamPlan(rawStreamPlan);
    const analysis = analyzeHardware(hw, plan.platform);
    const encoder = computeEncoderRecommendation(hw, plan.platform, plan.formats);
    analysis.encoder_recommendation = encoder;

    const profileName = makeProfileName(plan.channel_name, encoder);
    const sceneRes = generateSceneCollection(hw, plan);
    const micFilters = getMicFilterChain(hw.mic_type);
    const assetPaths = listExpectedAssetPaths(hw, plan);
    const safeChannel = safeSlug(plan.channel_name, "MyStream", 32);

    const profileFilesList = [
      "profile/" + profileName + "/basic.ini",
      "profile/" + profileName + "/service.json",
      "profile/" + profileName + "/streamEncoder.json",
    ];
    const archiveFiles = profileFilesList
      .concat([sceneRes.sceneFilename])
      .concat(assetPaths)
      .concat(["ИНСТРУКЦИЯ.html", "ИНСТРУКЦИЯ.txt"]);

    return {
      hw,
      plan,
      analysis,
      encoder,
      profileName,
      sceneFilename: sceneRes.sceneFilename,
      collection: sceneRes.collection,
      sceneMeta: sceneRes.meta,
      micFilters,
      assetPaths,
      safeChannel,
      archiveFiles,
      zipFilename: "OBS_Setup_" + safeChannel + ".zip",
    };
  }

  function previewPlan(rawHardware, rawStreamPlan) {
    const ctx = planCore(rawHardware, rawStreamPlan);
    const { hw, plan, encoder, sceneMeta, micFilters, archiveFiles } = ctx;
    const plat = PLATFORMS_BY_ID[plan.platform] || PLATFORMS_BY_ID.twitch;

    return {
      channel_name: plan.channel_name,
      safe_channel: ctx.safeChannel,
      profile_name: ctx.profileName,
      collection_name: sceneMeta.collection_name,
      zip_filename: ctx.zipFilename,
      os: {
        id: hw.os,
        label: OS_BY_ID[hw.os].label,
      },
      platform: {
        id: plat.id,
        name: plat.name,
        register_url: plat.register_url,
        stream_key_url: plat.stream_key_url,
        stream_key_path: plat.stream_key_path,
      },
      encoder,
      scenes: sceneMeta.scenes,
      sources: sceneMeta.sources,
      audio_filters: micFilters,
      hotkeys: sceneMeta.hotkeys,
      widgets: {
        donations: {
          enabled: Boolean(plan.want_donations && plan.donation_service !== "none"),
          service: plan.donation_service,
          url_configured: Boolean(plan.donation_widget_url),
          echo_ref_url: ECHO_REF_URL,
        },
        chat: {
          enabled: Boolean(plan.want_chat_overlay),
          position: plan.chat_position,
          url_configured: Boolean(plan.chat_widget_url),
        },
      },
      files: archiveFiles,
      warnings: ctx.analysis.warnings,
      monitor_tip: ctx.analysis.monitor_tip,
      price_rub: PRICE_RUB,
      payment_mode: PAYMENT_MODE,
      echo_ref_url: ECHO_REF_URL,
    };
  }

  // ---------------------------------------------------------------------------
  // PNG Asset Generator via <canvas> (with 1x1 PNG fallback off-DOM)
  // ---------------------------------------------------------------------------

  const FALLBACK_PNG_BYTES = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00,
    0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
    0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49,
    0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
  ]);

  function makeCanvas(w, h) {
    if (typeof document === "undefined" || !document.createElement) return null;
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function canvasToPngBytes(canvas) {
    return new Promise((resolve) => {
      if (!canvas) {
        resolve(FALLBACK_PNG_BYTES);
        return;
      }
      if (typeof canvas.toBlob === "function") {
        canvas.toBlob((blob) => {
          if (!blob) {
            resolve(FALLBACK_PNG_BYTES);
            return;
          }
          blob.arrayBuffer().then(
            (buf) => resolve(new Uint8Array(buf)),
            () => resolve(FALLBACK_PNG_BYTES)
          );
        }, "image/png");
      } else {
        try {
          const dataUrl = canvas.toDataURL("image/png");
          const b64 = dataUrl.split(",")[1] || "";
          const bin = atob(b64);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
          resolve(bytes);
        } catch (_err) {
          resolve(FALLBACK_PNG_BYTES);
        }
      }
    });
  }

  async function renderRoundedMaskPng() {
    const canvas = makeCanvas(1920, 1080);
    if (!canvas) return FALLBACK_PNG_BYTES;
    const g = canvas.getContext("2d");
    g.clearRect(0, 0, 1920, 1080);
    const pad = 8;
    const r = 76;
    const w = 1920 - pad * 2;
    const h = 1080 - pad * 2;
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.moveTo(pad + r, pad);
    g.lineTo(pad + w - r, pad);
    g.quadraticCurveTo(pad + w, pad, pad + w, pad + r);
    g.lineTo(pad + w, pad + h - r);
    g.quadraticCurveTo(pad + w, pad + h, pad + w - r, pad + h);
    g.lineTo(pad + r, pad + h);
    g.quadraticCurveTo(pad, pad + h, pad, pad + h - r);
    g.lineTo(pad, pad + r);
    g.quadraticCurveTo(pad, pad, pad + r, pad);
    g.closePath();
    g.fill();
    return canvasToPngBytes(canvas);
  }

  async function renderCircleMaskPng() {
    const canvas = makeCanvas(1080, 1080);
    if (!canvas) return FALLBACK_PNG_BYTES;
    const g = canvas.getContext("2d");
    g.clearRect(0, 0, 1080, 1080);
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(540, 540, 528, 0, Math.PI * 2);
    g.closePath();
    g.fill();
    return canvasToPngBytes(canvas);
  }

  async function renderStarterScreenPng(title, subtitle, channelName, accentHex) {
    const canvas = makeCanvas(1920, 1080);
    if (!canvas) return FALLBACK_PNG_BYTES;
    const g = canvas.getContext("2d");

    g.fillStyle = "#0d0f14";
    g.fillRect(0, 0, 1920, 1080);

    // Subtle studio grid
    g.strokeStyle = "#161b26";
    g.lineWidth = 1;
    for (let x = 0; x < 1920; x += 96) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1080); g.stroke();
    }
    for (let y = 0; y < 1080; y += 96) {
      g.beginPath(); g.moveTo(0, y); g.lineTo(1920, y); g.stroke();
    }

    // Central dark card
    g.fillStyle = "#151923";
    g.strokeStyle = "#2a344a";
    g.lineWidth = 2;
    g.fillRect(140, 120, 1640, 840);
    g.strokeRect(140, 120, 1640, 840);

    // Top accent bar
    g.fillStyle = accentHex;
    g.fillRect(140, 120, 1640, 10);

    // Corner brackets
    g.strokeStyle = accentHex;
    g.lineWidth = 3;
    const cl = 48;
    const bx0 = 180, by0 = 170, bx1 = 1740, by1 = 910;
    [
      [bx0, by0, bx0 + cl, by0], [bx0, by0, bx0, by0 + cl],
      [bx1 - cl, by0, bx1, by0], [bx1, by0, bx1, by0 + cl],
      [bx0, by1, bx0 + cl, by1], [bx0, by1 - cl, bx0, by1],
      [bx1 - cl, by1, bx1, by1], [bx1, by1 - cl, bx1, by1],
    ].forEach(([x1, y1, x2, y2]) => {
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    });

    // Channel pill
    g.textAlign = "center";
    g.textBaseline = "middle";
    const badge = String(channelName || "MYSTREAM").toUpperCase().slice(0, 28);
    g.font = "700 32px -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, sans-serif";
    const bw = g.measureText(badge).width;
    const pw = bw + 64;
    const ph = 58;
    const px = 960 - pw / 2;
    const py = 310;
    g.fillStyle = "#1d2331";
    g.fillRect(px, py, pw, ph);
    g.strokeStyle = accentHex;
    g.lineWidth = 2;
    g.strokeRect(px, py, pw, ph);
    g.fillStyle = accentHex;
    g.fillText(badge, 960, py + ph / 2);

    // Title
    g.fillStyle = "#f4f7fc";
    g.font = "800 94px -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, sans-serif";
    g.fillText(title, 960, 520);

    // Accent divider
    g.fillStyle = accentHex;
    g.fillRect(850, 610, 220, 6);

    // Subtitle
    g.fillStyle = "#a0aec6";
    g.font = "500 36px -apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, sans-serif";
    g.fillText(subtitle, 960, 680);

    return canvasToPngBytes(canvas);
  }

  // ---------------------------------------------------------------------------
  // Personalized Offline Guides (ИНСТРУКЦИЯ.html & ИНСТРУКЦИЯ.txt)
  // ---------------------------------------------------------------------------

  function labelCamShape(shape) {
    const f = CAMERA_SHAPES.find((s) => s.id === shape);
    return f ? f.label.toLowerCase() : "скруглённые углы";
  }

  function labelCorner(corner) {
    const f = CAMERA_CORNERS.find((c) => c.id === corner);
    return f ? f.label.toLowerCase() : "справа снизу";
  }

  function labelChatPos(pos) {
    const f = CHAT_POSITIONS.find((c) => c.id === pos);
    return f ? f.label.toLowerCase() : "слева снизу";
  }

  const BRAND_MARK_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" width="26" height="26" viewBox="0 0 28 28" fill="none" aria-hidden="true">' +
    '<path d="M4 10V4H10M24 18V24H18M4 18V24H10" stroke="#F5F5F7" stroke-width="1.8" stroke-linecap="square"/>' +
    '<path d="M11.5 9.5L19 14L11.5 18.5V9.5Z" fill="#F5F5F7"/>' +
    '<rect x="19.5" y="4" width="4.5" height="4.5" fill="#53FC18"/>' +
    "</svg>";

  const FAVICON_DATA_URI =
    "data:image/svg+xml," +
    "%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2028%2028'%20fill='none'%3E" +
    "%3Crect%20width='28'%20height='28'%20fill='%2308080A'/%3E" +
    "%3Cpath%20d='M4%2010V4H10M24%2018V24H18M4%2018V24H10'%20stroke='%23F5F5F7'%20stroke-width='1.8'%20stroke-linecap='square'/%3E" +
    "%3Cpath%20d='M11.5%209.5L19%2014L11.5%2018.5V9.5Z'%20fill='%23F5F5F7'/%3E" +
    "%3Crect%20x='19.5'%20y='4'%20width='4.5'%20height='4.5'%20fill='%2353FC18'/%3E" +
    "%3C/svg%3E";

  function typographRu(text) {
    if (!text) return "";
    const nbsp = "\u00a0";
    let out = String(text);
    const shortRe = /(^|[\s(«"])(в|во|к|ко|с|со|у|о|об|от|до|за|из|на|по|но|и|а|не|ни|да|то|я|ты|он|мы|вы|для|без|про|при|над|под|как|что|или|нет|уже|все|всё|это|так) (?=\S)/gi;
    for (let i = 0; i < 2; i += 1) {
      out = out.replace(shortRe, "$1$2" + nbsp);
    }
    out = out.replace(/(\S) (же|бы|ли)(?=[\s.,!?:;»")\]]|$)/gi, "$1" + nbsp + "$2");
    out = out.replace(/(\d) (FPS|кбит\/с|Мбит\/с|ГБ|дБ|₽|мин|минуты|минут|секунд|фильтра|шага|монитора|раз)\b/g, "$1" + nbsp + "$2");
    return out;
  }

  function escRu(text) {
    return escapeHtml(typographRu(text));
  }

  function buildGuideHtml(rawHardware, rawStreamPlan) {
    const ctx = planCore(rawHardware, rawStreamPlan);
    const { hw, plan, analysis, encoder, profileName, sceneFilename, sceneMeta, micFilters, safeChannel } = ctx;
    const plat = PLATFORMS_BY_ID[plan.platform] || PLATFORMS_BY_ID.twitch;
    const isMac = hw.os === "macos_apple_silicon" || hw.os === "macos_intel";
    const isWin = hw.os === "windows";
    const osLabel = OS_BY_ID[hw.os].label;
    const hasCamera = hw.camera_type !== "none";
    const hasDonations = plan.want_donations && plan.donation_service !== "none";
    const hasAssets = ctx.assetPaths.length > 0;

    let chkCounter = 0;
    function nextChk(innerHtml) {
      chkCounter += 1;
      const cid = "step_" + chkCounter;
      return (
        '<label class="chk-row" for="' + cid + '">' +
        '<input type="checkbox" id="' + cid + '" data-chk="' + cid + '">' +
        '<span class="chk-box" aria-hidden="true"></span>' +
        '<span class="chk-text">' + innerHtml + "</span>" +
        "</label>"
      );
    }

    // Step 1: OS setup
    const osTitle = isMac
      ? "Права и разрешения macOS для OBS"
      : isWin
        ? "Подготовка Windows для стабильного стрима"
        : "Подготовка Linux (PipeWire) для OBS";

    const osSteps = isMac
      ? [
          escRu("Скачай и установи актуальный OBS Studio 30+ с ") + '<a href="https://obsproject.com/" target="_blank" rel="noopener">obsproject.com</a>.',
          escRu("Открой «Системные настройки -> Конфиденциальность и безопасность -> Запись экрана и системного аудио» и включи тумблер напротив OBS."),
          ...(hasCamera ? [escRu("В том же разделе открой «Камера» и выдай доступ приложению OBS.")] : []),
          escRu("Открой «Микрофон» и разреши доступ для OBS, затем полностью перезапусти программу (Cmd+Q)."),
        ]
      : isWin
        ? [
            escRu("Скачай и установи актуальный OBS Studio 30+ с ") + '<a href="https://obsproject.com/" target="_blank" rel="noopener">obsproject.com</a>.',
            escRu("Включи «Игровой режим» (Параметры Windows -> Игры -> Игровой режим -> Вкл), чтобы Windows выделяла ресурсы OBS."),
            escRu("Настрой запуск от администратора: правый клик по ярлыку OBS -> Свойства -> Совместимость -> «Запускать эту программу от имени администратора». Так стабильно работает захват игр."),
            escRu("Если на ПК несколько видеокарт, в «Параметры -> Экран -> Графика» выбери для OBS «Высокая производительность»."),
          ]
        : [
            escRu("Установи OBS Studio 30+ (Flatpak или системный пакет) и убедись, что работает PipeWire."),
            escRu("Проверь, что установлен xdg-desktop-portal для захвата экрана и окон в Wayland/X11."),
            ...(hasCamera ? [escRu("Добавь пользователя в группу ") + "<code>video</code>" + escRu(" для доступа к веб-камере.")] : []),
          ];
    const osHtml = osSteps.map(nextChk).join("\n");

    // Step 2: Import profile & scenes
    const importSteps = [
      escRu("Распакуй весь архив в постоянную папку (например, ") + "<code>Документы/OBS_" + escapeHtml(safeChannel) + "</code>" + escRu(") и сохрани папку на месте."),
      escRu("Открой OBS Studio. Если появится «Мастер автоматической настройки», просто нажми «Отмена»."),
      escRu("Верхнее меню: «Профиль -> Импорт» -> укажи папку ") + "<code>profile/" + escapeHtml(profileName) + "</code>.",
      escRu("Снова открой «Профиль» и выбери ") + "<strong>" + escapeHtml(profileName) + "</strong>.",
      escRu("Верхнее меню: «Коллекция сцен -> Импорт» -> выбери файл ") + "<code>" + escapeHtml(sceneFilename) + "</code>" + escRu(" -> нажми «Импорт»."),
      escRu("Открой «Коллекция сцен» и переключись на ") + "<strong>" + escapeHtml(sceneMeta.collection_name) + "</strong>.",
    ];
    if (hasAssets) {
      importSteps.push(
        escRu("Если на заставках или маске камеры картинка не подгрузилась сама: дважды кликни по источнику -> «Обзор» -> укажи соответствующий файл из папки ") + "<code>assets/</code>."
      );
    }
    const importHtml = importSteps.map(nextChk).join("\n");

    // Step 3: Mic, camera & audio
    const mediaSteps = [
      escRu("В OBS открой «Настройки -> Аудио» и в пункте «Микрофон / доп. аудио» выбери свой реальный микрофон (") + escapeHtml(analysis.mic_label) + ").",
      escRu("Скажи пару фраз обычным голосом: в микшере полоска «Микрофон» должна доходить до жёлтой зоны (-12..-6 дБ), а в тишине падать в ноль."),
    ];
    if (hasCamera) {
      mediaSteps.push(
        escRu("Открой сцену с камерой, дважды кликни по источнику «Камера» и выбери своё устройство (форма: ") +
          escRu(labelCamShape(plan.camera_shape)) + escRu(", угол: ") + escRu(labelCorner(plan.camera_corner)) + ")."
      );
      if (hw.camera_type === "iphone_continuity" && !isMac) {
        mediaSteps.push(escRu("Для подключения iPhone на твоей системе установи бесплатное приложение Camo или DroidCam и выбери его в свойствах камеры."));
      }
      if (plan.camera_shape === "rounded" || plan.camera_shape === "circle") {
        mediaSteps.push(
          escRu("Если углы камеры прямые: правый клик по камере -> Фильтры -> Маска камеры -> «Обзор» -> укажи ") +
            "<code>assets/cam_mask_" + (plan.camera_shape === "circle" ? "circle" : "rounded") + ".png</code>."
        );
      }
    }
    const mediaHtml = mediaSteps.map(nextChk).join("\n");
    const micFiltersHtml = micFilters
      .map((f) => "<li><strong>" + escRu(f.name) + "</strong>: " + escRu(f.summary) + "</li>")
      .join("\n");

    // Step 4: Platform & stream key
    const platSteps = [];
    if (!plan.has_platform_account) {
      platSteps.push(
        escRu("Создай аккаунт на ") + escapeHtml(plat.name) + ": " +
          '<a href="' + escapeHtml(plat.register_url) + '" target="_blank" rel="noopener">' + escapeHtml(plat.register_url) + "</a>."
      );
    }
    platSteps.push(
      escRu("Открой настройки ключа ") + escapeHtml(plat.name) + ": " +
        '<a href="' + escapeHtml(plat.stream_key_url) + '" target="_blank" rel="noopener">' + escapeHtml(plat.stream_key_url) + "</a>" +
        escRu(" (" + plat.stream_key_path + ").")
    );
    platSteps.push(escRu(plat.beginner_note));
    platSteps.push(escRu("В OBS открой «Настройки -> Трансляция», вставь ключ в поле «Ключ потока» (никому его не показывай) и нажми «OK»."));
    const platHtml = platSteps.map(nextChk).join("\n");

    // Step 5 (optional): Donations
    let donationsSectionHtml = "";
    if (hasDonations) {
      const svcName = plan.donation_service === "echo" ? "Echo" : "DonationAlerts";
      const echoCtaHtml =
        plan.donation_service === "echo"
          ? '<div class="echo-card">' +
            '<div class="echo-title">' + escRu("Донаты через Echo (echoplay.ru)") + "</div>" +
            '<p class="echo-desc">' + escRu("Удобный вывод на российские карты и СБП, готовые алерты и простая привязка к OBS.") + "</p>" +
            '<a class="btn-echo" href="' + escapeHtml(ECHO_REF_URL) + '" target="_blank" rel="noopener">' + escRu("Открыть Echo и зарегистрироваться") + "</a>" +
            '<div class="echo-url">' + escRu("Прямая ссылка:") + ' <a href="' + escapeHtml(ECHO_REF_URL) + '" target="_blank" rel="noopener">' + escapeHtml(ECHO_REF_URL) + "</a></div>" +
            "</div>"
          : "";
      const donSteps = plan.donation_widget_url
        ? [
            escRu("Твоя ссылка на виджет алертов (" + svcName + ") уже вшита в слой «Донаты (" + svcName + ")». Отправь тестовое оповещение в кабинете и проверь, что карточка и звук появились в OBS."),
          ]
        : [
            escRu("Зайди в кабинет " + svcName + ", открой раздел «Виджеты -> Оповещения» и скопируй ссылку для OBS."),
            escRu("В OBS сделай двойной клик по слою «Донаты (" + svcName + ")», вставь ссылку в поле URL и нажми «OK»."),
            escRu("Отправь тестовый донат из кабинета и проверь громкость оповещения в наушниках."),
          ];
      donationsSectionHtml =
        '<section class="step-section">' +
        '<div class="step-head"><span class="step-num">05</span>' +
        "<h2>" + escRu("Подключение донатов (" + svcName + ")") + "</h2></div>" +
        echoCtaHtml +
        '<div class="checklist">' + donSteps.map(nextChk).join("\n") + "</div>" +
        "</section>";
    }

    // Step 5/6: Chat & monitors
    const chatSteps = [];
    if (plan.want_chat_overlay) {
      if (plan.chat_widget_url) {
        chatSteps.push(escRu("Ссылка на виджет чата уже вставлена в слой «Чат зрителей» (позиция: " + labelChatPos(plan.chat_position) + "). Напиши тестовое сообщение в чат своего канала и проверь отображение."));
      } else if (plan.platform === "twitch") {
        chatSteps.push(
          escRu("Для Twitch уже прописан готовый прозрачный чат для канала ") + "<code>" + escapeHtml(safeChannel.toLowerCase()) + "</code>" +
            escRu(". Если твой логин Twitch отличается, поменяй имя после ") + "<code>channel=</code>" + escRu(" в URL слоя «Чат зрителей».")
        );
      } else {
        chatSteps.push(escRu("Слой «Чат зрителей» уже расположен (" + labelChatPos(plan.chat_position) + "). Возьми ссылку чат-виджета в кабинете Echo или площадки, дважды кликни по слою в OBS и вставь URL."));
      }
    }
    chatSteps.push(escRu(analysis.monitor_tip));
    const chatMonitorHtml = chatSteps.map(nextChk).join("\n");

    const stepChatNum = hasDonations ? 6 : 5;
    const stepHkNum = stepChatNum + 1;
    const stepTestNum = stepHkNum + 1;
    const pad2 = (n) => String(n).padStart(2, "0");

    // Scenes & hotkeys
    const scenesHtml = sceneMeta.scenes
      .map(
        (s) =>
          "<li><strong>" + escRu(s.name) + "</strong>: " +
          s.sources.map((src) => escRu(src.name)).join(' <span class="sep">/</span> ') +
          "</li>"
      )
      .join("\n");

    const hkRowsHtml = sceneMeta.hotkeys
      .map((h) => '<tr><td>' + escRu(h.action) + '</td><td class="hk-cell">' + escapeHtml(h.keys) + "</td></tr>")
      .join("\n");

    // 3-minute test checklist
    const testSteps = [
      "Нажми «Начать запись» в OBS на 30 секунд: поговори в микрофон, попереключай сцены, открой игру или видео.",
      "Останови запись и посмотри готовый файл: слышно ли голос чётко поверх игры/музыки, нет ли эха и лишнего шума.",
      "Посмотри на нижнюю панель OBS: нагрузка на ЦП должна быть спокойной, а «Пропущено кадров» на отметке 0 (0.0%).",
      "Проверь, что горячие клавиши переключения сцен и выключения микрофона срабатывают.",
      "Готово: включай сцену старта и жми «Начать трансляцию».",
    ];
    const testHtml = testSteps.map((t) => nextChk(escRu(t))).join("\n");

    const resLabel = encoder.resolution === "1920x1080" ? "1080p" : "720p";
    const videoSummaryHtml =
      '<span class="nowrap">' + escapeHtml(typographRu(resLabel + " " + encoder.fps + " FPS")) + "</span> / " +
      '<span class="nowrap">' + escapeHtml(typographRu(encoder.bitrate_kbps + " кбит/с")) + "</span>";

    const warningsHtml =
      analysis.warnings.length > 0
        ? '<div class="notice"><strong>' + escRu("На что обратить внимание под твой компьютер:") + "</strong><ul>" +
          analysis.warnings.map((w) => "<li>" + escRu(w) + "</li>").join("") +
          "</ul></div>"
        : "";

    return `<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" type="image/svg+xml" href="${FAVICON_DATA_URI}">
<title>Инструкция OBS: ${escapeHtml(plan.channel_name)}</title>
<style>
  :root {
    --bg: #08080A;
    --surface: #0D0D11;
    --surface-2: #121217;
    --hover: #17171E;
    --border: rgba(255, 255, 255, 0.1);
    --border-strong: rgba(255, 255, 255, 0.16);
    --text: #F5F5F7;
    --muted: #8A8A94;
    --lime: #53FC18;
    --lime-hover: #6AFF36;
    --ink-on-lime: #08080A;
    --violet: #9146FF;
    --live: #FF2E54;
    --font-sans: "Manrope", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    --font-mono: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, monospace;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    padding: 0 24px 72px;
    background: var(--bg);
    color: var(--text);
    font-family: var(--font-sans);
    line-height: 1.55;
    -webkit-font-smoothing: antialiased;
  }
  .wrap { max-width: 920px; margin: 0 auto; }
  .topbar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    height: 60px;
    border-bottom: 1px solid var(--border);
  }
  .brand-id {
    display: inline-flex;
    align-items: center;
    gap: 10px;
  }
  .brand-name {
    font-weight: 700;
    font-size: 15px;
    color: var(--text);
    letter-spacing: -0.02em;
  }
  .brand-sub {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--muted);
  }
  .live-channel {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 600;
    color: var(--text);
  }
  .live-dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--live);
    display: inline-block;
    flex-shrink: 0;
  }
  .hero {
    padding: 40px 0 32px;
    border-bottom: 1px solid var(--border);
  }
  h1, h2 {
    font-family: var(--font-sans);
    text-wrap: balance;
    letter-spacing: -0.03em;
  }
  h1 { margin: 0 0 12px; font-size: clamp(28px, 4vw, 42px); line-height: 1.08; font-weight: 700; }
  h2 { margin: 0; font-size: 21px; line-height: 1.25; font-weight: 600; letter-spacing: -0.02em; }
  p { margin: 0 0 10px; color: var(--muted); text-wrap: pretty; }
  .lead { max-width: 640px; font-size: 15px; color: var(--muted); margin-bottom: 24px; }
  .meta-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 1px;
    background: var(--border);
    border: 1px solid var(--border);
    margin-top: 20px;
  }
  .meta-item {
    background: var(--surface);
    padding: 14px 16px;
    border-radius: 0;
  }
  .meta-label {
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--muted);
    display: block;
  }
  .meta-val {
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 600;
    color: var(--text);
    margin-top: 5px;
    display: block;
    overflow-wrap: break-word;
  }
  .notice {
    margin-top: 18px;
    padding: 14px 16px;
    border-radius: 0;
    background: var(--surface);
    border: 1px solid var(--border);
    border-left: 2px solid var(--violet);
    font-size: 14px;
    color: var(--text);
  }
  .notice ul { margin: 8px 0 0; padding-left: 18px; color: var(--muted); }
  .notice li { margin-bottom: 4px; text-wrap: pretty; }
  .progress-wrap {
    margin-top: 24px;
    padding-top: 16px;
    border-top: 1px solid var(--border);
  }
  .progress-top {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    font-size: 13px;
    font-weight: 500;
    color: var(--muted);
    margin-bottom: 10px;
  }
  #progress-label {
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 600;
    color: var(--lime);
  }
  .progress-bar {
    height: 3px;
    background: var(--border);
    border-radius: 0;
    overflow: hidden;
  }
  .progress-fill {
    height: 100%;
    width: 0%;
    background: var(--lime);
    transition: width 150ms ease;
  }
  .step-section {
    padding: 32px 0;
    border-bottom: 1px solid var(--border);
  }
  .step-head {
    display: flex;
    align-items: baseline;
    gap: 14px;
    margin-bottom: 18px;
  }
  .step-num {
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 600;
    color: var(--lime);
    min-width: 24px;
    flex-shrink: 0;
  }
  .checklist {
    border-top: 1px solid var(--border);
  }
  .chk-row {
    display: flex;
    align-items: flex-start;
    gap: 14px;
    padding: 14px 12px;
    border-bottom: 1px solid var(--border);
    background: transparent;
    border-radius: 0;
    cursor: pointer;
    transition: background 150ms ease;
  }
  .chk-row:hover { background: var(--surface); }
  .chk-row input { position: absolute; opacity: 0; pointer-events: none; }
  .chk-box {
    width: 17px;
    height: 17px;
    min-width: 17px;
    margin-top: 3px;
    border-radius: 0;
    border: 1.5px solid var(--border-strong);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: var(--bg);
    transition: background 150ms ease, border-color 150ms ease;
  }
  .chk-row input:checked + .chk-box {
    background: var(--lime);
    border-color: var(--lime);
  }
  .chk-row input:checked + .chk-box::after {
    content: "";
    width: 4px;
    height: 9px;
    border: solid var(--ink-on-lime);
    border-width: 0 2px 2px 0;
    transform: rotate(45deg);
    margin-bottom: 2px;
  }
  .chk-row input:checked ~ .chk-text {
    color: var(--muted);
    text-decoration: line-through;
  }
  .chk-text { font-size: 15px; color: var(--text); text-wrap: pretty; }
  code {
    font-family: var(--font-mono);
    font-size: 13px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    color: var(--text);
    padding: 1px 6px;
    border-radius: 0;
    white-space: nowrap;
  }
  a {
    color: var(--text);
    text-decoration: underline;
    text-decoration-color: var(--border-strong);
    text-underline-offset: 3px;
  }
  a:hover {
    color: var(--lime);
    text-decoration-color: var(--lime);
  }
  .echo-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-left: 2px solid var(--violet);
    border-radius: 0;
    padding: 18px 20px;
    margin-bottom: 18px;
  }
  .echo-title { font-weight: 600; font-size: 16px; margin-bottom: 6px; color: var(--text); }
  .echo-desc { font-size: 14px; margin-bottom: 16px; color: var(--muted); text-wrap: pretty; }
  .btn-echo {
    display: inline-block;
    background: var(--lime);
    color: var(--ink-on-lime);
    font-weight: 700;
    font-size: 14px;
    padding: 12px 20px;
    border-radius: 0;
    text-decoration: none;
    transition: background 150ms ease;
  }
  .btn-echo:hover {
    background: var(--lime-hover);
    color: var(--ink-on-lime);
    text-decoration: none;
  }
  .echo-url {
    margin-top: 12px;
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--muted);
    word-break: break-all;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 16px;
    border-top: 1px solid var(--border);
  }
  th, td {
    text-align: left;
    padding: 12px 10px;
    border-bottom: 1px solid var(--border);
    font-size: 14px;
  }
  th {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--muted);
    font-weight: 500;
  }
  .hk-cell {
    font-family: var(--font-mono);
    font-size: 13px;
    font-weight: 600;
    color: var(--lime);
    white-space: nowrap;
  }
  ul.plain {
    margin: 16px 0 0;
    padding: 0;
    list-style: none;
    border-top: 1px solid var(--border);
  }
  ul.plain li {
    padding: 10px 4px;
    border-bottom: 1px solid var(--border);
    font-size: 14px;
    color: var(--muted);
    text-wrap: pretty;
  }
  ul.plain strong { color: var(--text); font-weight: 600; }
  .sep { color: var(--muted); }
  .nowrap { white-space: nowrap; }
  .footer {
    padding-top: 24px;
    font-family: var(--font-mono);
    color: var(--muted);
    font-size: 12px;
    text-wrap: pretty;
  }
  @media (max-width: 720px) {
    body { padding: 0 16px 56px; }
    .meta-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .brand-sub { display: none; }
    .step-section { padding: 24px 0; }
    .chk-row { padding: 12px 6px; }
  }
  @media print {
    body { background: #fff; color: #111; padding: 0; }
    .meta-item, .echo-card { background: #fff; border-color: #ccc; }
    .chk-text, h1, h2, .meta-val, .brand-name, .live-channel, .hk-cell, .step-num { color: #111; }
  }
</style>
</head>
<body>
<div class="wrap">
  <div class="topbar">
    <div class="brand-id">
      ${BRAND_MARK_SVG}
      <span class="brand-name">OBS Старт</span>
      <span class="brand-sub">/ ${escRu("Персональный гайд")}</span>
    </div>
    <span class="live-channel"><span class="live-dot" aria-hidden="true"></span><span>${escapeHtml(plan.channel_name)}</span></span>
  </div>

  <header class="hero">
    <h1>${escRu("Запуск стрима для канала " + plan.channel_name)}</h1>
    <p class="lead">${escRu("Проходи шаги сверху вниз и отмечай галочками: прогресс сохраняется прямо в браузере, интернет для этой страницы не нужен.")}</p>
    <div class="meta-grid">
      <div class="meta-item"><span class="meta-label">Система</span><span class="meta-val">${escapeHtml(osLabel)}</span></div>
      <div class="meta-item"><span class="meta-label">Площадка</span><span class="meta-val">${escapeHtml(plat.name)}</span></div>
      <div class="meta-item"><span class="meta-label">Видео</span><span class="meta-val">${videoSummaryHtml}</span></div>
      <div class="meta-item"><span class="meta-label">Кодировщик</span><span class="meta-val">${escapeHtml(encoder.human_name)}</span></div>
    </div>
    ${warningsHtml}
    <div class="progress-wrap">
      <div class="progress-top">
        <span>${escRu("Готовность к первому эфиру")}</span>
        <span id="progress-label">0 из 0</span>
      </div>
      <div class="progress-bar"><div class="progress-fill" id="progress-fill"></div></div>
    </div>
  </header>

  <section class="step-section">
    <div class="step-head"><span class="step-num">01</span><h2>${escRu(osTitle)}</h2></div>
    <div class="checklist">${osHtml}</div>
  </section>

  <section class="step-section">
    <div class="step-head"><span class="step-num">02</span><h2>${escRu("Импорт профиля и коллекции сцен в OBS")}</h2></div>
    <div class="checklist">${importHtml}</div>
  </section>

  <section class="step-section">
    <div class="step-head"><span class="step-num">03</span><h2>${escRu("Микрофон, камера и звук")}</h2></div>
    <div class="checklist">${mediaHtml}</div>
    <ul class="plain">${micFiltersHtml}</ul>
  </section>

  <section class="step-section">
    <div class="step-head"><span class="step-num">04</span><h2>${escRu("Площадка и ключ потока (" + plat.name + ")")}</h2></div>
    <div class="checklist">${platHtml}</div>
  </section>

  ${donationsSectionHtml}

  <section class="step-section">
    <div class="step-head"><span class="step-num">${pad2(stepChatNum)}</span><h2>${escRu("Чат и работа с мониторами")}</h2></div>
    <div class="checklist">${chatMonitorHtml}</div>
  </section>

  <section class="step-section">
    <div class="step-head"><span class="step-num">${pad2(stepHkNum)}</span><h2>${escRu("Сцены и горячие клавиши")}</h2></div>
    <ul class="plain">${scenesHtml}</ul>
    <table>
      <thead><tr><th>Действие</th><th>Клавиши</th></tr></thead>
      <tbody>${hkRowsHtml}</tbody>
    </table>
  </section>

  <section class="step-section">
    <div class="step-head"><span class="step-num">${pad2(stepTestNum)}</span><h2>${escRu("Тест на 3 минуты перед первым эфиром")}</h2></div>
    <div class="checklist">${testHtml}</div>
  </section>

  <div class="footer">${escRu("Профиль " + profileName + " и коллекция " + sceneMeta.collection_name + " готовы к работе в OBS Studio 30+.")}</div>
</div>
<script>
(function() {
  const KEY = "obs_guide_state_${escapeHtml(safeChannel)}";
  const inputs = Array.from(document.querySelectorAll('input[data-chk]'));
  const label = document.getElementById('progress-label');
  const fill = document.getElementById('progress-fill');
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) {}
  function refresh() {
    const done = inputs.filter(function(i) { return i.checked; }).length;
    const total = inputs.length || 1;
    label.textContent = done + " из " + total;
    fill.style.width = Math.round((done / total) * 100) + "%";
  }
  inputs.forEach(function(input) {
    if (saved[input.dataset.chk]) input.checked = true;
    input.addEventListener('change', function() {
      saved[input.dataset.chk] = input.checked;
      try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) {}
      refresh();
    });
  });
  refresh();
})();
</script>
</body>
</html>
`;
  }

  function buildGuideTxt(rawHardware, rawStreamPlan) {
    const ctx = planCore(rawHardware, rawStreamPlan);
    const { hw, plan, analysis, encoder, profileName, sceneFilename, sceneMeta, safeChannel } = ctx;
    const plat = PLATFORMS_BY_ID[plan.platform] || PLATFORMS_BY_ID.twitch;
    const hasCamera = hw.camera_type !== "none";
    const hasDonations = plan.want_donations && plan.donation_service !== "none";

    const lines = [
      "ПЕРСОНАЛЬНАЯ ИНСТРУКЦИЯ OBS STUDIO",
      "Канал: " + plan.channel_name,
      "Система: " + OS_BY_ID[hw.os].label,
      "Площадка: " + plat.name,
      "Кодировщик: " + encoder.human_name + " (" + encoder.resolution + ", " + encoder.fps + " FPS, " + encoder.bitrate_kbps + " кбит/с)",
      "",
      "1. Распакуй архив целиком в постоянную папку (например, Документы/OBS_" + safeChannel + ").",
      "2. В OBS: Профиль -> Импорт -> выбери папку profile/" + profileName + ", затем активируй профиль.",
      "3. В OBS: Коллекция сцен -> Импорт -> выбери файл " + sceneFilename + ", затем переключись на коллекцию " + sceneMeta.collection_name + ".",
      "4. Ключ трансляции (" + plat.name + "): " + plat.stream_key_url,
      "   Путь: " + plat.stream_key_path,
      "   Вставь ключ в OBS -> Настройки -> Трансляция -> Ключ потока.",
      "5. Микрофон: OBS -> Настройки -> Аудио -> выбери свой микрофон. Цепочка из 4 фильтров уже настроена.",
    ];
    if (hasCamera) {
      lines.push("6. Камера: дважды кликни по источнику «Камера» и выбери своё устройство.");
    }
    if (hasDonations) {
      lines.push(
        "Донаты (" + (plan.donation_service === "echo" ? "Echo" : "DonationAlerts") + "): " +
          (plan.donation_service === "echo" ? ECHO_REF_URL : "https://www.donationalerts.com/")
      );
      lines.push("   Скопируй ссылку на виджет оповещений и вставь в поле URL источника донатов в OBS.");
    }
    lines.push("");
    lines.push("Совет по экрану: " + analysis.monitor_tip);
    lines.push("");
    lines.push("ГОРЯЧИЕ КЛАВИШИ:");
    sceneMeta.hotkeys.forEach((h) => lines.push(" - " + h.keys + " : " + h.action));
    if (analysis.warnings.length > 0) {
      lines.push("");
      lines.push("ВАЖНО ПОД ТВОЙ КОМПЬЮТЕР:");
      analysis.warnings.forEach((w) => lines.push(" - " + w));
    }
    lines.push("");
    lines.push("Открой ИНСТРУКЦИЯ.html в браузере для полной версии с интерактивным чек-листом.");
    return lines.join("\n") + "\n";
  }

  // ---------------------------------------------------------------------------
  // Built-in Pure JS ZIP Writer (CRC32 + STORE + UTF-8 flag bit 11 = 0x0800)
  // ---------------------------------------------------------------------------

  const CRC_TABLE = (function buildCrcTable() {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) {
        c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i += 1) {
      c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function encodeUtf8(str) {
    if (typeof TextEncoder !== "undefined") {
      return new TextEncoder().encode(str);
    }
    const encoded = unescape(encodeURIComponent(str));
    const arr = new Uint8Array(encoded.length);
    for (let i = 0; i < encoded.length; i += 1) arr[i] = encoded.charCodeAt(i);
    return arr;
  }

  function getDosDateTime(date) {
    const d = date || new Date();
    const year = Math.max(1980, d.getFullYear());
    const dosDate = ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const dosTime = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    return { dosDate, dosTime };
  }

  function buildZipBytes(entries) {
    const now = getDosDateTime(new Date());
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (let i = 0; i < entries.length; i += 1) {
      const entry = entries[i];
      const nameBytes = encodeUtf8(entry.name);
      const dataBytes = entry.data instanceof Uint8Array ? entry.data : encodeUtf8(String(entry.data));
      const crc = crc32(dataBytes);
      const size = dataBytes.length;

      const localHeader = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(localHeader.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true); // bit 11 = UTF-8 filename
      lv.setUint16(8, 0, true); // STORE
      lv.setUint16(10, now.dosTime, true);
      lv.setUint16(12, now.dosDate, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, size, true);
      lv.setUint32(22, size, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      localHeader.set(nameBytes, 30);

      localParts.push(localHeader, dataBytes);

      const centralHeader = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(centralHeader.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 0x0314, true); // Unix + PKZIP 2.0
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true); // bit 11 = UTF-8 filename
      cv.setUint16(10, 0, true);
      cv.setUint16(12, now.dosTime, true);
      cv.setUint16(14, now.dosDate, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, size, true);
      cv.setUint32(24, size, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0x81a40000, true); // regular file 0644
      cv.setUint32(42, offset, true);
      centralHeader.set(nameBytes, 46);

      centralParts.push(centralHeader);
      offset += localHeader.length + dataBytes.length;
    }

    const centralOffset = offset;
    let centralSize = 0;
    for (let i = 0; i < centralParts.length; i += 1) {
      centralSize += centralParts[i].length;
    }

    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(4, 0, true);
    ev.setUint16(6, 0, true);
    ev.setUint16(8, entries.length, true);
    ev.setUint16(10, entries.length, true);
    ev.setUint32(12, centralSize, true);
    ev.setUint32(16, centralOffset, true);
    ev.setUint16(20, 0, true);

    const output = new Uint8Array(centralOffset + centralSize + eocd.length);
    let cursor = 0;
    for (let i = 0; i < localParts.length; i += 1) {
      output.set(localParts[i], cursor);
      cursor += localParts[i].length;
    }
    for (let i = 0; i < centralParts.length; i += 1) {
      output.set(centralParts[i], cursor);
      cursor += centralParts[i].length;
    }
    output.set(eocd, cursor);
    return output;
  }

  // ---------------------------------------------------------------------------
  // Async ZIP Bundle Builder & Demo Orders
  // ---------------------------------------------------------------------------

  async function buildZipBlob(rawHardware, rawStreamPlan) {
    const ctx = planCore(rawHardware, rawStreamPlan);
    const { hw, plan, encoder, profileName, sceneFilename, collection } = ctx;

    const entries = [
      {
        name: "profile/" + profileName + "/basic.ini",
        data: encodeUtf8(buildBasicIni(profileName, hw, plan, encoder)),
      },
      {
        name: "profile/" + profileName + "/service.json",
        data: encodeUtf8(JSON.stringify(buildServiceJson(plan), null, 2) + "\n"),
      },
      {
        name: "profile/" + profileName + "/streamEncoder.json",
        data: encodeUtf8(JSON.stringify(buildStreamEncoderJson(hw, encoder), null, 2) + "\n"),
      },
      {
        name: sceneFilename,
        data: encodeUtf8(JSON.stringify(collection, null, 2) + "\n"),
      },
    ];

    if (hw.camera_type !== "none") {
      entries.push({
        name: "assets/cam_mask_rounded.png",
        data: await renderRoundedMaskPng(),
      });
      entries.push({
        name: "assets/cam_mask_circle.png",
        data: await renderCircleMaskPng(),
      });
    }

    if (plan.include_starting_screen) {
      entries.push({
        name: "assets/screen_starting.png",
        data: await renderStarterScreenPng(
          "СКОРО НАЧНЁМ",
          "Заваривай чай, эфир стартует через пару минут",
          plan.channel_name,
          "#38bdf8"
        ),
      });
    }
    if (plan.include_brb_screen) {
      entries.push({
        name: "assets/screen_brb.png",
        data: await renderStarterScreenPng(
          "СКОРО ВЕРНУСЬ",
          "Короткий перерыв, оставайся в чате",
          plan.channel_name,
          "#818cf8"
        ),
      });
    }
    if (plan.include_ending_screen) {
      entries.push({
        name: "assets/screen_ending.png",
        data: await renderStarterScreenPng(
          "СПАСИБО ЗА СТРИМ",
          "Увидимся на следующем эфире",
          plan.channel_name,
          "#34d399"
        ),
      });
    }

    entries.push({
      name: "ИНСТРУКЦИЯ.html",
      data: encodeUtf8(buildGuideHtml(hw, plan)),
    });
    entries.push({
      name: "ИНСТРУКЦИЯ.txt",
      data: encodeUtf8(buildGuideTxt(hw, plan)),
    });

    const zipBytes = buildZipBytes(entries);
    if (typeof Blob !== "undefined") {
      return new Blob([zipBytes], { type: "application/zip" });
    }
    return zipBytes;
  }

  function loadStoredOrders() {
    try {
      if (typeof localStorage === "undefined") return {};
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_err) {
      return {};
    }
  }

  function saveStoredOrders(orders) {
    try {
      if (typeof localStorage === "undefined") return;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
    } catch (_err) {
      // Ignore storage quota or private mode errors
    }
  }

  function createDemoOrder(rawHardware, rawStreamPlan, customerEmail) {
    const hw = normalizeHardware(rawHardware);
    const plan = normalizeStreamPlan(rawStreamPlan);
    const safeChannel = safeSlug(plan.channel_name, "MyStream", 32);
    const orderId = "demo_" + randomHex(12);
    const nowIso = new Date().toISOString();

    const order = {
      order_id: orderId,
      status: "paid",
      amount_rub: PRICE_RUB,
      payment_mode: PAYMENT_MODE,
      payment_provider: "platega_demo",
      channel_name: plan.channel_name,
      customer_email: String(customerEmail || "").trim(),
      filename: "OBS_Setup_" + safeChannel + ".zip",
      created_at: nowIso,
      paid_at: nowIso,
      hardware: hw,
      stream_plan: plan,
    };

    const all = loadStoredOrders();
    all[orderId] = order;
    saveStoredOrders(all);
    return order;
  }

  function getDemoOrder(orderId) {
    const all = loadStoredOrders();
    return all[orderId] || null;
  }

  const api = {
    PRICE_RUB,
    PAYMENT_MODE,
    ECHO_REF_URL,
    getCatalog,
    analyzeHardware,
    previewPlan,
    createDemoOrder,
    getDemoOrder,
    buildGuideHtml,
    buildGuideTxt,
    buildZipBlob,
    _internal: {
      buildZipBytes,
      planCore,
      buildBasicIni,
      buildServiceJson,
      buildStreamEncoderJson,
      generateSceneCollection,
    },
  };

  global.StreamStartLocalEngine = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
