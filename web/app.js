/* ==========================================================================
   OBS Старт — Stage 1 MVP Frontend Wizard (Vanilla ES6)
   Dual-mode: FastAPI REST backend (./api/*) OR browser client-engine.js
   (GitHub Pages / static fallback via window.StreamStartLocalEngine).
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'obs_start_wizard_v1';

  const STEPS = [
    { id: 1, short: 'Компьютер', title: 'Твой компьютер и оборудование' },
    { id: 2, short: 'Что потянет', title: 'Что потянет твоя система и выбор формата' },
    { id: 3, short: 'Стрим и донаты', title: 'Платформа, донаты, чат и сцены' },
    { id: 4, short: 'Проверка и оплата', title: 'Твой готовый профиль OBS и оплата' },
    { id: 5, short: 'Архив и инструкция', title: 'Профиль готов! Забирай и запускай стрим' },
  ];

  /* Fallback catalog ensures immediate clarity and safe hydration */
  const DEFAULT_CATALOG = {
    echo_ref_url: 'https://echoplay.ru/?ref=SHUMNIIV',
    price_rub: 1490,
    payment_mode: 'demo',
    presets: [
      {
        id: 'mac_m1_8',
        label: 'MacBook Air M1 8 ГБ',
        subtitle: 'macOS, 8 ГБ, 1 экран',
        hardware: {
          os: 'macos_apple_silicon',
          preset_id: 'mac_m1_8',
          cpu_tier: 'apple_m1',
          gpu_type: 'apple_silicon',
          gpu_model: 'Apple M1 (встроенная)',
          ram_gb: 8,
          monitors_count: 1,
          monitor_resolution: '2560x1600',
          upload_mbps: 50,
          camera_type: 'builtin',
          mic_type: 'usb_condenser',
        },
      },
      {
        id: 'mac_m2_16',
        label: 'MacBook Pro M2/M3 16 ГБ',
        subtitle: 'macOS, 16 ГБ, Retina',
        hardware: {
          os: 'macos_apple_silicon',
          preset_id: 'mac_m2_16',
          cpu_tier: 'apple_m2_m3',
          gpu_type: 'apple_silicon',
          gpu_model: 'Apple M2 / M3',
          ram_gb: 16,
          monitors_count: 1,
          monitor_resolution: '2560x1600',
          upload_mbps: 100,
          camera_type: 'iphone_continuity',
          mic_type: 'usb_dynamic',
        },
      },
      {
        id: 'win_rtx_mid',
        label: 'ПК с RTX 3060 / 4060',
        subtitle: 'Windows, 16 ГБ, NVENC',
        hardware: {
          os: 'windows',
          preset_id: 'win_rtx_mid',
          cpu_tier: 'mid',
          gpu_type: 'nvidia_rtx',
          gpu_model: 'NVIDIA RTX 3060 / 4060',
          ram_gb: 16,
          monitors_count: 2,
          monitor_resolution: '1920x1080',
          upload_mbps: 100,
          camera_type: 'usb_1080p',
          mic_type: 'usb_condenser',
        },
      },
      {
        id: 'win_gtx_entry',
        label: 'ПК с GTX 1650 / 1660',
        subtitle: 'Windows, 16 ГБ, GTX',
        hardware: {
          os: 'windows',
          preset_id: 'win_gtx_entry',
          cpu_tier: 'mid',
          gpu_type: 'nvidia_gtx',
          gpu_model: 'NVIDIA GTX 1650 / 1660',
          ram_gb: 16,
          monitors_count: 1,
          monitor_resolution: '1920x1080',
          upload_mbps: 50,
          camera_type: 'usb_1080p',
          mic_type: 'headset',
        },
      },
      {
        id: 'win_igpu_laptop',
        label: 'Обычный ноутбук Windows',
        subtitle: 'Встроенная графика, 8 ГБ',
        hardware: {
          os: 'windows',
          preset_id: 'win_igpu_laptop',
          cpu_tier: 'entry',
          gpu_type: 'integrated',
          gpu_model: 'Встроенная графика',
          ram_gb: 8,
          monitors_count: 1,
          monitor_resolution: '1920x1080',
          upload_mbps: 30,
          camera_type: 'builtin',
          mic_type: 'builtin',
        },
      },
    ],
    options: {
      os: [
        { id: 'windows', label: 'Windows 10 / 11', sub: 'Игровые ПК и большинство ноутбуков' },
        { id: 'macos_apple_silicon', label: 'macOS (Apple Silicon M1–M4)', sub: 'MacBook и Mac на чипах M1, M2, M3, M4' },
        { id: 'macos_intel', label: 'macOS (Intel)', sub: 'Mac на процессоре Intel (до 2020 года)' },
        { id: 'linux', label: 'Linux', sub: 'Ubuntu, Fedora, Arch и другие' },
      ],
      cpu_tier: [
        { id: 'entry', label: 'Начальный', sub: 'Core i3, Ryzen 3, офисный ноутбук' },
        { id: 'mid', label: 'Средний', sub: 'Core i5, Ryzen 5' },
        { id: 'strong', label: 'Мощный', sub: 'Core i7 / i9, Ryzen 7 / 9' },
      ],
      apple_cpu_tier: [
        { id: 'apple_m1', label: 'Apple M1', sub: 'MacBook Air / Pro M1, Mac mini M1' },
        { id: 'apple_m2_m3', label: 'Apple M2 / M3', sub: 'MacBook Air / Pro M2 и M3' },
        { id: 'apple_m4_pro', label: 'Apple M4 / Pro / Max', sub: 'Новые M4 или чипы Pro / Max' },
      ],
      gpu_type: [
        { id: 'nvidia_rtx', label: 'NVIDIA RTX', sub: 'Серии 20xx, 30xx, 40xx, 50xx' },
        { id: 'nvidia_gtx', label: 'NVIDIA GTX', sub: 'Серии 10xx, 16xx' },
        { id: 'amd_rx', label: 'AMD Radeon RX', sub: 'Дискретная карта AMD' },
        { id: 'intel_arc', label: 'Intel Arc', sub: 'Дискретная карта Intel' },
        { id: 'integrated', label: 'Встроенная графика', sub: 'Без отдельной видеокарты' },
      ],
      ram_gb: [8, 16, 32, 64],
      monitors_count: [
        { id: 1, label: '1 монитор', sub: 'Только экран ноутбука или один дисплей' },
        { id: 2, label: '2 монитора', sub: 'Удобно держать чат и OBS сбоку' },
        { id: 3, label: '3 и больше', sub: 'Свободное место под все окна' },
      ],
      monitor_resolution: [
        { id: '1920x1080', label: '1920x1080 (Full HD)' },
        { id: '2560x1440', label: '2560x1440 (2K QHD)' },
        { id: '2560x1600', label: '2560x1600 (MacBook Retina)' },
        { id: '3840x2160', label: '3840x2160 (4K UHD)' },
        { id: '1366x768', label: '1366x768 (HD ноутбук)' },
      ],
      camera_type: [
        { id: 'none', label: 'Нет камеры', sub: 'Стрим без вебки' },
        { id: 'builtin', label: 'Встроенная в ноутбук', sub: 'Штатная камера экрана' },
        { id: 'usb_1080p', label: 'USB вебка 1080p', sub: 'Logitech C920, StreamCam и аналоги' },
        { id: 'usb_4k', label: 'USB вебка 4K', sub: 'Brio, Elgato Facecam Pro и аналоги' },
        { id: 'iphone_continuity', label: 'iPhone как камера', sub: 'Через Continuity Camera или приложение' },
        { id: 'dslr_capture', label: 'Фотоаппарат + карта захвата', sub: 'Sony / Canon через Cam Link' },
      ],
      mic_type: [
        { id: 'builtin', label: 'Встроенный', sub: 'Микрофон ноутбука' },
        { id: 'headset', label: 'Гарнитура', sub: 'Наушники с микрофоном' },
        { id: 'usb_condenser', label: 'USB конденсаторный', sub: 'Fifine, HyperX, Blue Yeti и аналоги' },
        { id: 'usb_dynamic', label: 'USB динамический', sub: 'Shure MV7, Fifine K688 и аналоги' },
        { id: 'xlr_interface', label: 'Профессиональный XLR', sub: 'Через звуковую карту' },
      ],
      camera_shape: [
        { id: 'rounded', label: 'Скруглённые углы', sub: 'Аккуратная рамка' },
        { id: 'circle', label: 'Кружок', sub: 'Компактный формат' },
        { id: 'rect', label: 'Прямоугольник', sub: 'Классика без маски' },
        { id: 'chromakey', label: 'Хромакей', sub: 'Вырез зелёного фона' },
      ],
      camera_corner: [
        { id: 'bottom_right', label: 'Справа снизу' },
        { id: 'bottom_left', label: 'Слева снизу' },
        { id: 'top_right', label: 'Справа сверху' },
      ],
      chat_position: [
        { id: 'bottom_left', label: 'Слева снизу' },
        { id: 'bottom_right', label: 'Справа снизу' },
        { id: 'top_right', label: 'Справа сверху' },
      ],
    },
    platforms: [
      {
        id: 'twitch',
        label: 'Twitch',
        register_url: 'https://www.twitch.tv/signup',
        stream_key_hint: 'Панель управления автора -> Настройки -> Трансляция -> Основной ключ трансляции.',
      },
      {
        id: 'kick',
        label: 'Kick',
        register_url: 'https://kick.com/',
        stream_key_hint: 'Панель создателя (Creator Dashboard) -> Настройки -> Ключ трансляции (Stream Key и URL).',
      },
      {
        id: 'youtube',
        label: 'YouTube',
        register_url: 'https://studio.youtube.com/',
        stream_key_hint: 'Творческая студия YouTube -> Начать трансляцию -> скопируй ключ трансляции. Активация первого эфира занимает до 24 часов.',
      },
      {
        id: 'vkplay',
        label: 'VK Play Live',
        register_url: 'https://live.vkvideo.ru/',
        stream_key_hint: 'Студия стримера -> Настройки трансляции -> RTMP URL и ключ потока.',
      },
      {
        id: 'telegram',
        label: 'Telegram',
        register_url: 'https://telegram.org/',
        stream_key_hint: 'Открой свой канал -> Видеочат / Трансляция -> Транслировать через... -> скопируй URL сервера и ключ.',
      },
    ],
  };

  /* Inline SVG Icon Library (zero emojis) */
  const ICONS = {
    cpu: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>`,
    monitor: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/></svg>`,
    camera: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M23 7l-7 5 7 5V7z"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>`,
    mic: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="23"/><line x1="8" y1="23" x2="16" y2="23"/></svg>`,
    zap: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`,
    layers: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
    tv: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="15" rx="2"/><polyline points="17 2 12 7 7 2"/></svg>`,
    wallet: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/></svg>`,
    chat: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>`,
    sliders: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>`,
    package: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="16.5" y1="9.4" x2="7.5" y2="4.21"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>`,
    check: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`,
    checkCircle: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
    alert: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    info: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
    download: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
    external: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
    arrowRight: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`,
    arrowLeft: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>`,
    chevronRight: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>`,
    file: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`,
    keyboard: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="M6 8h.01M10 8h.01M14 8h.01M18 8h.01M8 12h.01M12 12h.01M16 12h.01M7 16h10"/></svg>`,
    laptop: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16"/></svg>`,
  };

  function createDefaultState() {
    return {
      step: 1,
      maxReachedStep: 1,
      presetFeedback: '',
      hardware: {
        os: 'windows',
        preset_id: 'win_rtx_mid',
        cpu_tier: 'mid',
        gpu_type: 'nvidia_rtx',
        gpu_model: 'NVIDIA RTX 3060 / 4060',
        ram_gb: 16,
        monitors_count: 2,
        monitor_resolution: '1920x1080',
        upload_mbps: 100,
        camera_type: 'usb_1080p',
        mic_type: 'usb_condenser',
      },
      stream_plan: {
        channel_name: '',
        formats: [],
        platform: 'twitch',
        has_platform_account: true,
        want_donations: true,
        has_donation_account: false,
        donation_service: 'echo',
        donation_widget_url: '',
        want_chat_overlay: true,
        chat_position: 'bottom_left',
        chat_widget_url: '',
        camera_shape: 'rounded',
        camera_corner: 'bottom_right',
        separate_music_audio: true,
        include_starting_screen: true,
        include_brb_screen: true,
        include_ending_screen: true,
      },
      customer_email: '',
      analysis: null,
      preview: null,
      order: null,
    };
  }

  let catalog = JSON.parse(JSON.stringify(DEFAULT_CATALOG));
  let state = loadState();
  let runtimeMode = 'pending'; // 'api' | 'local'
  let uiBusy = false;
  let zipDownloading = false;
  let globalError = '';
  let activeGuideBlobUrl = null;

  const rootEl = document.getElementById('wizard-root');
  const stepperEl = document.getElementById('stepper');
  const mobileProgressEl = document.getElementById('mobile-progress');
  const globalAlertEl = document.getElementById('global-alert');
  const brandLinkEl = document.getElementById('brand-link');

  /* ==========================================================================
     Runtime Mode Detection & Unified Data Layer (REST API / Local Engine)
     ========================================================================== */

  function getLocalEngine() {
    return window.StreamStartLocalEngine || null;
  }

  function isKnownStaticHost() {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mode') === 'local') return true;
    if (window.location.protocol === 'file:') return true;
    const host = (window.location.hostname || '').toLowerCase();
    return host.endsWith('.github.io');
  }

  async function detectRuntimeMode() {
    if (isKnownStaticHost() && getLocalEngine()) {
      return 'local';
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    try {
      const res = await fetch('./api/health', {
        method: 'GET',
        cache: 'no-store',
        signal: controller.signal,
      });
      if (res.ok) {
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('application/json')) {
          const data = await res.json();
          if (data && data.ok === true) {
            return 'api';
          }
        }
      }
    } catch {
      // Backend unreachable or timed out -> fall back to browser engine
    } finally {
      clearTimeout(timer);
    }

    return getLocalEngine() ? 'local' : 'api';
  }

  function resolveRelativeUrl(url) {
    if (!url) return '';
    if (/^https?:\/\//i.test(url) || url.startsWith('blob:')) return url;
    if (url.startsWith('/')) return `.${url}`;
    return url;
  }

  async function apiRequest(url, options = {}) {
    const res = await fetch(resolveRelativeUrl(url), {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });

    const contentType = res.headers.get('content-type') || '';
    let data = null;
    if (contentType.includes('application/json')) {
      data = await res.json();
    } else {
      const text = await res.text();
      data = { detail: text };
    }

    if (!res.ok) {
      const msg = (data && (data.detail || data.error || data.message)) || `Ошибка сервера (${res.status})`;
      throw new Error(typeof msg === 'string' ? msg : JSON.stringify(msg));
    }
    return data;
  }

  async function callGetCatalog() {
    if (runtimeMode === 'local') {
      const engine = getLocalEngine();
      if (!engine || typeof engine.getCatalog !== 'function') {
        throw new Error('Локальный движок не загружен.');
      }
      return await Promise.resolve(engine.getCatalog());
    }
    return await apiRequest('./api/catalog', { method: 'GET' });
  }

  async function callAnalyze(hardware) {
    if (runtimeMode === 'local') {
      const engine = getLocalEngine();
      if (!engine || typeof engine.analyzeHardware !== 'function') {
        throw new Error('Локальный анализатор недоступен.');
      }
      return await Promise.resolve(engine.analyzeHardware(hardware));
    }
    return await apiRequest('./api/analyze', {
      method: 'POST',
      body: JSON.stringify({ hardware }),
    });
  }

  async function callPreviewPlan(hardware, stream_plan) {
    if (runtimeMode === 'local') {
      const engine = getLocalEngine();
      if (!engine || typeof engine.previewPlan !== 'function') {
        throw new Error('Локальный генератор плана недоступен.');
      }
      return await Promise.resolve(engine.previewPlan(hardware, stream_plan));
    }
    return await apiRequest('./api/preview-plan', {
      method: 'POST',
      body: JSON.stringify({ hardware, stream_plan }),
    });
  }

  async function callCreateAndPayOrder(hardware, stream_plan, customer_email) {
    if (runtimeMode === 'local') {
      const engine = getLocalEngine();
      if (!engine || typeof engine.createDemoOrder !== 'function') {
        throw new Error('Локальное оформление заказа недоступно.');
      }
      const orderResp = await Promise.resolve(
        engine.createDemoOrder(hardware, stream_plan, customer_email)
      );
      return {
        redirectUrl: null,
        order: {
          order_id: orderResp.order_id,
          status: orderResp.status || 'paid',
          amount_rub: orderResp.amount_rub || catalog.price_rub || 1490,
          filename: orderResp.filename || `OBS_Setup_${stream_plan.channel_name}.zip`,
          download_url: null,
          guide_url: null,
          mode: 'local',
        },
      };
    }

    const orderResp = await apiRequest('./api/orders', {
      method: 'POST',
      body: JSON.stringify({ hardware, stream_plan, customer_email }),
    });

    const orderId = orderResp.order_id;
    if (!orderId) {
      throw new Error('Сервер не вернул номер заказа.');
    }

    if (orderResp.payment_mode === 'platega' && orderResp.checkout_url) {
      return { redirectUrl: orderResp.checkout_url, order: null };
    }

    const paidResp = await apiRequest(`./api/orders/${encodeURIComponent(orderId)}/pay-demo`, {
      method: 'POST',
      body: JSON.stringify({}),
    });

    return {
      redirectUrl: null,
      order: {
        order_id: paidResp.order_id || orderId,
        status: paidResp.status || 'paid',
        amount_rub: paidResp.amount_rub || orderResp.amount_rub || catalog.price_rub || 1490,
        download_url: resolveRelativeUrl(
          paidResp.download_url || `./api/orders/${encodeURIComponent(orderId)}/download`
        ),
        guide_url: resolveRelativeUrl(
          paidResp.guide_url || `./api/orders/${encodeURIComponent(orderId)}/guide`
        ),
        filename: paidResp.filename || `OBS_Setup_${stream_plan.channel_name}.zip`,
        mode: 'api',
      },
    };
  }

  function revokeGuideBlobUrl() {
    if (activeGuideBlobUrl) {
      URL.revokeObjectURL(activeGuideBlobUrl);
      activeGuideBlobUrl = null;
    }
  }

  function ensureLocalGuideUrl() {
    revokeGuideBlobUrl();
    const engine = getLocalEngine();
    if (!engine || typeof engine.buildGuideHtml !== 'function') return '';
    try {
      const html = engine.buildGuideHtml(
        sanitizeHardware(state.hardware),
        sanitizeStreamPlan(state.stream_plan)
      );
      if (typeof html !== 'string') return '';
      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
      activeGuideBlobUrl = URL.createObjectURL(blob);
      return activeGuideBlobUrl;
    } catch {
      return '';
    }
  }

  /* ==========================================================================
     State Persistence & Defensive Normalization
     ========================================================================== */

  function loadState() {
    const base = createDefaultState();
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return base;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;
      const merged = {
        ...base,
        ...parsed,
        hardware: { ...base.hardware, ...(parsed.hardware || {}) },
        stream_plan: { ...base.stream_plan, ...(parsed.stream_plan || {}) },
      };
      if (merged.step >= 2 && !merged.analysis) merged.step = 1;
      if (merged.step >= 4 && !merged.preview) merged.step = merged.analysis ? 3 : 1;
      if (merged.step === 5 && !merged.order) merged.step = merged.preview ? 4 : 1;
      merged.maxReachedStep = Math.max(merged.step, merged.maxReachedStep || 1);
      return merged;
    } catch {
      return base;
    }
  }

  function saveState() {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function escapeHtml(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatRub(amount) {
    const num = Number(amount) || 1490;
    return `${num.toLocaleString('ru-RU')} ₽`;
  }

  function sanitizeHardware(hw) {
    const isApple = hw.os === 'macos_apple_silicon';
    return {
      os: hw.os || 'windows',
      preset_id: hw.preset_id || 'custom',
      cpu_tier: isApple
        ? (['apple_m1', 'apple_m2_m3', 'apple_m4_pro'].includes(hw.cpu_tier) ? hw.cpu_tier : 'apple_m1')
        : (['entry', 'mid', 'strong'].includes(hw.cpu_tier) ? hw.cpu_tier : 'mid'),
      gpu_type: isApple ? 'apple_silicon' : (hw.gpu_type === 'apple_silicon' ? 'integrated' : (hw.gpu_type || 'integrated')),
      gpu_model: String(hw.gpu_model || '').trim(),
      ram_gb: Number(hw.ram_gb) || 16,
      monitors_count: Number(hw.monitors_count) || 1,
      monitor_resolution: hw.monitor_resolution || '1920x1080',
      upload_mbps: Math.max(5, Math.min(500, Number(hw.upload_mbps) || 50)),
      camera_type: hw.camera_type || 'builtin',
      mic_type: hw.mic_type || 'builtin',
    };
  }

  function sanitizeStreamPlan(plan) {
    const formats = Array.isArray(plan.formats) && plan.formats.length > 0 ? plan.formats : ['just_chatting'];
    const wantDonations = Boolean(plan.want_donations);
    return {
      channel_name: String(plan.channel_name || '').trim() || 'MyStream',
      formats,
      platform: plan.platform || 'twitch',
      has_platform_account: Boolean(plan.has_platform_account),
      want_donations: wantDonations,
      has_donation_account: wantDonations ? Boolean(plan.has_donation_account) : false,
      donation_service: wantDonations ? (plan.donation_service && plan.donation_service !== 'none' ? plan.donation_service : 'echo') : 'none',
      donation_widget_url: wantDonations ? String(plan.donation_widget_url || '').trim() : '',
      want_chat_overlay: Boolean(plan.want_chat_overlay),
      chat_position: plan.chat_position || 'bottom_left',
      chat_widget_url: plan.want_chat_overlay ? String(plan.chat_widget_url || '').trim() : '',
      camera_shape: plan.camera_shape || 'rounded',
      camera_corner: plan.camera_corner || 'bottom_right',
      separate_music_audio: Boolean(plan.separate_music_audio),
      include_starting_screen: Boolean(plan.include_starting_screen),
      include_brb_screen: Boolean(plan.include_brb_screen),
      include_ending_screen: Boolean(plan.include_ending_screen),
    };
  }

  function mergeCatalogFromApi(apiData) {
    if (!apiData || typeof apiData !== 'object') return;
    const merged = JSON.parse(JSON.stringify(DEFAULT_CATALOG));

    if (apiData.echo_ref_url) merged.echo_ref_url = apiData.echo_ref_url;
    else if (apiData.echo && apiData.echo.ref_url) merged.echo_ref_url = apiData.echo.ref_url;
    else if (apiData.donations && apiData.donations.echo_ref_url) merged.echo_ref_url = apiData.donations.echo_ref_url;

    if (apiData.price_rub) merged.price_rub = Number(apiData.price_rub) || 1490;
    if (apiData.payment_mode) merged.payment_mode = apiData.payment_mode;

    if (Array.isArray(apiData.presets) && apiData.presets.length > 0) {
      merged.presets = apiData.presets.map((p) => {
        const fallback = DEFAULT_CATALOG.presets.find((d) => d.id === p.id);
        const rawHw = p.hardware || p.values || p.config || p;
        const hw = {
          ...(fallback ? fallback.hardware : DEFAULT_CATALOG.presets[0].hardware),
          os: rawHw.os || (fallback && fallback.hardware.os) || 'windows',
          preset_id: p.id || 'custom',
          cpu_tier: rawHw.cpu_tier || (fallback && fallback.hardware.cpu_tier) || 'mid',
          gpu_type: rawHw.gpu_type || (fallback && fallback.hardware.gpu_type) || 'integrated',
          gpu_model: rawHw.gpu_model != null ? rawHw.gpu_model : ((fallback && fallback.hardware.gpu_model) || ''),
          ram_gb: Number(rawHw.ram_gb) || (fallback && fallback.hardware.ram_gb) || 16,
          monitors_count: Number(rawHw.monitors_count) || (fallback && fallback.hardware.monitors_count) || 1,
          monitor_resolution: rawHw.monitor_resolution || (fallback && fallback.hardware.monitor_resolution) || '1920x1080',
          upload_mbps: Number(rawHw.upload_mbps) || (fallback && fallback.hardware.upload_mbps) || 50,
          camera_type: rawHw.camera_type || (fallback && fallback.hardware.camera_type) || 'builtin',
          mic_type: rawHw.mic_type || (fallback && fallback.hardware.mic_type) || 'builtin',
        };
        return {
          id: p.id,
          label: p.label || p.title || p.name || (fallback ? fallback.label : p.id),
          subtitle: p.subtitle || p.description || (fallback ? fallback.subtitle : ''),
          hardware: hw,
        };
      });
    }

    if (Array.isArray(apiData.platforms) && apiData.platforms.length > 0) {
      merged.platforms = apiData.platforms.map((pl) => {
        const id = pl.id || pl.value;
        const fallback = DEFAULT_CATALOG.platforms.find((d) => d.id === id);
        return {
          id,
          label: pl.label || pl.title || pl.name || (fallback ? fallback.label : id),
          register_url: pl.register_url || pl.signup_url || pl.url || (fallback ? fallback.register_url : ''),
          stream_key_url: pl.stream_key_url || '',
          stream_key_hint: pl.stream_key_hint || pl.stream_key_path || pl.key_path || pl.hint || (fallback ? fallback.stream_key_hint : ''),
          beginner_note: pl.beginner_note || '',
        };
      });
    }

    catalog = merged;
  }

  /* ==========================================================================
     Alerts & Navigation
     ========================================================================== */

  function showError(message) {
    globalError = message || '';
    renderGlobalAlert();
  }

  function clearError() {
    if (!globalError) return;
    globalError = '';
    renderGlobalAlert();
  }

  function renderGlobalAlert() {
    if (!globalError) {
      globalAlertEl.hidden = true;
      globalAlertEl.innerHTML = '';
      return;
    }
    globalAlertEl.hidden = false;
    globalAlertEl.innerHTML = `
      <div class="global-alert-body">
        <span class="callout-icon">${ICONS.alert}</span>
        <span>${escapeHtml(globalError)}</span>
      </div>
      <button type="button" class="global-alert-close" id="dismiss-alert-btn" aria-label="Закрыть сообщение">Закрыть</button>
    `;
    const btn = document.getElementById('dismiss-alert-btn');
    if (btn) btn.addEventListener('click', clearError);
  }

  function goToStep(stepNum) {
    const target = Number(stepNum);
    if (target < 1 || target > 5) return;
    if (target >= 2 && !state.analysis) return;
    if (target >= 4 && !state.preview) return;
    if (target === 5 && !state.order) return;

    if (state.step === 5 && target !== 5) {
      revokeGuideBlobUrl();
    }

    state.step = target;
    state.maxReachedStep = Math.max(state.maxReachedStep, target);
    clearError();
    saveState();
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function canJumpToStep(stepId) {
    if (stepId === state.step) return false;
    if (stepId === 1) return true;
    if (stepId === 2) return Boolean(state.analysis);
    if (stepId === 3) return Boolean(state.analysis);
    if (stepId === 4) return Boolean(state.preview);
    if (stepId === 5) return Boolean(state.order);
    return false;
  }

  function renderStepper() {
    stepperEl.innerHTML = STEPS.map((s, idx) => {
      const isActive = state.step === s.id;
      const isDone = s.id < state.step;
      const clickable = canJumpToStep(s.id);
      const cls = [
        'step-pill',
        isActive ? 'is-active' : '',
        isDone ? 'is-done' : '',
        clickable ? 'is-clickable' : '',
      ].filter(Boolean).join(' ');

      const sep = idx < STEPS.length - 1 ? `<span class="step-sep" aria-hidden="true">${ICONS.chevronRight}</span>` : '';
      return `
        <button
          type="button"
          class="${cls}"
          data-jump-step="${s.id}"
          ${clickable ? '' : 'disabled'}
          aria-current="${isActive ? 'step' : 'false'}"
        >
          <span class="step-num">${isDone ? ICONS.check : s.id}</span>
          <span>${escapeHtml(s.short)}</span>
        </button>
        ${sep}
      `;
    }).join('');

    stepperEl.querySelectorAll('[data-jump-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!btn.disabled) goToStep(Number(btn.dataset.jumpStep));
      });
    });

    const cur = STEPS.find((s) => s.id === state.step) || STEPS[0];
    const pct = Math.round((state.step / STEPS.length) * 100);
    mobileProgressEl.innerHTML = `
      <div class="mobile-progress-row">
        <span class="mobile-progress-title">${escapeHtml(cur.short)}</span>
        <span class="mobile-progress-step">Шаг ${state.step} из ${STEPS.length}</span>
      </div>
      <div class="mobile-progress-track" role="progressbar" aria-valuenow="${state.step}" aria-valuemin="1" aria-valuemax="${STEPS.length}">
        <div class="mobile-progress-fill" style="width: ${pct}%"></div>
      </div>
    `;
  }

  /* ==========================================================================
     Step 1: Hardware & Peripherals
     ========================================================================== */

  function renderStep1() {
    const hw = state.hardware;
    const isAppleSilicon = hw.os === 'macos_apple_silicon';
    const cpuList = isAppleSilicon ? catalog.options.apple_cpu_tier : catalog.options.cpu_tier;
    const uploadQuickPicks = [10, 25, 50, 100, 200];

    return `
      <section class="step-view" data-step="1">
        <div class="step-header">
          <div class="step-eyebrow">Шаг 1 из 5</div>
          <h1 class="step-title">Твой компьютер и оборудование</h1>
          <p class="step-lead">Выбери готовый вариант под свой комп или укажи параметры вручную. Мы проверим запас мощности и подберём рабочие настройки OBS без лишних зависаний.</p>
        </div>

        <div class="stack">
          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <span class="card-icon">${ICONS.zap}</span>
                <div>
                  <h2 class="card-title">Быстрый выбор компьютера</h2>
                  <p class="card-subtitle">Нажми на похожий вариант, все поля ниже заполнятся сами. Потом можно поправить любую мелочь.</p>
                </div>
              </div>
            </div>
            <div class="presets-grid">
              ${catalog.presets.map((p) => `
                <button
                  type="button"
                  class="preset-btn ${hw.preset_id === p.id ? 'is-selected' : ''}"
                  data-preset-id="${escapeHtml(p.id)}"
                >
                  <span class="preset-title">${escapeHtml(p.label)}</span>
                  ${p.subtitle ? `<span class="preset-meta">${escapeHtml(p.subtitle)}</span>` : ''}
                </button>
              `).join('')}
            </div>
            ${state.presetFeedback ? `
              <div class="preset-feedback">
                ${ICONS.check}
                <span>${escapeHtml(state.presetFeedback)}</span>
              </div>
            ` : ''}
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <span class="card-icon">${ICONS.laptop}</span>
                <div>
                  <h2 class="card-title">Операционная система</h2>
                  <p class="card-subtitle">От системы зависят встроенные источники захвата и кодировщик видео в OBS.</p>
                </div>
              </div>
            </div>
            <div class="choice-grid choice-grid-4">
              ${catalog.options.os.map((item) => `
                <button
                  type="button"
                  class="choice-card ${hw.os === item.id ? 'is-selected' : ''}"
                  data-hw-field="os"
                  data-hw-value="${escapeHtml(item.id)}"
                >
                  <span class="choice-card-title">${escapeHtml(item.label)}</span>
                  <span class="choice-card-sub">${escapeHtml(item.sub || '')}</span>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <span class="card-icon">${ICONS.cpu}</span>
                <div>
                  <h2 class="card-title">Железо и интернет</h2>
                  <p class="card-subtitle">Нужно, чтобы рассчитать кодировщик, разрешение, частоту кадров и стабильный битрейт.</p>
                </div>
              </div>
            </div>

            <div class="field-grid">
              <div class="field field-full">
                <div class="field-label">Видеокарта</div>
                ${isAppleSilicon ? `
                  <div class="locked-info">
                    ${ICONS.info}
                    <span>На Mac с чипами Apple Silicon работает встроенный аппаратный кодировщик <strong>Apple VideoToolbox</strong>. Отдельную видеокарту выбирать не нужно.</span>
                  </div>
                ` : `
                  <div class="choice-grid">
                    ${catalog.options.gpu_type.map((g) => `
                      <button
                        type="button"
                        class="choice-card ${hw.gpu_type === g.id ? 'is-selected' : ''}"
                        data-hw-field="gpu_type"
                        data-hw-value="${escapeHtml(g.id)}"
                      >
                        <span class="choice-card-title">${escapeHtml(g.label)}</span>
                        <span class="choice-card-sub">${escapeHtml(g.sub || '')}</span>
                      </button>
                    `).join('')}
                  </div>
                `}
              </div>

              ${!isAppleSilicon ? `
                <div class="field field-full">
                  <label class="field-label" for="gpu-model-input">Модель видеокарты (если знаешь, необязательно)</label>
                  <input
                    id="gpu-model-input"
                    type="text"
                    class="text-input"
                    placeholder="Например: RTX 4060, GTX 1660 Super, RX 6600"
                    value="${escapeHtml(hw.gpu_model || '')}"
                  >
                </div>
              ` : ''}

              <div class="field field-full">
                <div class="field-label">${isAppleSilicon ? 'Чип Apple Silicon' : 'Процессор'}</div>
                <div class="choice-grid choice-grid-3">
                  ${cpuList.map((c) => `
                    <button
                      type="button"
                      class="choice-card ${hw.cpu_tier === c.id ? 'is-selected' : ''}"
                      data-hw-field="cpu_tier"
                      data-hw-value="${escapeHtml(c.id)}"
                    >
                      <span class="choice-card-title">${escapeHtml(c.label)}</span>
                      <span class="choice-card-sub">${escapeHtml(c.sub || '')}</span>
                    </button>
                  `).join('')}
                </div>
              </div>

              <div class="field">
                <div class="field-label">Оперативная память (ОЗУ)</div>
                <div class="pill-row">
                  ${catalog.options.ram_gb.map((gb) => `
                    <button
                      type="button"
                      class="pill-btn ${Number(hw.ram_gb) === gb ? 'is-selected' : ''}"
                      data-hw-field="ram_gb"
                      data-hw-value="${gb}"
                      data-hw-type="number"
                    >
                      ${gb} ГБ
                    </button>
                  `).join('')}
                </div>
              </div>

              <div class="field">
                <div class="field-label">Скорость отдачи интернета (Upload)</div>
                <div class="slider-box">
                  <div class="slider-top">
                    <span class="field-hint">Влияет на чёткость и стабильность потока</span>
                    <span class="slider-value" id="upload-mbps-value">${Number(hw.upload_mbps) || 50} Мбит/с</span>
                  </div>
                  <input
                    id="upload-mbps-slider"
                    class="range-input"
                    type="range"
                    min="5"
                    max="300"
                    step="5"
                    value="${Math.min(300, Math.max(5, Number(hw.upload_mbps) || 50))}"
                    aria-label="Скорость отдачи интернета в мегабитах в секунду"
                  >
                  <div class="pill-row">
                    ${uploadQuickPicks.map((val) => `
                      <button
                        type="button"
                        class="pill-btn ${Number(hw.upload_mbps) === val ? 'is-selected' : ''}"
                        data-upload-pick="${val}"
                      >
                        ${val === 200 ? '200+ Мбит/с' : `${val} Мбит/с`}
                      </button>
                    `).join('')}
                  </div>
                </div>
                <p class="field-hint">Смотри именно число Upload (Отдача). Проверить за 15 секунд можно на <a href="https://www.speedtest.net/" target="_blank" rel="noopener">speedtest.net</a>.</p>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <span class="card-icon">${ICONS.monitor}</span>
                <div>
                  <h2 class="card-title">Мониторы</h2>
                  <p class="card-subtitle">Если монитор один, подскажем удобную схему, чтобы видеть чат во время эфира.</p>
                </div>
              </div>
            </div>
            <div class="field-grid">
              <div class="field field-full">
                <div class="field-label">Сколько мониторов подключено</div>
                <div class="choice-grid choice-grid-3">
                  ${catalog.options.monitors_count.map((m) => `
                    <button
                      type="button"
                      class="choice-card ${Number(hw.monitors_count) === m.id ? 'is-selected' : ''}"
                      data-hw-field="monitors_count"
                      data-hw-value="${m.id}"
                      data-hw-type="number"
                    >
                      <span class="choice-card-title">${escapeHtml(m.label)}</span>
                      <span class="choice-card-sub">${escapeHtml(m.sub || '')}</span>
                    </button>
                  `).join('')}
                </div>
              </div>

              <div class="field field-full">
                <div class="field-label">Разрешение основного экрана</div>
                <div class="pill-row">
                  ${catalog.options.monitor_resolution.map((r) => `
                    <button
                      type="button"
                      class="pill-btn ${hw.monitor_resolution === r.id ? 'is-selected' : ''}"
                      data-hw-field="monitor_resolution"
                      data-hw-value="${escapeHtml(r.id)}"
                    >
                      ${escapeHtml(r.label)}
                    </button>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <span class="card-icon">${ICONS.camera}</span>
                <div>
                  <h2 class="card-title">Камера и микрофон</h2>
                  <p class="card-subtitle">Подберём правильную цепочку фильтров для голоса и добавим камеру, если она есть.</p>
                </div>
              </div>
            </div>
            <div class="field-grid">
              <div class="field field-full">
                <div class="field-label">Камера</div>
                <div class="choice-grid choice-grid-3">
                  ${catalog.options.camera_type.map((c) => `
                    <button
                      type="button"
                      class="choice-card ${hw.camera_type === c.id ? 'is-selected' : ''}"
                      data-hw-field="camera_type"
                      data-hw-value="${escapeHtml(c.id)}"
                    >
                      <span class="choice-card-title">${escapeHtml(c.label)}</span>
                      <span class="choice-card-sub">${escapeHtml(c.sub || '')}</span>
                    </button>
                  `).join('')}
                </div>
              </div>

              <div class="field field-full">
                <div class="field-label">Микрофон</div>
                <div class="choice-grid choice-grid-3">
                  ${catalog.options.mic_type.map((m) => `
                    <button
                      type="button"
                      class="choice-card ${hw.mic_type === m.id ? 'is-selected' : ''}"
                      data-hw-field="mic_type"
                      data-hw-value="${escapeHtml(m.id)}"
                    >
                      <span class="choice-card-title">${escapeHtml(m.label)}</span>
                      <span class="choice-card-sub">${escapeHtml(m.sub || '')}</span>
                    </button>
                  `).join('')}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="step-nav step-nav-end">
          <button type="button" class="btn btn-primary btn-lg" id="analyze-btn" ${uiBusy ? 'disabled' : ''}>
            ${uiBusy ? `<span class="spinner" aria-hidden="true"></span><span>Анализируем систему...</span>` : `<span>Проанализировать систему</span>${ICONS.arrowRight}`}
          </button>
        </div>
      </section>
    `;
  }

  function bindStep1Events() {
    rootEl.querySelectorAll('[data-preset-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = catalog.presets.find((p) => p.id === btn.dataset.presetId);
        if (!preset) return;
        state.hardware = sanitizeHardware({ ...preset.hardware, preset_id: preset.id });
        state.presetFeedback = `Подставили параметры «${preset.label}». Ниже можно скорректировать любые пункты.`;
        state.analysis = null;
        state.preview = null;
        saveState();
        render();
      });
    });

    rootEl.querySelectorAll('[data-hw-field]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const field = btn.dataset.hwField;
        const rawVal = btn.dataset.hwValue;
        const val = btn.dataset.hwType === 'number' ? Number(rawVal) : rawVal;

        state.hardware[field] = val;
        state.hardware.preset_id = 'custom';
        state.presetFeedback = '';

        if (field === 'os') {
          if (val === 'macos_apple_silicon') {
            state.hardware.gpu_type = 'apple_silicon';
            state.hardware.gpu_model = 'Apple Silicon';
            if (!['apple_m1', 'apple_m2_m3', 'apple_m4_pro'].includes(state.hardware.cpu_tier)) {
              state.hardware.cpu_tier = 'apple_m1';
            }
          } else {
            if (state.hardware.gpu_type === 'apple_silicon') {
              state.hardware.gpu_type = val === 'windows' ? 'nvidia_rtx' : 'integrated';
              state.hardware.gpu_model = '';
            }
            if (['apple_m1', 'apple_m2_m3', 'apple_m4_pro'].includes(state.hardware.cpu_tier)) {
              state.hardware.cpu_tier = 'mid';
            }
          }
        }

        state.analysis = null;
        state.preview = null;
        saveState();
        render();
      });
    });

    const gpuModelInput = document.getElementById('gpu-model-input');
    if (gpuModelInput) {
      gpuModelInput.addEventListener('input', (e) => {
        state.hardware.gpu_model = e.target.value;
        state.hardware.preset_id = 'custom';
        saveState();
      });
    }

    const slider = document.getElementById('upload-mbps-slider');
    const sliderVal = document.getElementById('upload-mbps-value');
    if (slider) {
      slider.addEventListener('input', (e) => {
        const num = Number(e.target.value) || 50;
        state.hardware.upload_mbps = num;
        state.hardware.preset_id = 'custom';
        if (sliderVal) sliderVal.textContent = `${num} Мбит/с`;
        rootEl.querySelectorAll('[data-upload-pick]').forEach((p) => {
          p.classList.toggle('is-selected', Number(p.dataset.uploadPick) === num);
        });
        saveState();
      });
    }

    rootEl.querySelectorAll('[data-upload-pick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const num = Number(btn.dataset.uploadPick) || 50;
        state.hardware.upload_mbps = num;
        state.hardware.preset_id = 'custom';
        saveState();
        render();
      });
    });

    const analyzeBtn = document.getElementById('analyze-btn');
    if (analyzeBtn) {
      analyzeBtn.addEventListener('click', handleAnalyze);
    }
  }

  async function handleAnalyze() {
    if (uiBusy) return;
    uiBusy = true;
    clearError();
    render();

    try {
      const hardware = sanitizeHardware(state.hardware);
      state.hardware = hardware;
      const result = await callAnalyze(hardware);

      state.analysis = result;
      state.preview = null;

      const assessments = Array.isArray(result.formats_assessment) ? result.formats_assessment : [];
      const validIds = new Set(assessments.map((f) => f.id));
      state.stream_plan.formats = (state.stream_plan.formats || []).filter((id) => validIds.has(id));
      if (state.stream_plan.formats.length === 0 && assessments.length > 0) {
        const justChatting = assessments.find((f) => f.id === 'just_chatting');
        const firstRecommended = assessments.find((f) => f.status === 'recommended');
        state.stream_plan.formats = [(justChatting || firstRecommended || assessments[0]).id];
      }

      state.step = 2;
      state.maxReachedStep = Math.max(state.maxReachedStep, 2);
      saveState();
    } catch (err) {
      showError(`Не удалось проанализировать систему: ${err.message}`);
    } finally {
      uiBusy = false;
      render();
      if (state.step === 2) window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  /* ==========================================================================
     Step 2: Analysis Result & Format Picker
     ========================================================================== */

  function extractFilterSubtitle(item) {
    if (!item || typeof item !== 'object') return '';
    const candidate = item.summary || item.purpose || item.description || item.reason || item.why || '';
    return typeof candidate === 'string' ? candidate : '';
  }

  function inferFileDescription(path) {
    const p = String(path || '');
    if (p.endsWith('basic.ini')) return 'Настройки видео, звука и профиля OBS';
    if (p.endsWith('service.json')) return 'Параметры выбранной стриминговой площадки';
    if (p.endsWith('streamEncoder.json')) return 'Конфигурация кодировщика видео';
    if (p.startsWith('scenes/') || p.endsWith('_Scenes.json')) return 'Коллекция сцен, источников и фильтров';
    if (p.includes('cam_mask_')) return 'Альфа-маска рамки камеры (PNG)';
    if (p.includes('screen_')) return 'Заставка для стрима (1920x1080 PNG)';
    if (p.endsWith('ИНСТРУКЦИЯ.html')) return 'Персональная пошаговая инструкция';
    if (p.endsWith('ИНСТРУКЦИЯ.txt')) return 'Текстовая версия инструкции';
    return '';
  }

  function tierMeta(tier) {
    switch (tier) {
      case 'pro':
        return { label: 'Запас с головой', cls: 'badge-good' };
      case 'strong':
        return { label: 'Уверенная система', cls: 'badge-good' };
      case 'mid':
        return { label: 'Рабочий средний уровень', cls: 'badge-accent' };
      default:
        return { label: 'Стартовый уровень', cls: 'badge-warn' };
    }
  }

  function statusMeta(status, customLabel) {
    if (status === 'recommended') {
      return { label: customLabel || 'Потянет отлично', cls: 'badge-good' };
    }
    if (status === 'possible_with_limits') {
      return { label: customLabel || 'С ограничениями', cls: 'badge-warn' };
    }
    return { label: customLabel || 'Тяжело для этой системы', cls: 'badge-bad' };
  }

  function renderStep2() {
    const a = state.analysis;
    if (!a) return renderStep1();

    const enc = a.encoder_recommendation || {};
    const tier = tierMeta(a.tier);
    const warnings = Array.isArray(a.warnings) ? a.warnings : [];
    const micChain = Array.isArray(a.mic_chain_summary) ? a.mic_chain_summary : [];
    const formats = Array.isArray(a.formats_assessment) ? a.formats_assessment : [];
    const selectedFormats = Array.isArray(state.stream_plan.formats) ? state.stream_plan.formats : [];

    const hasHeavySelected = formats.some(
      (f) => selectedFormats.includes(f.id) && f.status === 'not_recommended'
    );

    const monitorTipText = typeof a.monitor_tip === 'string'
      ? a.monitor_tip
      : (a.monitor_tip && (a.monitor_tip.text || a.monitor_tip.message)) || '';

    return `
      <section class="step-view" data-step="2">
        <div class="step-header">
          <div class="step-eyebrow">Шаг 2 из 5</div>
          <h1 class="step-title">Что потянет твоя система и выбор формата</h1>
          <p class="step-lead">Вот честный разбор твоего компьютера и оптимальные настройки OBS. Ниже отметь форматы, которые хочешь вести.</p>
        </div>

        <div class="stack">
          <div class="card card-accent">
            <span class="badge ${tier.cls}">${escapeHtml(a.tier_label || tier.label)}</span>
            <h2 class="verdict-headline">${escapeHtml(a.headline || 'Система готова к стримам')}</h2>
            <p class="verdict-summary">${escapeHtml(a.summary || '')}</p>

            <div class="stats-strip">
              <div class="stat-box">
                <div class="stat-label">Кодировщик</div>
                <div class="stat-val">${escapeHtml(enc.human_name || enc.obs_encoder_id || 'Авто')}</div>
                ${enc.preset_note ? `<div class="stat-sub">${escapeHtml(enc.preset_note)}</div>` : ''}
              </div>
              <div class="stat-box">
                <div class="stat-label">Картинка</div>
                <div class="stat-val">${escapeHtml(enc.resolution || '1920x1080')} · ${escapeHtml(enc.fps || 60)} FPS</div>
                ${enc.base_canvas ? `<div class="stat-sub">Холст: ${escapeHtml(enc.base_canvas)}</div>` : ''}
              </div>
              <div class="stat-box">
                <div class="stat-label">Битрейт видео</div>
                <div class="stat-val">${escapeHtml(enc.bitrate_kbps || 4500)} кбит/с</div>
                <div class="stat-sub">${escapeHtml(enc.rate_control || 'CBR')}${enc.keyint_sec ? `, ключ. кадр ${enc.keyint_sec} с` : ''}</div>
              </div>
              <div class="stat-box">
                <div class="stat-label">Звук</div>
                <div class="stat-val">${escapeHtml(enc.audio_bitrate_kbps || 160)} кбит/с</div>
                <div class="stat-sub">${micChain.length ? `Фильтров голоса: ${micChain.length}` : 'Базовая обработка'}</div>
              </div>
            </div>

            ${monitorTipText ? `
              <div class="callout callout-info" style="margin-top: 16px;">
                <span class="callout-icon">${ICONS.monitor}</span>
                <div>
                  <div class="callout-title">Совет по экрану (${Number(state.hardware.monitors_count) === 1 ? '1 монитор' : `${state.hardware.monitors_count} монитора`})</div>
                  <div>${escapeHtml(monitorTipText)}</div>
                </div>
              </div>
            ` : ''}

            ${warnings.length > 0 ? `
              <div class="callout callout-warn" style="margin-top: 12px;">
                <span class="callout-icon">${ICONS.alert}</span>
                <div>
                  <div class="callout-title">На что обратить внимание</div>
                  <ul class="callout-list">
                    ${warnings.map((w) => `<li>${escapeHtml(typeof w === 'string' ? w : (w.message || w.text || ''))}</li>`).join('')}
                  </ul>
                </div>
              </div>
            ` : ''}
          </div>

          ${micChain.length > 0 ? `
            <div class="card">
              <div class="card-header">
                <div class="card-title-wrap">
                  <span class="card-icon">${ICONS.mic}</span>
                  <div>
                    <h2 class="card-title">Фильтры микрофона, которые добавим сразу</h2>
                    <p class="card-subtitle">Настраиваются автоматически под выбранный тип микрофона, чтобы зрители слышали чистый голос без гула и перегруза.</p>
                  </div>
                </div>
              </div>
              <div class="pill-row">
                ${micChain.map((item) => {
                  const title = typeof item === 'string' ? item : (item.name || item.title || item.filter || 'Фильтр');
                  const desc = typeof item === 'string' ? '' : extractFilterSubtitle(item);
                  const text = desc ? `${title}: ${desc}` : title;
                  return `<span class="source-tag">${escapeHtml(text)}</span>`;
                }).join('')}
              </div>
            </div>
          ` : ''}

          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <span class="card-icon">${ICONS.layers}</span>
                <div>
                  <h2 class="card-title">Что планируешь стримить?</h2>
                  <p class="card-subtitle">Выбери один или несколько форматов. Под каждый соберём отдельную готовую сцену в OBS.</p>
                </div>
              </div>
              <span class="badge badge-neutral">Выбрано: ${selectedFormats.length}</span>
            </div>

            <div class="formats-grid">
              ${formats.map((f) => {
                const isSelected = selectedFormats.includes(f.id);
                const st = statusMeta(f.status, f.status_label);
                return `
                  <button
                    type="button"
                    class="format-card ${isSelected ? 'is-selected' : ''}"
                    data-format-id="${escapeHtml(f.id)}"
                    aria-pressed="${isSelected ? 'true' : 'false'}"
                  >
                    <div class="format-card-top">
                      <span class="format-title-row">
                        <span class="checkbox-box" aria-hidden="true">${ICONS.check}</span>
                        <span class="format-title">${escapeHtml(f.title || f.label || f.id)}</span>
                      </span>
                      <span class="badge ${st.cls}">${escapeHtml(st.label)}</span>
                    </div>
                    ${f.description ? `<p class="format-desc">${escapeHtml(f.description)}</p>` : ''}
                    ${f.reason ? `<p class="format-reason">${escapeHtml(f.reason)}</p>` : ''}
                    ${f.suggested_settings ? `<span class="format-suggested">${escapeHtml(f.suggested_settings)}</span>` : ''}
                  </button>
                `;
              }).join('')}
            </div>

            ${selectedFormats.length === 0 ? `
              <div class="callout callout-warn" style="margin-top: 14px;">
                <span class="callout-icon">${ICONS.alert}</span>
                <div>Выбери хотя бы один формат, чтобы перейти дальше.</div>
              </div>
            ` : ''}

            ${hasHeavySelected ? `
              <div class="callout callout-warn" style="margin-top: 14px;">
                <span class="callout-icon">${ICONS.info}</span>
                <div>
                  <div class="callout-title">Облегчённый режим для тяжёлого формата</div>
                  <div>Сцену всё равно создадим в твоём профиле, а в настройки заложим безопасный запас 720p 30 FPS, чтобы эфир шёл ровно без пропусков кадров.</div>
                </div>
              </div>
            ` : ''}
          </div>
        </div>

        <div class="step-nav">
          <button type="button" class="btn btn-secondary" id="step2-back-btn">
            ${ICONS.arrowLeft}
            <span>Назад к компьютеру</span>
          </button>
          <button
            type="button"
            class="btn btn-primary btn-lg"
            id="step2-next-btn"
            ${selectedFormats.length === 0 ? 'disabled' : ''}
          >
            <span>Дальше: платформа и донаты</span>
            ${ICONS.arrowRight}
          </button>
        </div>
      </section>
    `;
  }

  function bindStep2Events() {
    rootEl.querySelectorAll('[data-format-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.formatId;
        const current = new Set(state.stream_plan.formats || []);
        if (current.has(id)) current.delete(id);
        else current.add(id);
        state.stream_plan.formats = Array.from(current);
        state.preview = null;
        saveState();
        render();
      });
    });

    const backBtn = document.getElementById('step2-back-btn');
    if (backBtn) backBtn.addEventListener('click', () => goToStep(1));

    const nextBtn = document.getElementById('step2-next-btn');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if ((state.stream_plan.formats || []).length === 0) return;
        goToStep(3);
      });
    }
  }

  /* ==========================================================================
     Step 3: Platform, Donations (Echo), Chat, Camera, Audio & Screens
     ========================================================================== */

  function renderStep3() {
    const plan = state.stream_plan;
    const hw = state.hardware;
    const hasCamera = hw.camera_type !== 'none';
    const selectedPlatform = catalog.platforms.find((p) => p.id === plan.platform) || catalog.platforms[0];
    const echoUrl = catalog.echo_ref_url || DEFAULT_CATALOG.echo_ref_url;

    return `
      <section class="step-view" data-step="3">
        <div class="step-header">
          <div class="step-eyebrow">Шаг 3 из 5</div>
          <h1 class="step-title">Платформа, донаты, чат и сцены</h1>
          <p class="step-lead">Настрой детали своего канала. Все виджеты можно вставить сразу или оставить пустыми и добавить в OBS за 10 секунд позже.</p>
        </div>

        <div class="stack">
          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <span class="card-icon">${ICONS.tv}</span>
                <div>
                  <h2 class="card-title">Канал и площадка</h2>
                  <p class="card-subtitle">Зашьём сервер нужной платформы прямо в профиль OBS.</p>
                </div>
              </div>
            </div>

            <div class="stack">
              <div class="field">
                <label class="field-label" for="channel-name-input">Название канала или ник</label>
                <input
                  id="channel-name-input"
                  type="text"
                  class="text-input"
                  maxlength="48"
                  placeholder="Например: SHUMNIIV или MyChannel"
                  value="${escapeHtml(plan.channel_name || '')}"
                >
                <p class="field-hint">Попадёт в имя профиля OBS, коллекции сцен и на стартовые заставки.</p>
              </div>

              <div class="field">
                <div class="field-label">Куда будешь стримить</div>
                <div class="pill-row">
                  ${catalog.platforms.map((pl) => `
                    <button
                      type="button"
                      class="pill-btn ${plan.platform === pl.id ? 'is-selected' : ''}"
                      data-plan-field="platform"
                      data-plan-value="${escapeHtml(pl.id)}"
                    >
                      ${escapeHtml(pl.label)}
                    </button>
                  `).join('')}
                </div>
              </div>

              <label class="toggle-row ${plan.has_platform_account ? 'is-on' : ''}">
                <span class="toggle-copy">
                  <span class="toggle-title">Уже есть аккаунт на ${escapeHtml(selectedPlatform.label)}?</span>
                  <span class="toggle-desc">Если аккаунта ещё нет, покажем быструю ссылку и путь к ключу трансляции.</span>
                </span>
                <span class="switch">
                  <input type="checkbox" id="toggle-platform-account" ${plan.has_platform_account ? 'checked' : ''}>
                  <span class="switch-track"></span>
                </span>
              </label>

              ${!plan.has_platform_account ? `
                <div class="helper-box">
                  <div>
                    <strong>Как подключить ${escapeHtml(selectedPlatform.label)} за пару минут:</strong><br>
                    После регистрации найди <strong>ключ трансляции</strong> (Stream Key, это секретный код, по которому OBS отправляет видео на твой канал): ${escapeHtml(selectedPlatform.stream_key_hint)}
                    ${selectedPlatform.beginner_note ? `<br><span style="color: var(--text-muted);">${escapeHtml(selectedPlatform.beginner_note)}</span>` : ''}
                  </div>
                  ${selectedPlatform.register_url ? `
                    <div class="echo-actions">
                      <a
                        href="${escapeHtml(selectedPlatform.register_url)}"
                        target="_blank"
                        rel="noopener"
                        class="btn btn-secondary btn-sm"
                      >
                        <span>Открыть регистрацию на ${escapeHtml(selectedPlatform.label)}</span>
                        ${ICONS.external}
                      </a>
                    </div>
                  ` : ''}
                </div>
              ` : ''}
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <span class="card-icon">${ICONS.wallet}</span>
                <div>
                  <h2 class="card-title">Донаты на стриме</h2>
                  <p class="card-subtitle">Добавим слой браузерного виджета, чтобы уведомления о донатах появлялись поверх картинки.</p>
                </div>
              </div>
            </div>

            <div class="stack">
              <label class="toggle-row ${plan.want_donations ? 'is-on' : ''}">
                <span class="toggle-copy">
                  <span class="toggle-title">Будут ли донаты на стриме?</span>
                  <span class="toggle-desc">Слой алертов автоматически разместится по центру вверху на всех рабочих сценах.</span>
                </span>
                <span class="switch">
                  <input type="checkbox" id="toggle-want-donations" ${plan.want_donations ? 'checked' : ''}>
                  <span class="switch-track"></span>
                </span>
              </label>

              ${plan.want_donations ? `
                <div class="sub-panel">
                  <label class="toggle-row ${plan.has_donation_account ? 'is-on' : ''}">
                    <span class="toggle-copy">
                      <span class="toggle-title">Уже зарегистрирован в сервисе донатов?</span>
                      <span class="toggle-desc">Если нет, подготовим напоминание и пошаговый пункт в инструкции.</span>
                    </span>
                    <span class="switch">
                      <input type="checkbox" id="toggle-has-donation-account" ${plan.has_donation_account ? 'checked' : ''}>
                      <span class="switch-track"></span>
                    </span>
                  </label>

                  <div class="echo-card">
                    <div class="echo-head">
                      <h3 class="echo-title">Рекомендуем Echo (echoplay.ru)</h3>
                      <span class="badge badge-accent">Удобно для РФ и СНГ</span>
                    </div>
                    <p class="echo-copy">
                      Подходит для стримеров из России и СНГ: стабильный вывод средств, аккуратные алерты на экран и понятный кабинет, где ссылка на виджет копируется за пару кликов.
                    </p>
                    <div class="echo-actions">
                      <a
                        href="${escapeHtml(echoUrl)}"
                        target="_blank"
                        rel="noopener"
                        class="btn btn-primary btn-sm"
                        id="echo-ref-link-step3"
                      >
                        <span>Зарегистрироваться в Echo</span>
                        ${ICONS.external}
                      </a>
                    </div>
                  </div>

                  <div class="field">
                    <div class="field-label">Сервис донатов</div>
                    <div class="pill-row">
                      <button
                        type="button"
                        class="pill-btn ${plan.donation_service !== 'donationalerts' ? 'is-selected' : ''}"
                        data-plan-field="donation_service"
                        data-plan-value="echo"
                      >
                        Echo (echoplay.ru)
                      </button>
                      <button
                        type="button"
                        class="pill-btn ${plan.donation_service === 'donationalerts' ? 'is-selected' : ''}"
                        data-plan-field="donation_service"
                        data-plan-value="donationalerts"
                      >
                        DonationAlerts
                      </button>
                    </div>
                  </div>

                  <div class="field">
                    <label class="field-label" for="donation-widget-url">Ссылка на виджет алертов (если уже есть)</label>
                    <input
                      id="donation-widget-url"
                      type="url"
                      class="text-input"
                      placeholder="https://echoplay.ru/widget/..."
                      value="${escapeHtml(plan.donation_widget_url || '')}"
                    >
                    <p class="field-hint">Можно оставить пустым. Слой уже будет в сценах, а ссылку вставишь в OBS за 10 секунд по инструкции.</p>
                  </div>
                </div>
              ` : ''}
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <span class="card-icon">${ICONS.chat}</span>
                <div>
                  <h2 class="card-title">Чат зрителей на экране</h2>
                  <p class="card-subtitle">Зрители видят сообщения прямо на трансляции и в записи эфира.</p>
                </div>
              </div>
            </div>

            <div class="stack">
              <label class="toggle-row ${plan.want_chat_overlay ? 'is-on' : ''}">
                <span class="toggle-copy">
                  <span class="toggle-title">Показывать чат зрителей на экране?</span>
                  <span class="toggle-desc">Добавим аккуратный слой чата с нужными отступами.</span>
                </span>
                <span class="switch">
                  <input type="checkbox" id="toggle-want-chat" ${plan.want_chat_overlay ? 'checked' : ''}>
                  <span class="switch-track"></span>
                </span>
              </label>

              ${plan.want_chat_overlay ? `
                <div class="sub-panel">
                  <div class="field">
                    <div class="field-label">Где расположить чат</div>
                    <div class="pill-row">
                      ${catalog.options.chat_position.map((pos) => `
                        <button
                          type="button"
                          class="pill-btn ${plan.chat_position === pos.id ? 'is-selected' : ''}"
                          data-plan-field="chat_position"
                          data-plan-value="${escapeHtml(pos.id)}"
                        >
                          ${escapeHtml(pos.label)}
                        </button>
                      `).join('')}
                    </div>
                  </div>

                  <div class="field">
                    <label class="field-label" for="chat-widget-url">Ссылка на виджет чата (необязательно)</label>
                    <input
                      id="chat-widget-url"
                      type="url"
                      class="text-input"
                      placeholder="https://..."
                      value="${escapeHtml(plan.chat_widget_url || '')}"
                    >
                    <p class="field-hint">Можно оставить пустым и вставить позже из кабинета Echo или платформы.</p>
                  </div>

                  ${Number(hw.monitors_count) === 1 ? `
                    <div class="callout callout-info">
                      <span class="callout-icon">${ICONS.monitor}</span>
                      <div>
                        <div class="callout-title">Подсказка для 1 монитора</div>
                        <div>Чат на экране видят зрители, а чтобы читать его самому во время игры, в инструкции покажем удобный вариант через телефон или компактное окно поверх экрана.</div>
                      </div>
                    </div>
                  ` : ''}
                </div>
              ` : ''}
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <span class="card-icon">${ICONS.sliders}</span>
                <div>
                  <h2 class="card-title">Камера, звук и заставки</h2>
                  <p class="card-subtitle">Тонкие штрихи, которые делают трансляцию аккуратной с первого включения.</p>
                </div>
              </div>
            </div>

            <div class="stack">
              ${hasCamera ? `
                <div class="field">
                  <div class="field-label">Форма рамки камеры</div>
                  <div class="choice-grid choice-grid-4">
                    ${catalog.options.camera_shape.map((sh) => `
                      <button
                        type="button"
                        class="choice-card ${plan.camera_shape === sh.id ? 'is-selected' : ''}"
                        data-plan-field="camera_shape"
                        data-plan-value="${escapeHtml(sh.id)}"
                      >
                        <span class="choice-card-title">${escapeHtml(sh.label)}</span>
                        <span class="choice-card-sub">${escapeHtml(sh.sub || '')}</span>
                      </button>
                    `).join('')}
                  </div>
                </div>

                <div class="field">
                  <div class="field-label">В какой угол ставить камеру в играх и фильмах</div>
                  <div class="pill-row">
                    ${catalog.options.camera_corner.map((cor) => `
                      <button
                        type="button"
                        class="pill-btn ${plan.camera_corner === cor.id ? 'is-selected' : ''}"
                        data-plan-field="camera_corner"
                        data-plan-value="${escapeHtml(cor.id)}"
                      >
                        ${escapeHtml(cor.label)}
                      </button>
                    `).join('')}
                  </div>
                </div>
              ` : `
                <div class="locked-info">
                  ${ICONS.info}
                  <span>На первом шаге выбрано «Нет камеры», поэтому сцены соберём без рамки вебки.</span>
                </div>
              `}

              <label class="toggle-row ${plan.separate_music_audio ? 'is-on' : ''}">
                <span class="toggle-copy">
                  <span class="toggle-title">Отдельная дорожка под музыку и браузер</span>
                  <span class="toggle-desc">Разделяет голос и звук браузера. Проще крутить громкость, нет лишнего эха и проблем с записями эфиров.</span>
                </span>
                <span class="switch">
                  <input type="checkbox" id="toggle-separate-music" ${plan.separate_music_audio ? 'checked' : ''}>
                  <span class="switch-track"></span>
                </span>
              </label>

              <div class="field">
                <div class="field-label">Стартовые и сервисные заставки</div>
                <div class="screens-grid">
                  ${renderScreenCheck('include_starting_screen', 'Скоро начнём', 'Экран ожидания до старта эфира', plan.include_starting_screen)}
                  ${renderScreenCheck('include_brb_screen', 'Пауза / Отошёл', 'Если нужно отойти на 5 минут', plan.include_brb_screen)}
                  ${renderScreenCheck('include_ending_screen', 'Конец стрима', 'Финальный экран прощания', plan.include_ending_screen)}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="step-nav">
          <button type="button" class="btn btn-secondary" id="step3-back-btn">
            ${ICONS.arrowLeft}
            <span>Назад к форматам</span>
          </button>
          <button type="button" class="btn btn-primary btn-lg" id="preview-plan-btn" ${uiBusy ? 'disabled' : ''}>
            ${uiBusy ? `<span class="spinner" aria-hidden="true"></span><span>Собираем план профиля...</span>` : `<span>Собрать план моего профиля</span>${ICONS.arrowRight}`}
          </button>
        </div>
      </section>
    `;
  }

  function renderScreenCheck(field, title, sub, checked) {
    return `
      <button
        type="button"
        class="screen-check ${checked ? 'is-selected' : ''}"
        data-screen-toggle="${escapeHtml(field)}"
        aria-pressed="${checked ? 'true' : 'false'}"
      >
        <span class="checkbox-box" aria-hidden="true">${ICONS.check}</span>
        <span>
          <span class="choice-card-title" style="display:block;">${escapeHtml(title)}</span>
          <span class="choice-card-sub" style="display:block; margin-top:2px;">${escapeHtml(sub)}</span>
        </span>
      </button>
    `;
  }

  function bindStep3Events() {
    const channelInput = document.getElementById('channel-name-input');
    if (channelInput) {
      channelInput.addEventListener('input', (e) => {
        state.stream_plan.channel_name = e.target.value;
        state.preview = null;
        saveState();
      });
    }

    rootEl.querySelectorAll('[data-plan-field]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.stream_plan[btn.dataset.planField] = btn.dataset.planValue;
        state.preview = null;
        saveState();
        render();
      });
    });

    const bindToggle = (id, key, onChange) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('change', (e) => {
        state.stream_plan[key] = Boolean(e.target.checked);
        if (onChange) onChange(Boolean(e.target.checked));
        state.preview = null;
        saveState();
        render();
      });
    };

    bindToggle('toggle-platform-account', 'has_platform_account');
    bindToggle('toggle-want-donations', 'want_donations', (on) => {
      if (on && (!state.stream_plan.donation_service || state.stream_plan.donation_service === 'none')) {
        state.stream_plan.donation_service = 'echo';
      }
    });
    bindToggle('toggle-has-donation-account', 'has_donation_account');
    bindToggle('toggle-want-chat', 'want_chat_overlay');
    bindToggle('toggle-separate-music', 'separate_music_audio');

    const donUrl = document.getElementById('donation-widget-url');
    if (donUrl) {
      donUrl.addEventListener('input', (e) => {
        state.stream_plan.donation_widget_url = e.target.value;
        state.preview = null;
        saveState();
      });
    }

    const chatUrl = document.getElementById('chat-widget-url');
    if (chatUrl) {
      chatUrl.addEventListener('input', (e) => {
        state.stream_plan.chat_widget_url = e.target.value;
        state.preview = null;
        saveState();
      });
    }

    rootEl.querySelectorAll('[data-screen-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.screenToggle;
        state.stream_plan[key] = !state.stream_plan[key];
        state.preview = null;
        saveState();
        render();
      });
    });

    const backBtn = document.getElementById('step3-back-btn');
    if (backBtn) backBtn.addEventListener('click', () => goToStep(2));

    const previewBtn = document.getElementById('preview-plan-btn');
    if (previewBtn) previewBtn.addEventListener('click', handlePreviewPlan);
  }

  async function handlePreviewPlan() {
    if (uiBusy) return;
    uiBusy = true;
    clearError();
    render();

    try {
      const hardware = sanitizeHardware(state.hardware);
      const stream_plan = sanitizeStreamPlan(state.stream_plan);
      const result = await callPreviewPlan(hardware, stream_plan);

      state.preview = result;
      if (result.echo_ref_url) catalog.echo_ref_url = result.echo_ref_url;
      if (result.price_rub) catalog.price_rub = Number(result.price_rub) || 1490;

      state.step = 4;
      state.maxReachedStep = Math.max(state.maxReachedStep, 4);
      saveState();
    } catch (err) {
      showError(`Не удалось собрать план профиля: ${err.message}`);
    } finally {
      uiBusy = false;
      render();
      if (state.step === 4) window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  /* ==========================================================================
     Step 4: Preview Plan & Checkout (1 490 ₽)
     ========================================================================== */

  function normalizeHotkeys(raw) {
    if (Array.isArray(raw)) {
      return raw.map((h) => {
        if (typeof h === 'string') return { label: h, keys: '' };
        return {
          label: h.scene || h.action || h.label || h.name || '',
          keys: h.hotkey || h.keys || h.combo || h.shortcut || '',
        };
      }).filter((h) => h.label || h.keys);
    }
    if (raw && typeof raw === 'object') {
      return Object.entries(raw).map(([label, keys]) => ({ label, keys: String(keys) }));
    }
    return [];
  }

  function normalizeFiles(raw) {
    if (!Array.isArray(raw)) return [];
    return raw.map((f) => {
      if (typeof f === 'string') return { path: f, desc: inferFileDescription(f) };
      const path = f.path || f.name || f.file || '';
      return {
        path,
        desc: f.description || f.label || f.purpose || inferFileDescription(path),
      };
    }).filter((f) => f.path);
  }

  function renderStep4() {
    const p = state.preview;
    if (!p) return renderStep3();

    const enc = p.encoder || p.encoder_recommendation || (state.analysis && state.analysis.encoder_recommendation) || {};
    const scenes = Array.isArray(p.scenes) ? p.scenes : [];
    const audioFilters = Array.isArray(p.audio_filters)
      ? p.audio_filters
      : (Array.isArray(p.mic_chain_summary) ? p.mic_chain_summary : []);
    const hotkeys = normalizeHotkeys(p.hotkeys);
    const files = normalizeFiles(p.files || p.archive_files);
    const price = Number(p.price_rub || catalog.price_rub || 1490);
    const paymentMode = p.payment_mode || catalog.payment_mode || 'demo';

    return `
      <section class="step-view" data-step="4">
        <div class="step-header">
          <div class="step-eyebrow">Шаг 4 из 5</div>
          <h1 class="step-title">Твой готовый профиль OBS и оплата ${formatRub(price)}</h1>
          <p class="step-lead">Проверь состав профиля, сцен и файлов в архиве для канала <strong>${escapeHtml(sanitizeStreamPlan(state.stream_plan).channel_name)}</strong>. После оплаты архив и инструкция откроются сразу.</p>
        </div>

        <div class="checkout-layout">
          <div class="stack">
            <div class="card">
              <div class="card-header">
                <div class="card-title-wrap">
                  <span class="card-icon">${ICONS.cpu}</span>
                  <div>
                    <h2 class="card-title">Технические параметры профиля</h2>
                    <p class="card-subtitle">Эти значения будут прописаны в basic.ini и streamEncoder.json автоматически.</p>
                  </div>
                </div>
              </div>
              <div class="stats-strip" style="margin-top: 0;">
                <div class="stat-box">
                  <div class="stat-label">Кодировщик</div>
                  <div class="stat-val">${escapeHtml(enc.human_name || enc.obs_encoder_id || 'Авто')}</div>
                </div>
                <div class="stat-box">
                  <div class="stat-label">Видео</div>
                  <div class="stat-val">${escapeHtml(enc.resolution || '1920x1080')} · ${escapeHtml(enc.fps || 60)} FPS</div>
                </div>
                <div class="stat-box">
                  <div class="stat-label">Битрейт</div>
                  <div class="stat-val">${escapeHtml(enc.bitrate_kbps || 4500)} кбит/с</div>
                  <div class="stat-sub">${escapeHtml(enc.rate_control || 'CBR')}</div>
                </div>
                <div class="stat-box">
                  <div class="stat-label">Аудио</div>
                  <div class="stat-val">${escapeHtml(enc.audio_bitrate_kbps || 160)} кбит/с</div>
                </div>
              </div>
            </div>

            <div class="card">
              <div class="card-header">
                <div class="card-title-wrap">
                  <span class="card-icon">${ICONS.layers}</span>
                  <div>
                    <h2 class="card-title">Сцены в твоём профиле (${scenes.length})</h2>
                    <p class="card-subtitle">Каждая сцена уже собрана по слоям: захват, звук, виджеты и камера.</p>
                  </div>
                </div>
              </div>

              <div class="scenes-list">
                ${scenes.map((sc) => {
                  const scSources = Array.isArray(sc.sources) ? sc.sources : [];
                  return `
                    <div class="scene-item">
                      <div class="scene-item-head">
                        <span class="scene-name">${escapeHtml(sc.name || sc.title || 'Сцена')}</span>
                        ${sc.hotkey ? `<span class="keycap">${escapeHtml(sc.hotkey)}</span>` : ''}
                      </div>
                      <div class="sources-tags">
                        ${scSources.map((src) => {
                          const label = typeof src === 'string'
                            ? src
                            : (src.name || src.title || src.label || src.type || 'Источник');
                          const tip = typeof src === 'object' && src ? (src.note || src.detail || '') : '';
                          return `<span class="source-tag"${tip ? ` title="${escapeHtml(tip)}"` : ''}>${escapeHtml(label)}</span>`;
                        }).join('')}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>

            <div class="spec-grid-2">
              <div class="card">
                <div class="card-header">
                  <div class="card-title-wrap">
                    <span class="card-icon">${ICONS.mic}</span>
                    <div>
                      <h2 class="card-title">Фильтры микрофона</h2>
                    </div>
                  </div>
                </div>
                <ul class="clean-list">
                  ${audioFilters.length > 0 ? audioFilters.map((f) => {
                    const title = typeof f === 'string' ? f : (f.name || f.title || f.filter || 'Фильтр');
                    const sub = typeof f === 'string' ? '' : extractFilterSubtitle(f);
                    return `
                      <li>
                        <div class="list-item-main">
                          <span class="list-item-title">${escapeHtml(title)}</span>
                          ${sub ? `<span class="list-item-sub">${escapeHtml(sub)}</span>` : ''}
                        </div>
                      </li>
                    `;
                  }).join('') : `<li><span class="list-item-sub">Стандартная настройка громкости микрофона</span></li>`}
                </ul>
              </div>

              <div class="card">
                <div class="card-header">
                  <div class="card-title-wrap">
                    <span class="card-icon">${ICONS.keyboard}</span>
                    <div>
                      <h2 class="card-title">Горячие клавиши</h2>
                    </div>
                  </div>
                </div>
                <ul class="clean-list">
                  ${hotkeys.length > 0 ? hotkeys.map((hk) => `
                    <li>
                      <span class="list-item-title">${escapeHtml(hk.label)}</span>
                      ${hk.keys ? `<span class="keycap">${escapeHtml(hk.keys)}</span>` : ''}
                    </li>
                  `).join('') : `<li><span class="list-item-sub">Быстрое переключение сцен настроено в коллекции</span></li>`}
                </ul>
              </div>
            </div>

            <div class="card">
              <div class="card-header">
                <div class="card-title-wrap">
                  <span class="card-icon">${ICONS.package}</span>
                  <div>
                    <h2 class="card-title">Что внутри ZIP-архива</h2>
                    <p class="card-subtitle">Профиль OBS, коллекция сцен, маски/заставки и твоя персональная пошаговая инструкция.</p>
                  </div>
                </div>
              </div>
              <div class="files-list">
                ${(files.length > 0 ? files : [
                  { path: 'profile/basic.ini', desc: 'Настройки видео, звука и кодировщика' },
                  { path: 'profile/service.json', desc: 'Подключение к выбранной платформе' },
                  { path: 'scenes/Scenes.json', desc: 'Все сцены, фильтры и горячие клавиши' },
                  { path: 'ИНСТРУКЦИЯ.html', desc: 'Персональная пошаговая инструкция' },
                ]).map((f) => `
                  <div class="file-chip" title="${escapeHtml(f.path)}">
                    ${ICONS.file}
                    <div style="min-width:0;">
                      <div class="file-chip-path">${escapeHtml(f.path)}</div>
                      ${f.desc ? `<div class="list-item-sub">${escapeHtml(f.desc)}</div>` : ''}
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>

          <aside class="checkout-sticky">
            <div class="card card-elevated">
              <span class="badge badge-accent">Готово к сборке</span>
              <div class="price-row">
                <span class="price-amount">${formatRub(price)}</span>
                <span class="price-term">разово, без подписок</span>
              </div>

              <ul class="benefit-list">
                <li>
                  <span class="benefit-icon">${ICONS.check}</span>
                  <span>Готовый профиль и сцены OBS под твою систему</span>
                </li>
                <li>
                  <span class="benefit-icon">${ICONS.check}</span>
                  <span>Настроенная цепочка фильтров для твоего микрофона</span>
                </li>
                <li>
                  <span class="benefit-icon">${ICONS.check}</span>
                  <span>Маски камеры и стартовые заставки в комплекте</span>
                </li>
                <li>
                  <span class="benefit-icon">${ICONS.check}</span>
                  <span>Персональная инструкция с чек-листом перед эфиром</span>
                </li>
              </ul>

              <div class="field">
                <label class="field-label" for="customer-email-input">Почта для чека (необязательно)</label>
                <input
                  id="customer-email-input"
                  type="email"
                  class="text-input"
                  placeholder="name@example.com"
                  value="${escapeHtml(state.customer_email || '')}"
                >
              </div>

              ${paymentMode === 'demo' ? `
                <div class="demo-badge-box">
                  <div class="demo-badge-title">Демо-режим оплаты</div>
                  <p class="demo-badge-text">Оплата проходит тестово без списания денег. Подключение Platega (СБП и карты) запланировано на следующий этап.</p>
                </div>
              ` : ''}

              <button
                type="button"
                class="btn btn-primary btn-lg btn-block"
                id="checkout-pay-btn"
                ${uiBusy ? 'disabled' : ''}
              >
                ${uiBusy
                  ? `<span class="spinner" aria-hidden="true"></span><span>Оформляем и собираем архив...</span>`
                  : `<span>Оплатить ${formatRub(price)} и получить профиль</span>`}
              </button>

              <button
                type="button"
                class="btn btn-ghost btn-sm btn-block"
                id="step4-back-btn"
                style="margin-top: 10px;"
                ${uiBusy ? 'disabled' : ''}
              >
                ${ICONS.arrowLeft}
                <span>Изменить настройки</span>
              </button>
            </div>
          </aside>
        </div>
      </section>
    `;
  }

  function bindStep4Events() {
    const emailInput = document.getElementById('customer-email-input');
    if (emailInput) {
      emailInput.addEventListener('input', (e) => {
        state.customer_email = e.target.value;
        saveState();
      });
    }

    const backBtn = document.getElementById('step4-back-btn');
    if (backBtn) backBtn.addEventListener('click', () => goToStep(3));

    const payBtn = document.getElementById('checkout-pay-btn');
    if (payBtn) payBtn.addEventListener('click', handleCheckout);
  }

  async function handleCheckout() {
    if (uiBusy) return;
    uiBusy = true;
    clearError();
    render();

    try {
      const hardware = sanitizeHardware(state.hardware);
      const stream_plan = sanitizeStreamPlan(state.stream_plan);
      const customer_email = String(state.customer_email || '').trim();

      const res = await callCreateAndPayOrder(hardware, stream_plan, customer_email);
      if (res.redirectUrl) {
        window.location.href = res.redirectUrl;
        return;
      }

      state.order = res.order;
      state.step = 5;
      state.maxReachedStep = 5;
      saveState();
    } catch (err) {
      showError(`Не удалось завершить оплату: ${err.message}`);
    } finally {
      uiBusy = false;
      render();
      if (state.step === 5) window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  /* ==========================================================================
     Step 5: Download Archive & Quick Start
     ========================================================================== */

  function isLocalOrder(order) {
    return runtimeMode === 'local' || (order && order.mode === 'local') || !(order && order.download_url);
  }

  function renderStep5() {
    const order = state.order;
    if (!order) return renderStep4();

    const plan = state.stream_plan;
    const showEchoReminder = Boolean(plan.want_donations && !plan.has_donation_account);
    const echoUrl = (state.preview && state.preview.echo_ref_url) || catalog.echo_ref_url || DEFAULT_CATALOG.echo_ref_url;
    const useLocal = isLocalOrder(order);
    const guideHref = useLocal ? (ensureLocalGuideUrl() || '#') : resolveRelativeUrl(order.guide_url);

    return `
      <section class="step-view" data-step="5">
        <div class="step-header">
          <div class="step-eyebrow">Шаг 5 из 5</div>
          <h1 class="step-title">Профиль готов! Забирай и запускай стрим</h1>
          <p class="step-lead">Архив собран под твой компьютер и выбранные форматы. Скачай файлы и открой инструкцию в соседней вкладке.</p>
        </div>

        <div class="stack">
          <div class="card card-success">
            <div class="success-header">
              <span class="success-icon">${ICONS.checkCircle}</span>
              <div>
                <h2 class="card-title" style="font-size: 20px;">Заказ оплачен, архив готов к скачиванию</h2>
                <div class="order-meta">
                  <span class="mono-pill">Заказ #${escapeHtml(order.order_id)}</span>
                  <span class="mono-pill">${escapeHtml(order.filename)}</span>
                </div>
              </div>
            </div>

            <div class="download-actions">
              ${useLocal ? `
                <button
                  type="button"
                  class="btn btn-primary btn-lg"
                  id="download-zip-btn"
                  ${zipDownloading ? 'disabled' : ''}
                >
                  ${zipDownloading
                    ? `<span class="spinner" aria-hidden="true"></span><span>Собираем ZIP-архив...</span>`
                    : `${ICONS.download}<span>Скачать архив для OBS (.zip)</span>`}
                </button>
              ` : `
                <a
                  href="${escapeHtml(resolveRelativeUrl(order.download_url))}"
                  download="${escapeHtml(order.filename)}"
                  class="btn btn-primary btn-lg"
                  id="download-zip-btn"
                >
                  ${ICONS.download}
                  <span>Скачать архив для OBS (.zip)</span>
                </a>
              `}

              <a
                href="${escapeHtml(guideHref)}"
                target="_blank"
                rel="noopener"
                class="btn btn-secondary btn-lg"
                id="open-guide-btn"
              >
                <span>Открыть инструкцию в новой вкладке</span>
                ${ICONS.external}
              </a>
            </div>
          </div>

          ${showEchoReminder ? `
            <div class="echo-card">
              <div class="echo-head">
                <h2 class="echo-title">Остался шаг для донатов: зарегистрируйся в Echo</h2>
                <span class="badge badge-accent">Напоминание</span>
              </div>
              <p class="echo-copy">
                Ты включил донаты, но аккаунта ещё нет. Зарегистрируйся в Echo, скопируй ссылку на виджет алертов и вставь её в готовый слой донатов в OBS (подробный шаг уже есть в твоей инструкции).
              </p>
              <div class="echo-actions">
                <a
                  href="${escapeHtml(echoUrl)}"
                  target="_blank"
                  rel="noopener"
                  class="btn btn-primary btn-sm"
                  id="echo-ref-link-step5"
                >
                  <span>Зарегистрироваться в Echo</span>
                  ${ICONS.external}
                </a>
              </div>
            </div>
          ` : ''}

          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <span class="card-icon">${ICONS.zap}</span>
                <div>
                  <h2 class="card-title">Быстрый старт за 4 шага</h2>
                  <p class="card-subtitle">Полная версия с разбором под твою систему лежит внутри архива (ИНСТРУКЦИЯ.html).</p>
                </div>
              </div>
            </div>

            <div class="quickstart-grid">
              <div class="qs-item">
                <span class="qs-num">1</span>
                <div>
                  <h3 class="qs-title">Распакуй архив в постоянную папку</h3>
                  <p class="qs-text">Перенеси файлы из ZIP, например, в «Документы/OBS_Setup». Папку не удаляй: OBS берёт оттуда маски камеры и заставки.</p>
                </div>
              </div>

              <div class="qs-item">
                <span class="qs-num">2</span>
                <div>
                  <h3 class="qs-title">Импортируй профиль и сцены</h3>
                  <p class="qs-text">В OBS Studio открой «Профиль -> Импорт» (папка profile) и «Коллекция сцен -> Импорт» (файл JSON из scenes).</p>
                </div>
              </div>

              <div class="qs-item">
                <span class="qs-num">3</span>
                <div>
                  <h3 class="qs-title">Выбери устройства и ключ канала</h3>
                  <p class="qs-text">Укажи свой микрофон и камеру в свойствах источников, затем вставь ключ трансляции в «Настройки -> Трансляция».</p>
                </div>
              </div>

              <div class="qs-item">
                <span class="qs-num">4</span>
                <div>
                  <h3 class="qs-title">Сделай 3-минутный тест</h3>
                  <p class="qs-text">Запиши короткий ролик на 20 секунд, послушай голос и проверь переключение сцен по горячим клавишам.</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="step-nav">
          <button type="button" class="btn btn-secondary" id="step5-edit-btn">
            ${ICONS.arrowLeft}
            <span>Изменить настройки</span>
          </button>
          <button type="button" class="btn btn-ghost" id="step5-reset-btn">
            <span>Собрать ещё один профиль</span>
          </button>
        </div>
      </section>
    `;
  }

  function bindStep5Events() {
    const order = state.order;
    if (order && isLocalOrder(order)) {
      const downloadBtn = document.getElementById('download-zip-btn');
      if (downloadBtn) {
        downloadBtn.addEventListener('click', handleLocalZipDownload);
      }

      const guideBtn = document.getElementById('open-guide-btn');
      if (guideBtn && (!guideBtn.getAttribute('href') || guideBtn.getAttribute('href') === '#')) {
        guideBtn.addEventListener('click', (e) => {
          e.preventDefault();
          const url = ensureLocalGuideUrl();
          if (url) {
            window.open(url, '_blank', 'noopener');
          } else {
            showError('Не удалось открыть инструкцию: локальный движок не вернул HTML.');
          }
        });
      }
    }

    const editBtn = document.getElementById('step5-edit-btn');
    if (editBtn) editBtn.addEventListener('click', () => goToStep(3));

    const resetBtn = document.getElementById('step5-reset-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        revokeGuideBlobUrl();
        state = createDefaultState();
        saveState();
        clearError();
        render();
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }
  }

  async function handleLocalZipDownload() {
    if (zipDownloading) return;
    const engine = getLocalEngine();
    if (!engine || typeof engine.buildZipBlob !== 'function') {
      showError('Локальный генератор ZIP недоступен.');
      return;
    }

    zipDownloading = true;
    clearError();
    render();

    try {
      const hardware = sanitizeHardware(state.hardware);
      const stream_plan = sanitizeStreamPlan(state.stream_plan);
      const blob = await engine.buildZipBlob(hardware, stream_plan);
      const filename = (state.order && state.order.filename) || `OBS_Setup_${stream_plan.channel_name}.zip`;

      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      showError(`Не удалось собрать ZIP-архив: ${err.message}`);
    } finally {
      zipDownloading = false;
      render();
    }
  }

  /* ==========================================================================
     Main Render & Boot
     ========================================================================== */

  function render() {
    renderStepper();
    renderGlobalAlert();

    switch (state.step) {
      case 1:
        rootEl.innerHTML = renderStep1();
        bindStep1Events();
        break;
      case 2:
        rootEl.innerHTML = renderStep2();
        bindStep2Events();
        break;
      case 3:
        rootEl.innerHTML = renderStep3();
        bindStep3Events();
        break;
      case 4:
        rootEl.innerHTML = renderStep4();
        bindStep4Events();
        break;
      case 5:
        rootEl.innerHTML = renderStep5();
        bindStep5Events();
        break;
      default:
        state.step = 1;
        rootEl.innerHTML = renderStep1();
        bindStep1Events();
    }
  }

  async function init() {
    if (brandLinkEl) {
      brandLinkEl.addEventListener('click', (e) => {
        e.preventDefault();
        goToStep(1);
      });
    }

    render();

    runtimeMode = await detectRuntimeMode();

    try {
      const apiCatalog = await callGetCatalog();
      mergeCatalogFromApi(apiCatalog);
      render();
    } catch (err) {
      showError(`Не удалось загрузить каталог настроек (${err.message}).`);
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
