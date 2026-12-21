/* ==========================================================================
   OBS Старт — v2 Frontend Studio Console & Live Broadcast Monitor (ES6)
   Dual-mode: FastAPI REST backend (./api/*) OR browser client-engine.js
   (GitHub Pages / static fallback via window.StreamStartLocalEngine).
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'obs_start_wizard_v1';
  const MOTION_KEY = 'obs_start_motion';

  const STEPS = [
    { id: 1, short: 'Компьютер', title: 'Твой компьютер и\u00A0оборудование' },
    { id: 2, short: 'Что потянет', title: 'Что потянет твоя система и\u00A0выбор\u00A0формата' },
    { id: 3, short: 'Стрим и\u00A0донаты', title: 'Платформа, донаты, чат и\u00A0сцены' },
    { id: 4, short: 'Проверка и\u00A0оплата', title: 'Твой готовый профиль OBS и\u00A0оплата' },
    { id: 5, short: 'Архив и\u00A0инструкция', title: 'Профиль готов! Забирай и\u00A0запускай\u00A0стрим' },
  ];

  const PREVIEW_SCENES = ['chat', 'game', 'movie', 'starting'];

  const CHAT_FEED_POOL = [
    { user: 'kris_tv', color: 'c-lime', badge: 'MOD', badgeCls: 'b-mod', text: 'картинка чёткая, 60 кадров ровно' },
    { user: 'artem_gg', color: 'c-violet', badge: '7TV', badgeCls: 'b-7tv', text: 'звук вообще пушка, что за микрофон?' },
    { user: 'misha_play', color: 'c-cyan', badge: 'VIP', badgeCls: 'b-vip', text: 'наконец стрим без мыла и лагов' },
    { user: 'dima_gg', color: 'c-amber', badge: '', badgeCls: '', text: 'залетел на огонёк, чат работает' },
    { user: 'lera_v', color: 'c-violet', badge: '7TV', badgeCls: 'b-7tv', text: 'оформление как у топов, кайф' },
    { user: 'nikita_k', color: 'c-lime', badge: '', badgeCls: '', text: 'погнали в игру, вебка в углу идеально' },
    { user: 'sasha_rx', color: 'c-cyan', badge: 'VIP', badgeCls: 'b-vip', text: 'голос чистый, клавиатуру не слышно' },
    { user: 'denis_spb', color: 'c-amber', badge: '7TV', badgeCls: 'b-7tv', text: 'донаты Echo прилетели моментально' },
  ];

  /* Fallback catalog ensures immediate clarity and safe hydration */
  const DEFAULT_CATALOG = {
    echo_ref_url: 'https://echoplay.ru/?ref=SHUMNIIV',
    price_rub: 1490,
    payment_mode: 'demo',
    presets: [
      {
        id: 'mac_m1_8',
        label: 'MacBook Air M1 8\u00A0ГБ',
        subtitle: 'macOS, 8\u00A0ГБ, 1\u00A0экран',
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
        label: 'MacBook Pro M2/M3 16\u00A0ГБ',
        subtitle: 'macOS, 16\u00A0ГБ, Retina',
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
        label: 'ПК с\u00A0RTX 3060 / 4060',
        subtitle: 'Windows, 16\u00A0ГБ, NVENC',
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
        label: 'ПК с\u00A0GTX 1650 / 1660',
        subtitle: 'Windows, 16\u00A0ГБ, GTX',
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
        subtitle: 'Встроенная графика, 8\u00A0ГБ',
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
        { id: 'windows', label: 'Windows 10 / 11', sub: 'Игровые ПК и\u00A0большинство ноутбуков' },
        { id: 'macos_apple_silicon', label: 'macOS (Apple Silicon M1-M4)', sub: 'MacBook и\u00A0Mac на\u00A0чипах M1, M2, M3, M4' },
        { id: 'macos_intel', label: 'macOS (Intel)', sub: 'Mac на\u00A0процессоре Intel (до\u00A02020 года)' },
        { id: 'linux', label: 'Linux', sub: 'Ubuntu, Fedora, Arch и\u00A0другие' },
      ],
      cpu_tier: [
        { id: 'entry', label: 'Начальный', sub: 'Core i3, Ryzen 3, офисный ноутбук' },
        { id: 'mid', label: 'Средний', sub: 'Core i5, Ryzen 5' },
        { id: 'strong', label: 'Мощный', sub: 'Core i7 / i9, Ryzen 7 / 9' },
      ],
      apple_cpu_tier: [
        { id: 'apple_m1', label: 'Apple M1', sub: 'MacBook Air / Pro M1, Mac mini M1' },
        { id: 'apple_m2_m3', label: 'Apple M2 / M3', sub: 'MacBook Air / Pro M2 и\u00A0M3' },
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
        { id: 1, label: '1\u00A0монитор', sub: 'Только экран ноутбука или один дисплей' },
        { id: 2, label: '2\u00A0монитора', sub: 'Удобно держать чат и\u00A0OBS сбоку' },
        { id: 3, label: '3 и\u00A0больше', sub: 'Свободное место под\u00A0все окна' },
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
        { id: 'builtin', label: 'Встроенная в\u00A0ноутбук', sub: 'Штатная камера экрана' },
        { id: 'usb_1080p', label: 'USB вебка 1080p', sub: 'Logitech C920, StreamCam и\u00A0аналоги' },
        { id: 'usb_4k', label: 'USB вебка 4K', sub: 'Brio, Elgato Facecam Pro и\u00A0аналоги' },
        { id: 'iphone_continuity', label: 'iPhone как\u00A0камера', sub: 'Через Continuity Camera или приложение' },
        { id: 'dslr_capture', label: 'Фотоаппарат + карта захвата', sub: 'Sony / Canon через Cam Link' },
      ],
      mic_type: [
        { id: 'builtin', label: 'Встроенный', sub: 'Микрофон ноутбука' },
        { id: 'headset', label: 'Гарнитура', sub: 'Наушники с\u00A0микрофоном' },
        { id: 'usb_condenser', label: 'USB конденсаторный', sub: 'Fifine, HyperX, Blue Yeti и\u00A0аналоги' },
        { id: 'usb_dynamic', label: 'USB динамический', sub: 'Shure MV7, Fifine K688 и\u00A0аналоги' },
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
        stream_key_hint: 'Панель создателя (Creator Dashboard) -> Настройки -> Ключ трансляции (Stream Key и\u00A0URL).',
      },
      {
        id: 'youtube',
        label: 'YouTube',
        register_url: 'https://studio.youtube.com/',
        stream_key_hint: 'Творческая студия YouTube -> Начать трансляцию -> скопируй ключ трансляции. Активация первого эфира занимает до\u00A024 часов.',
      },
      {
        id: 'vkplay',
        label: 'VK Play Live',
        register_url: 'https://live.vkvideo.ru/',
        stream_key_hint: 'Студия стримера -> Настройки трансляции -> RTMP URL и\u00A0ключ потока.',
      },
      {
        id: 'telegram',
        label: 'Telegram',
        register_url: 'https://telegram.org/',
        stream_key_hint: 'Открой свой канал -> Видеочат / Трансляция -> Транслировать через... -> скопируй URL сервера и\u00A0ключ.',
      },
    ],
  };

  /* Crisp Inline SVG Icons (Zero Emojis) */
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
    checkCircle: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
    alert: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    info: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
    download: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
    external: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>`,
    arrowRight: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></svg>`,
    arrowLeft: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>`,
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
  let runtimeMode = 'pending';
  let uiBusy = false;
  let zipDownloading = false;
  let globalError = '';
  let activeGuideBlobUrl = null;

  /* Live Preview Monitor State */
  let activePreviewScene = 'chat';
  let countdownSeconds = 299; // 04:59
  let chatCursor = 4;
  let visibleChatItems = CHAT_FEED_POOL.slice(0, 4);
  let viewerCount = 1248;
  let timerIntervalId = null;
  let chatIntervalId = null;

  const rootEl = document.getElementById('wizard-root');
  const stepperEl = document.getElementById('stepper');
  const mobileProgressEl = document.getElementById('mobile-progress');
  const globalAlertEl = document.getElementById('global-alert');
  const brandLinkEl = document.getElementById('brand-link');
  const motionToggleBtn = document.getElementById('motion-toggle-btn');

  /* ==========================================================================
     Russian Typograph (Zero Dangling Prepositions per wrap-audit.js)
     ========================================================================== */

  const SHORT_WORD_RE = /(^|[\s(«"])(в|во|с|со|к|ко|у|о|об|и|а|но|не|ни|на|по|за|из|до|от|для|без|над|под|при|про|что|как|или|это|я|мы|вы|же|ли|бы) +/gi;

  function typograph(str) {
    if (str == null) return '';
    let out = String(str);
    // Replace middots if any arrive from external strings
    out = out.replace(/\s*[•·]\s*/g, ' / ');
    // Run twice to glue consecutive short words ("как у топов", "и в один")
    out = out.replace(SHORT_WORD_RE, '$1$2\u00A0');
    out = out.replace(SHORT_WORD_RE, '$1$2\u00A0');
    // Glue opening quote + 1-2 letter word
    out = out.replace(/(«[а-яёА-ЯЁ]{1,2}) +/g, '$1\u00A0');
    // Glue numbers with units / currency / thousands
    out = out.replace(/(\d) +(\d{3})\b/g, '$1\u00A0$2');
    out = out.replace(/(\d+) +(₽|ГБ|FPS|Мбит\/с|кбит\/с|минут|минуты|секунд|дБ|монитор|монитора|мониторов|экран|экрана|шага|шагов|с\b)/gi, '$1\u00A0$2');
    // Prevent orphan dash at start of line
    out = out.replace(/ +([—–])/g, '\u00A0$1');
    return out;
  }

  function typographHeading(str) {
    let out = typograph(str);
    // Prevent single short trailing word (<= 4 chars) on last line of headings
    out = out.replace(/ +([^\s]{1,5})$/, '\u00A0$1');
    return out;
  }

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escText(val) {
    return esc(typograph(val));
  }

  function escHead(val) {
    return esc(typographHeading(val));
  }

  function formatRub(amount) {
    const num = Number(amount) || 1490;
    return `${num.toLocaleString('ru-RU').replace(/ /g, '\u00A0')}\u00A0₽`;
  }

  /* ==========================================================================
     Motion Control (?motion=1, localStorage, Topbar Toggle)
     ========================================================================== */

  function isMotionEnabled() {
    const doc = document.documentElement;
    if (doc.classList.contains('force-motion')) return true;
    if (doc.classList.contains('reduce-motion')) return false;
    return !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function syncMotionButton() {
    if (!motionToggleBtn) return;
    const on = isMotionEnabled();
    motionToggleBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function setMotionEnabled(enabled) {
    const doc = document.documentElement;
    if (enabled) {
      doc.classList.add('force-motion');
      doc.classList.remove('reduce-motion');
      try { localStorage.setItem(MOTION_KEY, '1'); } catch {}
    } else {
      doc.classList.remove('force-motion');
      doc.classList.add('reduce-motion');
      try { localStorage.setItem(MOTION_KEY, '0'); } catch {}
    }
    syncMotionButton();
    restartMonitorTimers();
    const monitorEl = document.getElementById('live-monitor');
    if (monitorEl && !enabled) {
      monitorEl.style.transform = '';
      monitorEl.classList.remove('is-tilting');
    }
  }

  /* ==========================================================================
     Live Broadcast Monitor Controller (Hero + Step 3 Sync)
     ========================================================================== */

  function getPreviewChannelName() {
    const raw = String(state.stream_plan.channel_name || '').trim();
    return raw || 'SHUMNIIV';
  }

  function getPreviewQualityChip() {
    const enc = (state.preview && state.preview.encoder)
      || (state.analysis && state.analysis.encoder_recommendation);
    if (enc) {
      const resShort = String(enc.resolution || '1920x1080').includes('720') ? '720p' : '1080p';
      const fps = enc.fps || 60;
      const name = String(enc.human_name || enc.obs_encoder_id || '');
      let shortEnc = 'x264';
      if (/nvenc/i.test(name)) shortEnc = 'NVENC';
      else if (/apple|videotoolbox/i.test(name)) shortEnc = 'Apple VT';
      else if (/amf/i.test(name)) shortEnc = 'AMD AMF';
      else if (/qsv|quicksync/i.test(name)) shortEnc = 'QuickSync';
      return `${resShort} ${fps}\u00A0FPS / ${shortEnc}`;
    }
    if (state.hardware.os === 'macos_apple_silicon') {
      return Number(state.hardware.ram_gb) <= 8 ? '1080p 30\u00A0FPS / Apple VT' : '1080p 60\u00A0FPS / Apple VT';
    }
    if (state.hardware.gpu_type === 'nvidia_rtx' || state.hardware.gpu_type === 'nvidia_gtx') {
      return '1080p 60\u00A0FPS / NVENC';
    }
    if (state.hardware.gpu_type === 'integrated') {
      return '720p 30\u00A0FPS / x264';
    }
    return '1080p 60\u00A0FPS / HW';
  }

  function formatCountdown(sec) {
    const s = Math.max(0, sec);
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
  }

  function renderLiveChat() {
    const chatBox = document.getElementById('live-chat-messages');
    if (!chatBox) return;
    chatBox.innerHTML = visibleChatItems.map((m) => `
      <div class="chat-msg">
        ${m.badge ? `<span class="chat-badge ${m.badgeCls}">${esc(m.badge)}</span>` : ''}
        <span class="chat-u ${m.color}">${esc(m.user)}</span>
        <span>${escText(m.text)}</span>
      </div>
    `).join('');
  }

  function updateLiveMonitor() {
    const monitorEl = document.getElementById('live-monitor');
    if (!monitorEl) return;

    monitorEl.dataset.scene = activePreviewScene;

    const channel = getPreviewChannelName();
    const chEl = document.getElementById('monitor-channel-name');
    const stChEl = document.getElementById('starting-channel-name');
    if (chEl) chEl.textContent = channel;
    if (stChEl) stChEl.textContent = channel;

    const qualityEl = document.getElementById('monitor-quality');
    if (qualityEl) qualityEl.textContent = getPreviewQualityChip();

    const viewersEl = document.getElementById('monitor-viewers');
    if (viewersEl) viewersEl.textContent = viewerCount.toLocaleString('ru-RU').replace(/ /g, '\u00A0');

    const timerEl = document.getElementById('starting-timer');
    if (timerEl) timerEl.textContent = formatCountdown(countdownSeconds);

    // Toggle scene layers
    monitorEl.querySelectorAll('[data-layer]').forEach((layer) => {
      layer.classList.toggle('is-active', layer.dataset.layer === activePreviewScene);
    });

    // Toggle scene buttons
    monitorEl.querySelectorAll('[data-preview-scene]').forEach((btn) => {
      const isCur = btn.dataset.previewScene === activePreviewScene;
      btn.classList.toggle('is-active', isCur);
      btn.setAttribute('aria-selected', isCur ? 'true' : 'false');
    });

    // Dynamic PiP webcam on Game & Movie scenes
    const pipEl = document.getElementById('monitor-pip-cam');
    const hasCamera = state.hardware.camera_type !== 'none';
    const showPip = hasCamera && (activePreviewScene === 'game' || activePreviewScene === 'movie');
    if (pipEl) {
      pipEl.hidden = !showPip;
      pipEl.className = `pip-cam corner-${state.stream_plan.camera_corner || 'bottom_right'} shape-${state.stream_plan.camera_shape || 'rounded'}`;
    }

    // Echo donation alert & pinned card
    const wantDonations = Boolean(state.stream_plan.want_donations);
    const echoAlert = document.getElementById('monitor-echo-alert');
    if (echoAlert) {
      echoAlert.hidden = !wantDonations || activePreviewScene === 'starting';
    }
    const pinnedEcho = document.getElementById('chat-pinned-echo');
    if (pinnedEcho) {
      pinnedEcho.hidden = !wantDonations;
    }

    // On-screen chat overlay on Game & Movie scenes
    const stageChat = document.getElementById('monitor-stage-chat');
    const showStageChat = Boolean(state.stream_plan.want_chat_overlay)
      && (activePreviewScene === 'game' || activePreviewScene === 'movie');
    if (stageChat) {
      stageChat.hidden = !showStageChat;
      stageChat.className = `stage-chat-overlay pos-${state.stream_plan.chat_position || 'bottom_left'}`;
    }

    // Mic VU meter on active live scenes (hidden on starting screen)
    const vuEl = document.getElementById('monitor-mic-vu');
    if (vuEl) {
      vuEl.hidden = activePreviewScene === 'starting';
    }
  }

  function setPreviewScene(sceneId) {
    if (!PREVIEW_SCENES.includes(sceneId)) return;
    activePreviewScene = sceneId;
    updateLiveMonitor();
  }

  function cyclePreviewScene() {
    const idx = PREVIEW_SCENES.indexOf(activePreviewScene);
    const next = PREVIEW_SCENES[(idx + 1) % PREVIEW_SCENES.length];
    setPreviewScene(next);
  }

  function restartMonitorTimers() {
    if (timerIntervalId) { clearInterval(timerIntervalId); timerIntervalId = null; }
    if (chatIntervalId) { clearInterval(chatIntervalId); chatIntervalId = null; }

    if (!isMotionEnabled()) return;

    timerIntervalId = setInterval(() => {
      countdownSeconds = countdownSeconds > 0 ? countdownSeconds - 1 : 299;
      const timerEl = document.getElementById('starting-timer');
      if (timerEl) timerEl.textContent = formatCountdown(countdownSeconds);

      // Gentle viewer fluctuation
      if (countdownSeconds % 5 === 0) {
        const delta = ((countdownSeconds % 3) - 1) * 3;
        viewerCount = Math.max(1210, Math.min(1320, viewerCount + delta));
        const viewersEl = document.getElementById('monitor-viewers');
        if (viewersEl) viewersEl.textContent = viewerCount.toLocaleString('ru-RU').replace(/ /g, '\u00A0');
      }
    }, 1000);

    chatIntervalId = setInterval(() => {
      const nextMsg = CHAT_FEED_POOL[chatCursor % CHAT_FEED_POOL.length];
      chatCursor += 1;
      visibleChatItems = [...visibleChatItems.slice(-3), nextMsg];
      renderLiveChat();
    }, 3200);
  }

  function bindHeroEvents() {
    const startBtn = document.getElementById('hero-start-btn');
    if (startBtn) {
      startBtn.addEventListener('click', (e) => {
        e.preventDefault();
        const consoleEl = document.getElementById('wizard-console');
        if (consoleEl) consoleEl.scrollIntoView({ behavior: isMotionEnabled() ? 'smooth' : 'auto', block: 'start' });
      });
    }

    const cycleBtn = document.getElementById('hero-cycle-scene-btn');
    if (cycleBtn) {
      cycleBtn.addEventListener('click', () => {
        cyclePreviewScene();
      });
    }

    document.querySelectorAll('[data-preview-scene]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setPreviewScene(btn.dataset.previewScene);
      });
    });

    if (motionToggleBtn) {
      motionToggleBtn.addEventListener('click', () => {
        setMotionEnabled(!isMotionEnabled());
      });
    }

    // Desktop mouse-only subtle 3D tilt (<= 4.5 deg) & cursor sheen when motion enabled
    const monitorEl = document.getElementById('live-monitor');
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    if (monitorEl && finePointer.matches) {
      monitorEl.addEventListener('pointermove', (e) => {
        if (!isMotionEnabled() || e.pointerType !== 'mouse') return;
        const rect = monitorEl.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        const rx = (0.5 - py) * 7.5; // max +/- 3.75 deg
        const ry = (px - 0.5) * 8.5; // max +/- 4.25 deg
        monitorEl.classList.add('is-tilting');
        monitorEl.style.setProperty('--mx', `${Math.round(px * 100)}%`);
        monitorEl.style.setProperty('--my', `${Math.round(py * 100)}%`);
        monitorEl.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      });

      monitorEl.addEventListener('pointerleave', () => {
        monitorEl.classList.remove('is-tilting');
        monitorEl.style.transform = '';
      });
    }
  }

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
      // Fall back to local engine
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
        <span>${escText(globalError)}</span>
      </div>
      <button type="button" class="global-alert-close" id="dismiss-alert-btn" aria-label="Закрыть сообщение">Закрыть</button>
    `;
    const btn = document.getElementById('dismiss-alert-btn');
    if (btn) btn.addEventListener('click', clearError);
  }

  function scrollToConsole() {
    const el = document.getElementById('wizard-console');
    if (el) {
      el.scrollIntoView({ behavior: isMotionEnabled() ? 'smooth' : 'auto', block: 'start' });
    }
  }

  function goToStep(stepNum, shouldScroll = true) {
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
    if (shouldScroll) scrollToConsole();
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
          <span>${esc(s.short)}</span>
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
        <span class="mobile-progress-title">${esc(cur.short)}</span>
        <span class="mobile-progress-step">0${state.step} / 0${STEPS.length}</span>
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
          <div class="step-counter">
            <span>01 / 05</span>
            <span class="step-counter-label">Компьютер и\u00A0оборудование</span>
          </div>
          <h2 class="step-title">${escHead('Твой компьютер и оборудование')}</h2>
          <p class="step-lead">${escText('Выбери похожий пресет или укажи параметры вручную. Проверим запас мощности и подберём рабочие настройки OBS без лишних зависаний.')}</p>
        </div>

        <div class="stack">
          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <span class="card-icon">${ICONS.zap}</span>
                <div>
                  <h3 class="card-title">${escHead('Быстрый выбор компьютера')}</h3>
                  <p class="card-subtitle">${escText('Нажми на похожий вариант, все поля ниже заполнятся сами. Потом можно поправить любую мелочь.')}</p>
                </div>
              </div>
            </div>
            <div class="presets-grid">
              ${catalog.presets.map((p) => `
                <button
                  type="button"
                  class="preset-btn ${hw.preset_id === p.id ? 'is-selected' : ''}"
                  data-preset-id="${esc(p.id)}"
                >
                  <span class="preset-title">${escText(p.label)}</span>
                  ${p.subtitle ? `<span class="preset-meta">${escText(p.subtitle)}</span>` : ''}
                </button>
              `).join('')}
            </div>
            ${state.presetFeedback ? `
              <div class="preset-feedback">
                ${ICONS.check}
                <span>${escText(state.presetFeedback)}</span>
              </div>
            ` : ''}
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <span class="card-icon">${ICONS.laptop}</span>
                <div>
                  <h3 class="card-title">${escHead('Операционная система')}</h3>
                  <p class="card-subtitle">${escText('От системы зависят встроенные источники захвата и кодировщик видео в OBS.')}</p>
                </div>
              </div>
            </div>
            <div class="choice-grid choice-grid-4">
              ${catalog.options.os.map((item) => `
                <button
                  type="button"
                  class="choice-card ${hw.os === item.id ? 'is-selected' : ''}"
                  data-hw-field="os"
                  data-hw-value="${esc(item.id)}"
                >
                  <span class="choice-card-title">${escText(item.label)}</span>
                  <span class="choice-card-sub">${escText(item.sub || '')}</span>
                </button>
              `).join('')}
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <span class="card-icon">${ICONS.cpu}</span>
                <div>
                  <h3 class="card-title">${escHead('Железо и интернет')}</h3>
                  <p class="card-subtitle">${escText('Нужно, чтобы рассчитать кодировщик, разрешение, частоту кадров и стабильный битрейт.')}</p>
                </div>
              </div>
            </div>

            <div class="field-grid">
              <div class="field field-full">
                <div class="field-label">Видеокарта</div>
                ${isAppleSilicon ? `
                  <div class="locked-info">
                    ${ICONS.info}
                    <span>${escText('На Mac с чипами Apple Silicon работает встроенный аппаратный кодировщик')} <strong>Apple VideoToolbox</strong>. ${escText('Отдельную видеокарту выбирать не нужно.')}</span>
                  </div>
                ` : `
                  <div class="choice-grid">
                    ${catalog.options.gpu_type.map((g) => `
                      <button
                        type="button"
                        class="choice-card ${hw.gpu_type === g.id ? 'is-selected' : ''}"
                        data-hw-field="gpu_type"
                        data-hw-value="${esc(g.id)}"
                      >
                        <span class="choice-card-title">${escText(g.label)}</span>
                        <span class="choice-card-sub">${escText(g.sub || '')}</span>
                      </button>
                    `).join('')}
                  </div>
                `}
              </div>

              ${!isAppleSilicon ? `
                <div class="field field-full">
                  <label class="field-label" for="gpu-model-input">${escText('Модель видеокарты (если знаешь, необязательно)')}</label>
                  <input
                    id="gpu-model-input"
                    type="text"
                    class="text-input"
                    placeholder="Например: RTX 4060, GTX 1660 Super, RX 6600"
                    value="${esc(hw.gpu_model || '')}"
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
                      data-hw-value="${esc(c.id)}"
                    >
                      <span class="choice-card-title">${escText(c.label)}</span>
                      <span class="choice-card-sub">${escText(c.sub || '')}</span>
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
                      ${gb}\u00A0ГБ
                    </button>
                  `).join('')}
                </div>
              </div>

              <div class="field">
                <div class="field-label">${escText('Скорость отдачи интернета (Upload)')}</div>
                <div class="slider-box">
                  <div class="slider-top">
                    <span class="field-hint">${escText('Влияет на чёткость и стабильность потока')}</span>
                    <span class="slider-value" id="upload-mbps-value">${Number(hw.upload_mbps) || 50}\u00A0Мбит/с</span>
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
                        ${val === 200 ? '200+\u00A0Мбит/с' : `${val}\u00A0Мбит/с`}
                      </button>
                    `).join('')}
                  </div>
                </div>
                <p class="field-hint">${escText('Смотри именно число Upload (Отдача). Проверить за 15 секунд можно на')}\u00A0<a href="https://www.speedtest.net/" target="_blank" rel="noopener">speedtest.net</a>.</p>
              </div>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <span class="card-icon">${ICONS.monitor}</span>
                <div>
                  <h3 class="card-title">Мониторы</h3>
                  <p class="card-subtitle">${escText('Если монитор один, подскажем удобную схему, чтобы видеть чат во время эфира.')}</p>
                </div>
              </div>
            </div>
            <div class="field-grid">
              <div class="field field-full">
                <div class="field-label">${escText('Сколько мониторов подключено')}</div>
                <div class="choice-grid choice-grid-3">
                  ${catalog.options.monitors_count.map((m) => `
                    <button
                      type="button"
                      class="choice-card ${Number(hw.monitors_count) === m.id ? 'is-selected' : ''}"
                      data-hw-field="monitors_count"
                      data-hw-value="${m.id}"
                      data-hw-type="number"
                    >
                      <span class="choice-card-title">${escText(m.label)}</span>
                      <span class="choice-card-sub">${escText(m.sub || '')}</span>
                    </button>
                  `).join('')}
                </div>
              </div>

              <div class="field field-full">
                <div class="field-label">${escText('Разрешение основного экрана')}</div>
                <div class="pill-row">
                  ${catalog.options.monitor_resolution.map((r) => `
                    <button
                      type="button"
                      class="pill-btn ${hw.monitor_resolution === r.id ? 'is-selected' : ''}"
                      data-hw-field="monitor_resolution"
                      data-hw-value="${esc(r.id)}"
                    >
                      ${escText(r.label)}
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
                  <h3 class="card-title">${escHead('Камера и микрофон')}</h3>
                  <p class="card-subtitle">${escText('Подберём правильную цепочку фильтров для голоса и добавим камеру, если она есть.')}</p>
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
                      data-hw-value="${esc(c.id)}"
                    >
                      <span class="choice-card-title">${escText(c.label)}</span>
                      <span class="choice-card-sub">${escText(c.sub || '')}</span>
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
                      data-hw-value="${esc(m.id)}"
                    >
                      <span class="choice-card-title">${escText(m.label)}</span>
                      <span class="choice-card-sub">${escText(m.sub || '')}</span>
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
        if (sliderVal) sliderVal.textContent = `${num}\u00A0Мбит/с`;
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
      if (state.step === 2) scrollToConsole();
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
        return { label: 'Запас с\u00A0головой', cls: 'badge-good' };
      case 'strong':
        return { label: 'Уверенная система', cls: 'badge-good' };
      case 'mid':
        return { label: 'Рабочий средний уровень', cls: 'badge-violet' };
      default:
        return { label: 'Стартовый уровень', cls: 'badge-warn' };
    }
  }

  function statusMeta(status, customLabel) {
    if (status === 'recommended') {
      return { label: customLabel || 'Потянет отлично', cls: 'badge-good' };
    }
    if (status === 'possible_with_limits') {
      return { label: customLabel || 'С\u00A0ограничениями', cls: 'badge-warn' };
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
          <div class="step-counter">
            <span>02 / 05</span>
            <span class="step-counter-label">Разбор системы и\u00A0форматы</span>
          </div>
          <h2 class="step-title">${escHead('Что потянет твоя система и выбор формата')}</h2>
          <p class="step-lead">${escText('Честный разбор твоего компьютера и оптимальные настройки OBS. Ниже отметь форматы, которые планируешь вести.')}</p>
        </div>

        <div class="stack">
          <div class="card card-verdict">
            <span class="badge ${tier.cls}">${escText(a.tier_label || tier.label)}</span>
            <h3 class="verdict-headline">${escHead(a.headline || 'Система готова к стримам')}</h3>
            <p class="verdict-summary">${escText(a.summary || '')}</p>

            <div class="stats-strip">
              <div class="stat-box">
                <div class="stat-label">Кодировщик</div>
                <div class="stat-val">${esc(enc.human_name || enc.obs_encoder_id || 'Авто')}</div>
                ${enc.preset_note ? `<div class="stat-sub">${escText(enc.preset_note)}</div>` : ''}
              </div>
              <div class="stat-box">
                <div class="stat-label">Картинка</div>
                <div class="stat-val">${esc(enc.resolution || '1920x1080')} / ${esc(enc.fps || 60)}\u00A0FPS</div>
                ${enc.base_canvas ? `<div class="stat-sub">Холст: ${esc(enc.base_canvas)}</div>` : ''}
              </div>
              <div class="stat-box">
                <div class="stat-label">Битрейт видео</div>
                <div class="stat-val">${esc(enc.bitrate_kbps || 4500)}\u00A0кбит/с</div>
                <div class="stat-sub">${esc(enc.rate_control || 'CBR')}${enc.keyint_sec ? `, ключ. кадр ${enc.keyint_sec}\u00A0с` : ''}</div>
              </div>
              <div class="stat-box">
                <div class="stat-label">Звук</div>
                <div class="stat-val">${esc(enc.audio_bitrate_kbps || 160)}\u00A0кбит/с</div>
                <div class="stat-sub">${micChain.length ? `Фильтров голоса: ${micChain.length}` : 'Базовая обработка'}</div>
              </div>
            </div>

            ${monitorTipText ? `
              <div class="callout callout-info" style="margin-top: 16px;">
                <span class="callout-icon">${ICONS.monitor}</span>
                <div>
                  <div class="callout-title">${escText(`Совет по экрану (${Number(state.hardware.monitors_count) === 1 ? '1 монитор' : `${state.hardware.monitors_count} монитора`})`)}</div>
                  <div>${escText(monitorTipText)}</div>
                </div>
              </div>
            ` : ''}

            ${warnings.length > 0 ? `
              <div class="callout callout-warn" style="margin-top: 12px;">
                <span class="callout-icon">${ICONS.alert}</span>
                <div>
                  <div class="callout-title">${escText('На что обратить внимание')}</div>
                  <ul class="callout-list">
                    ${warnings.map((w) => `<li>${escText(typeof w === 'string' ? w : (w.message || w.text || ''))}</li>`).join('')}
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
                    <h3 class="card-title">${escHead('Фильтры микрофона, которые добавим сразу')}</h3>
                    <p class="card-subtitle">${escText('Настраиваются автоматически под выбранный микрофон, чтобы зрители слышали чистый голос без гула и перегруза.')}</p>
                  </div>
                </div>
              </div>
              <div class="pill-row">
                ${micChain.map((item) => {
                  const title = typeof item === 'string' ? item : (item.name || item.title || item.filter || 'Фильтр');
                  const desc = typeof item === 'string' ? '' : extractFilterSubtitle(item);
                  const text = desc ? `${title}: ${desc}` : title;
                  return `<span class="source-tag">${escText(text)}</span>`;
                }).join('')}
              </div>
            </div>
          ` : ''}

          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <span class="card-icon">${ICONS.layers}</span>
                <div>
                  <h3 class="card-title">${escHead('Что планируешь стримить?')}</h3>
                  <p class="card-subtitle">${escText('Выбери один или несколько форматов. Под каждый соберём отдельную готовую сцену в OBS.')}</p>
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
                    data-format-id="${esc(f.id)}"
                    aria-pressed="${isSelected ? 'true' : 'false'}"
                  >
                    <div class="format-card-top">
                      <span class="format-title-row">
                        <span class="checkbox-box" aria-hidden="true">${ICONS.check}</span>
                        <span class="format-title">${escText(f.title || f.label || f.id)}</span>
                      </span>
                      <span class="badge ${st.cls}">${escText(st.label)}</span>
                    </div>
                    ${f.description ? `<p class="format-desc">${escText(f.description)}</p>` : ''}
                    ${f.reason ? `<p class="format-reason">${escText(f.reason)}</p>` : ''}
                    ${f.suggested_settings ? `<span class="format-suggested">${escText(f.suggested_settings)}</span>` : ''}
                  </button>
                `;
              }).join('')}
            </div>

            ${selectedFormats.length === 0 ? `
              <div class="callout callout-warn" style="margin-top: 14px;">
                <span class="callout-icon">${ICONS.alert}</span>
                <div>${escText('Выбери хотя бы один формат, чтобы перейти дальше.')}</div>
              </div>
            ` : ''}

            ${hasHeavySelected ? `
              <div class="callout callout-warn" style="margin-top: 14px;">
                <span class="callout-icon">${ICONS.info}</span>
                <div>
                  <div class="callout-title">${escText('Облегчённый режим для тяжёлого формата')}</div>
                  <div>${escText('Сцену всё равно создадим в твоём профиле, а в настройки заложим безопасный запас 720p 30 FPS, чтобы эфир шёл ровно без пропусков кадров.')}</div>
                </div>
              </div>
            ` : ''}
          </div>
        </div>

        <div class="step-nav">
          <button type="button" class="btn btn-secondary" id="step2-back-btn">
            ${ICONS.arrowLeft}
            <span>${escText('Назад к компьютеру')}</span>
          </button>
          <button
            type="button"
            class="btn btn-primary btn-lg"
            id="step2-next-btn"
            ${selectedFormats.length === 0 ? 'disabled' : ''}
          >
            <span>${escText('Дальше: платформа и донаты')}</span>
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
     Step 3: Platform, Donations (Echo), Chat, Camera, Audio & Live Mini-Preview
     ========================================================================== */

  function renderStep3MiniPreview() {
    const plan = state.stream_plan;
    const hasCamera = state.hardware.camera_type !== 'none';
    const selectedPlatform = catalog.platforms.find((p) => p.id === plan.platform) || catalog.platforms[0];
    const channel = getPreviewChannelName();
    const corner = plan.camera_corner || 'bottom_right';
    const shape = plan.camera_shape || 'rounded';
    const chatPos = plan.chat_position || 'bottom_left';

    return `
      <div class="step3-preview-bar" id="step3-mini-preview">
        <div class="mini-stage">
          <picture>
            <source srcset="./img/preview-game.webp" type="image/webp">
            <img src="./img/preview-game.jpg" alt="Превью игровой сцены" class="mini-stage-img" width="1344" height="756" decoding="async">
          </picture>
          ${plan.want_donations ? `<span class="mini-stage-echo">Echo +500\u00A0₽</span>` : ''}
          ${plan.want_chat_overlay ? `<span class="mini-stage-chat pos-${esc(chatPos)}">Чат эфира</span>` : ''}
          ${hasCamera ? `
            <div class="mini-stage-pip corner-${esc(corner)} shape-${esc(shape)}">
              <picture>
                <source srcset="./img/preview-cam.webp" type="image/webp">
                <img src="./img/preview-cam.jpg" alt="" class="pip-cam-img" width="1344" height="756" decoding="async">
              </picture>
            </div>
          ` : ''}
        </div>

        <div class="mini-preview-meta">
          <div class="mini-preview-top">
            <div>
              <div class="mini-preview-nick" id="step3-mini-nick">${esc(channel)}</div>
              <div class="card-subtitle">${escText(`Живой макет обновляется сразу: ${selectedPlatform.label}, ${hasCamera ? 'вебка в кадре' : 'без камеры'}, ${plan.want_donations ? 'донаты Echo' : 'без донатов'}.`)}</div>
            </div>
            <button type="button" class="btn btn-secondary btn-sm" id="step3-scroll-hero-btn">
              <span>Открыть большой плеер</span>
            </button>
          </div>
          <div class="pill-row">
            <span class="source-tag">${esc(getPreviewQualityChip())}</span>
            ${plan.want_chat_overlay ? `<span class="source-tag">Чат на\u00A0экране</span>` : ''}
            ${plan.separate_music_audio ? `<span class="source-tag">Отдельная дорожка музыки</span>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  function renderStep3() {
    const plan = state.stream_plan;
    const hw = state.hardware;
    const hasCamera = hw.camera_type !== 'none';
    const selectedPlatform = catalog.platforms.find((p) => p.id === plan.platform) || catalog.platforms[0];
    const echoUrl = catalog.echo_ref_url || DEFAULT_CATALOG.echo_ref_url;

    return `
      <section class="step-view" data-step="3">
        <div class="step-header">
          <div class="step-counter">
            <span>03 / 05</span>
            <span class="step-counter-label">Площадка, донаты и\u00A0сцены</span>
          </div>
          <h2 class="step-title">${escHead('Платформа, донаты, чат и сцены')}</h2>
          <p class="step-lead">${escText('Настрой детали своего канала. Все виджеты можно вставить сразу или оставить пустыми и добавить в OBS за 10 секунд позже.')}</p>
        </div>

        <div class="stack">
          ${renderStep3MiniPreview()}

          <div class="card">
            <div class="card-header">
              <div class="card-title-wrap">
                <span class="card-icon">${ICONS.tv}</span>
                <div>
                  <h3 class="card-title">${escHead('Канал и площадка')}</h3>
                  <p class="card-subtitle">${escText('Зашьём сервер нужной платформы прямо в профиль OBS.')}</p>
                </div>
              </div>
            </div>

            <div class="stack">
              <div class="field">
                <label class="field-label" for="channel-name-input">${escText('Название канала или ник')}</label>
                <input
                  id="channel-name-input"
                  type="text"
                  class="text-input"
                  maxlength="48"
                  placeholder="Например: SHUMNIIV или MyChannel"
                  value="${esc(plan.channel_name || '')}"
                >
                <p class="field-hint">${escText('Попадёт в имя профиля OBS, коллекции сцен, на заставки и сразу отобразится в живом превью.')}</p>
              </div>

              <div class="field">
                <div class="field-label">${escText('Куда будешь стримить')}</div>
                <div class="pill-row">
                  ${catalog.platforms.map((pl) => `
                    <button
                      type="button"
                      class="pill-btn ${plan.platform === pl.id ? 'is-selected' : ''}"
                      data-plan-field="platform"
                      data-plan-value="${esc(pl.id)}"
                    >
                      ${esc(pl.label)}
                    </button>
                  `).join('')}
                </div>
              </div>

              <label class="toggle-row ${plan.has_platform_account ? 'is-on' : ''}">
                <span class="toggle-copy">
                  <span class="toggle-title">${escText(`Уже есть аккаунт на ${selectedPlatform.label}?`)}</span>
                  <span class="toggle-desc">${escText('Если аккаунта ещё нет, покажем быструю ссылку и путь к ключу трансляции.')}</span>
                </span>
                <span class="switch">
                  <input type="checkbox" id="toggle-platform-account" ${plan.has_platform_account ? 'checked' : ''}>
                  <span class="switch-track"></span>
                </span>
              </label>

              ${!plan.has_platform_account ? `
                <div class="helper-box">
                  <div>
                    <strong>${escText(`Как подключить ${selectedPlatform.label} за пару минут:`)}</strong><br>
                    ${escText('После регистрации найди')} <strong>${escText('ключ трансляции')}</strong> ${escText(`(Stream Key, это секретный код, по которому OBS отправляет видео на твой канал): ${selectedPlatform.stream_key_hint}`)}
                    ${selectedPlatform.beginner_note ? `<br><span style="color: var(--text-muted);">${escText(selectedPlatform.beginner_note)}</span>` : ''}
                  </div>
                  ${selectedPlatform.register_url ? `
                    <div class="echo-actions">
                      <a
                        href="${esc(selectedPlatform.register_url)}"
                        target="_blank"
                        rel="noopener"
                        class="btn btn-secondary btn-sm"
                      >
                        <span>${escText(`Открыть регистрацию на ${selectedPlatform.label}`)}</span>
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
                <span class="card-icon is-violet">${ICONS.wallet}</span>
                <div>
                  <h3 class="card-title">${escHead('Донаты на стриме')}</h3>
                  <p class="card-subtitle">${escText('Добавим слой браузерного виджета, чтобы уведомления о донатах появлялись поверх картинки.')}</p>
                </div>
              </div>
            </div>

            <div class="stack">
              <label class="toggle-row ${plan.want_donations ? 'is-on' : ''}">
                <span class="toggle-copy">
                  <span class="toggle-title">${escText('Будут ли донаты на стриме?')}</span>
                  <span class="toggle-desc">${escText('Слой алертов автоматически разместится по центру вверху на всех рабочих сценах.')}</span>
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
                      <span class="toggle-title">${escText('Уже зарегистрирован в сервисе донатов?')}</span>
                      <span class="toggle-desc">${escText('Если нет, подготовим напоминание и пошаговый пункт в инструкции.')}</span>
                    </span>
                    <span class="switch">
                      <input type="checkbox" id="toggle-has-donation-account" ${plan.has_donation_account ? 'checked' : ''}>
                      <span class="switch-track"></span>
                    </span>
                  </label>

                  <div class="echo-card">
                    <div class="echo-head">
                      <h4 class="echo-title">Рекомендуем Echo (echoplay.ru)</h4>
                      <span class="badge badge-violet">${escText('Удобно для РФ и СНГ')}</span>
                    </div>
                    <p class="echo-copy">
                      ${escText('Подходит для стримеров из России и СНГ: стабильный вывод средств, аккуратные алерты на экран и понятный кабинет, где ссылка на виджет копируется за пару кликов.')}
                    </p>
                    <div class="echo-actions">
                      <a
                        href="${esc(echoUrl)}"
                        target="_blank"
                        rel="noopener"
                        class="btn btn-violet btn-sm"
                        id="echo-ref-link-step3"
                      >
                        <span>${escText('Зарегистрироваться в Echo')}</span>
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
                    <label class="field-label" for="donation-widget-url">${escText('Ссылка на виджет алертов (если уже есть)')}</label>
                    <input
                      id="donation-widget-url"
                      type="url"
                      class="text-input"
                      placeholder="https://echoplay.ru/widget/..."
                      value="${esc(plan.donation_widget_url || '')}"
                    >
                    <p class="field-hint">${escText('Можно оставить пустым. Слой уже будет в сценах, а ссылку вставишь в OBS за 10 секунд по инструкции.')}</p>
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
                  <h3 class="card-title">${escHead('Чат зрителей на экране')}</h3>
                  <p class="card-subtitle">${escText('Зрители видят сообщения прямо на трансляции и в записи эфира.')}</p>
                </div>
              </div>
            </div>

            <div class="stack">
              <label class="toggle-row ${plan.want_chat_overlay ? 'is-on' : ''}">
                <span class="toggle-copy">
                  <span class="toggle-title">${escText('Показывать чат зрителей на экране?')}</span>
                  <span class="toggle-desc">${escText('Добавим аккуратный слой чата с нужными отступами.')}</span>
                </span>
                <span class="switch">
                  <input type="checkbox" id="toggle-want-chat" ${plan.want_chat_overlay ? 'checked' : ''}>
                  <span class="switch-track"></span>
                </span>
              </label>

              ${plan.want_chat_overlay ? `
                <div class="sub-panel">
                  <div class="field">
                    <div class="field-label">${escText('Где расположить чат')}</div>
                    <div class="pill-row">
                      ${catalog.options.chat_position.map((pos) => `
                        <button
                          type="button"
                          class="pill-btn ${plan.chat_position === pos.id ? 'is-selected' : ''}"
                          data-plan-field="chat_position"
                          data-plan-value="${esc(pos.id)}"
                        >
                          ${escText(pos.label)}
                        </button>
                      `).join('')}
                    </div>
                  </div>

                  <div class="field">
                    <label class="field-label" for="chat-widget-url">${escText('Ссылка на виджет чата (необязательно)')}</label>
                    <input
                      id="chat-widget-url"
                      type="url"
                      class="text-input"
                      placeholder="https://..."
                      value="${esc(plan.chat_widget_url || '')}"
                    >
                    <p class="field-hint">${escText('Можно оставить пустым и вставить позже из кабинета Echo или платформы.')}</p>
                  </div>

                  ${Number(hw.monitors_count) === 1 ? `
                    <div class="callout callout-info">
                      <span class="callout-icon">${ICONS.monitor}</span>
                      <div>
                        <div class="callout-title">${escText('Подсказка для 1 монитора')}</div>
                        <div>${escText('Чат на экране видят зрители, а чтобы читать его самому во время игры, в инструкции покажем удобный вариант через телефон или компактное окно поверх экрана.')}</div>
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
                  <h3 class="card-title">${escHead('Камера, звук и заставки')}</h3>
                  <p class="card-subtitle">${escText('Тонкие штрихи, которые делают трансляцию аккуратной с первого включения.')}</p>
                </div>
              </div>
            </div>

            <div class="stack">
              ${hasCamera ? `
                <div class="field">
                  <div class="field-label">${escText('Форма рамки камеры')}</div>
                  <div class="choice-grid choice-grid-4">
                    ${catalog.options.camera_shape.map((sh) => `
                      <button
                        type="button"
                        class="choice-card ${plan.camera_shape === sh.id ? 'is-selected' : ''}"
                        data-plan-field="camera_shape"
                        data-plan-value="${esc(sh.id)}"
                      >
                        <span class="choice-card-title">${escText(sh.label)}</span>
                        <span class="choice-card-sub">${escText(sh.sub || '')}</span>
                      </button>
                    `).join('')}
                  </div>
                </div>

                <div class="field">
                  <div class="field-label">${escText('В какой угол ставить камеру в играх и фильмах')}</div>
                  <div class="pill-row">
                    ${catalog.options.camera_corner.map((cor) => `
                      <button
                        type="button"
                        class="pill-btn ${plan.camera_corner === cor.id ? 'is-selected' : ''}"
                        data-plan-field="camera_corner"
                        data-plan-value="${esc(cor.id)}"
                      >
                        ${escText(cor.label)}
                      </button>
                    `).join('')}
                  </div>
                </div>
              ` : `
                <div class="locked-info">
                  ${ICONS.info}
                  <span>${escText('На первом шаге выбрано «Нет камеры», поэтому сцены соберём без рамки вебки.')}</span>
                </div>
              `}

              <label class="toggle-row ${plan.separate_music_audio ? 'is-on' : ''}">
                <span class="toggle-copy">
                  <span class="toggle-title">${escText('Отдельная дорожка под музыку и браузер')}</span>
                  <span class="toggle-desc">${escText('Разделяет голос и звук браузера. Проще крутить громкость, нет лишнего эха и проблем с записями эфиров.')}</span>
                </span>
                <span class="switch">
                  <input type="checkbox" id="toggle-separate-music" ${plan.separate_music_audio ? 'checked' : ''}>
                  <span class="switch-track"></span>
                </span>
              </label>

              <div class="field">
                <div class="field-label">${escText('Стартовые и сервисные заставки')}</div>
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
            <span>${escText('Назад к форматам')}</span>
          </button>
          <button type="button" class="btn btn-primary btn-lg" id="preview-plan-btn" ${uiBusy ? 'disabled' : ''}>
            ${uiBusy ? `<span class="spinner" aria-hidden="true"></span><span>Собираем план профиля...</span>` : `<span>${escText('Собрать план моего профиля')}</span>${ICONS.arrowRight}`}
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
        data-screen-toggle="${esc(field)}"
        aria-pressed="${checked ? 'true' : 'false'}"
      >
        <span class="checkbox-box" aria-hidden="true">${ICONS.check}</span>
        <span>
          <span class="choice-card-title" style="display:block;">${escText(title)}</span>
          <span class="choice-card-sub" style="display:block; margin-top:2px;">${escText(sub)}</span>
        </span>
      </button>
    `;
  }

  function bindStep3Events() {
    const scrollHeroBtn = document.getElementById('step3-scroll-hero-btn');
    if (scrollHeroBtn) {
      scrollHeroBtn.addEventListener('click', () => {
        setPreviewScene('game');
        const heroEl = document.getElementById('hero-stage');
        if (heroEl) heroEl.scrollIntoView({ behavior: isMotionEnabled() ? 'smooth' : 'auto', block: 'start' });
      });
    }

    const channelInput = document.getElementById('channel-name-input');
    if (channelInput) {
      channelInput.addEventListener('input', (e) => {
        state.stream_plan.channel_name = e.target.value;
        state.preview = null;
        saveState();
        updateLiveMonitor();
        const miniNick = document.getElementById('step3-mini-nick');
        if (miniNick) miniNick.textContent = getPreviewChannelName();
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
      if (state.step === 4) scrollToConsole();
    }
  }

  /* ==========================================================================
     Step 4: Preview Plan & Calm Checkout (1 490 ₽)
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
          <div class="step-counter">
            <span>04 / 05</span>
            <span class="step-counter-label">Проверка и\u00A0оплата</span>
          </div>
          <h2 class="step-title">${escHead(`Твой готовый профиль OBS и оплата ${formatRub(price)}`)}</h2>
          <p class="step-lead">${escText('Проверь состав профиля, сцен и файлов в архиве для канала')} <strong>${esc(sanitizeStreamPlan(state.stream_plan).channel_name)}</strong>. ${escText('После оплаты архив и инструкция откроются сразу.')}</p>
        </div>

        <div class="checkout-layout">
          <div class="stack">
            <div class="card">
              <div class="card-header">
                <div class="card-title-wrap">
                  <span class="card-icon">${ICONS.cpu}</span>
                  <div>
                    <h3 class="card-title">${escHead('Технические параметры профиля')}</h3>
                    <p class="card-subtitle">${escText('Эти значения будут прописаны в basic.ini и streamEncoder.json автоматически.')}</p>
                  </div>
                </div>
              </div>
              <div class="stats-strip" style="margin-top: 0;">
                <div class="stat-box">
                  <div class="stat-label">Кодировщик</div>
                  <div class="stat-val">${esc(enc.human_name || enc.obs_encoder_id || 'Авто')}</div>
                </div>
                <div class="stat-box">
                  <div class="stat-label">Видео</div>
                  <div class="stat-val">${esc(enc.resolution || '1920x1080')} / ${esc(enc.fps || 60)}\u00A0FPS</div>
                </div>
                <div class="stat-box">
                  <div class="stat-label">Битрейт</div>
                  <div class="stat-val">${esc(enc.bitrate_kbps || 4500)}\u00A0кбит/с</div>
                  <div class="stat-sub">${esc(enc.rate_control || 'CBR')}</div>
                </div>
                <div class="stat-box">
                  <div class="stat-label">Аудио</div>
                  <div class="stat-val">${esc(enc.audio_bitrate_kbps || 160)}\u00A0кбит/с</div>
                </div>
              </div>
            </div>

            <div class="card">
              <div class="card-header">
                <div class="card-title-wrap">
                  <span class="card-icon">${ICONS.layers}</span>
                  <div>
                    <h3 class="card-title">${escHead(`Сцены в твоём профиле (${scenes.length})`)}</h3>
                    <p class="card-subtitle">${escText('Каждая сцена уже собрана по слоям: захват, звук, виджеты и камера.')}</p>
                  </div>
                </div>
              </div>

              <div class="scenes-list">
                ${scenes.map((sc) => {
                  const scSources = Array.isArray(sc.sources) ? sc.sources : [];
                  return `
                    <div class="scene-item">
                      <div class="scene-item-head">
                        <span class="scene-name">${escText(sc.name || sc.title || 'Сцена')}</span>
                        ${sc.hotkey ? `<span class="keycap">${esc(sc.hotkey)}</span>` : ''}
                      </div>
                      <div class="sources-tags">
                        ${scSources.map((src) => {
                          const label = typeof src === 'string'
                            ? src
                            : (src.name || src.title || src.label || src.type || 'Источник');
                          const tip = typeof src === 'object' && src ? (src.note || src.detail || '') : '';
                          return `<span class="source-tag"${tip ? ` title="${esc(tip)}"` : ''}>${escText(label)}</span>`;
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
                      <h3 class="card-title">${escHead('Фильтры микрофона')}</h3>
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
                          <span class="list-item-title">${escText(title)}</span>
                          ${sub ? `<span class="list-item-sub">${escText(sub)}</span>` : ''}
                        </div>
                      </li>
                    `;
                  }).join('') : `<li><span class="list-item-sub">${escText('Стандартная настройка громкости микрофона')}</span></li>`}
                </ul>
              </div>

              <div class="card">
                <div class="card-header">
                  <div class="card-title-wrap">
                    <span class="card-icon">${ICONS.keyboard}</span>
                    <div>
                      <h3 class="card-title">${escHead('Горячие клавиши')}</h3>
                    </div>
                  </div>
                </div>
                <ul class="clean-list">
                  ${hotkeys.length > 0 ? hotkeys.map((hk) => `
                    <li>
                      <span class="list-item-title">${escText(hk.label)}</span>
                      ${hk.keys ? `<span class="keycap">${esc(hk.keys)}</span>` : ''}
                    </li>
                  `).join('') : `<li><span class="list-item-sub">${escText('Быстрое переключение сцен настроено в коллекции')}</span></li>`}
                </ul>
              </div>
            </div>

            <div class="card">
              <div class="card-header">
                <div class="card-title-wrap">
                  <span class="card-icon">${ICONS.package}</span>
                  <div>
                    <h3 class="card-title">${escHead('Что внутри ZIP-архива')}</h3>
                    <p class="card-subtitle">${escText('Профиль OBS, коллекция сцен, маски камеры, заставки и твоя персональная инструкция.')}</p>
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
                  <div class="file-chip" title="${esc(f.path)}">
                    ${ICONS.file}
                    <div style="min-width:0;">
                      <div class="file-chip-path">${esc(f.path)}</div>
                      ${f.desc ? `<div class="list-item-sub">${escText(f.desc)}</div>` : ''}
                    </div>
                  </div>
                `).join('')}
              </div>
            </div>
          </div>

          <aside class="checkout-sticky">
            <div class="card card-elevated">
              <span class="badge badge-violet">${escText('Готово к сборке')}</span>
              <div class="price-row">
                <span class="price-amount">${formatRub(price)}</span>
                <span class="price-term">${escText('разово, без подписок')}</span>
              </div>

              <ul class="benefit-list">
                <li>
                  <span class="benefit-icon">${ICONS.check}</span>
                  <span>${escText('Готовый профиль и сцены OBS под твою систему')}</span>
                </li>
                <li>
                  <span class="benefit-icon">${ICONS.check}</span>
                  <span>${escText('Настроенная цепочка фильтров для твоего микрофона')}</span>
                </li>
                <li>
                  <span class="benefit-icon">${ICONS.check}</span>
                  <span>${escText('Маски камеры и стартовые заставки в комплекте')}</span>
                </li>
                <li>
                  <span class="benefit-icon">${ICONS.check}</span>
                  <span>${escText('Персональная инструкция с чек-листом перед эфиром')}</span>
                </li>
              </ul>

              <div class="field">
                <label class="field-label" for="customer-email-input">${escText('Почта для чека (необязательно)')}</label>
                <input
                  id="customer-email-input"
                  type="email"
                  class="text-input"
                  placeholder="name@example.com"
                  value="${esc(state.customer_email || '')}"
                >
              </div>

              ${paymentMode === 'demo' ? `
                <div class="demo-badge-box">
                  <div class="demo-badge-title">Демо-режим оплаты</div>
                  <p class="demo-badge-text">${escText('Оплата проходит тестово без списания денег. Подключение Platega (СБП и карты) запланировано на следующий этап.')}</p>
                </div>
              ` : ''}

              <button
                type="button"
                class="btn btn-primary btn-lg btn-block"
                id="checkout-pay-btn"
                ${uiBusy ? 'disabled' : ''}
              >
                ${uiBusy
                  ? `<span class="spinner" aria-hidden="true"></span><span>Оформляем и\u00A0собираем архив...</span>`
                  : `<span>${escText(`Оплатить ${formatRub(price)} и получить профиль`)}</span>`}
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
      if (state.step === 5) scrollToConsole();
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
          <div class="step-counter">
            <span>05 / 05</span>
            <span class="step-counter-label">Архив и\u00A0инструкция</span>
          </div>
          <h2 class="step-title">${escHead('Профиль готов! Забирай и запускай стрим')}</h2>
          <p class="step-lead">${escText('Архив собран под твой компьютер и выбранные форматы. Скачай файлы и открой инструкцию в соседней вкладке.')}</p>
        </div>

        <div class="stack">
          <div class="card card-success">
            <div class="success-header">
              <span class="success-icon">${ICONS.checkCircle}</span>
              <div>
                <h3 class="card-title" style="font-size: 20px;">${escHead('Заказ оплачен, архив готов к скачиванию')}</h3>
                <div class="order-meta">
                  <span class="mono-pill">Заказ #${esc(order.order_id)}</span>
                  <span class="mono-pill">${esc(order.filename)}</span>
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
                    : `${ICONS.download}<span>${escText('Скачать архив для OBS (.zip)')}</span>`}
                </button>
              ` : `
                <a
                  href="${esc(resolveRelativeUrl(order.download_url))}"
                  download="${esc(order.filename)}"
                  class="btn btn-primary btn-lg"
                  id="download-zip-btn"
                >
                  ${ICONS.download}
                  <span>${escText('Скачать архив для OBS (.zip)')}</span>
                </a>
              `}

              <a
                href="${esc(guideHref)}"
                target="_blank"
                rel="noopener"
                class="btn btn-secondary btn-lg"
                id="open-guide-btn"
              >
                <span>${escText('Открыть инструкцию в новой вкладке')}</span>
                ${ICONS.external}
              </a>
            </div>
          </div>

          ${showEchoReminder ? `
            <div class="echo-card">
              <div class="echo-head">
                <h3 class="echo-title">${escHead('Остался шаг для донатов: зарегистрируйся в Echo')}</h3>
                <span class="badge badge-violet">Напоминание</span>
              </div>
              <p class="echo-copy">
                ${escText('Ты включил донаты, но аккаунта ещё нет. Зарегистрируйся в Echo, скопируй ссылку на виджет алертов и вставь её в готовый слой донатов в OBS (подробный шаг уже есть в твоей инструкции).')}
              </p>
              <div class="echo-actions">
                <a
                  href="${esc(echoUrl)}"
                  target="_blank"
                  rel="noopener"
                  class="btn btn-violet btn-sm"
                  id="echo-ref-link-step5"
                >
                  <span>${escText('Зарегистрироваться в Echo')}</span>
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
                  <h3 class="card-title">${escHead('Быстрый старт за 4 шага')}</h3>
                  <p class="card-subtitle">${escText('Полная версия с разбором под твою систему лежит внутри архива (ИНСТРУКЦИЯ.html).')}</p>
                </div>
              </div>
            </div>

            <div class="quickstart-grid">
              <div class="qs-item">
                <span class="qs-num">1</span>
                <div>
                  <h4 class="qs-title">${escHead('Распакуй архив в постоянную папку')}</h4>
                  <p class="qs-text">${escText('Перенеси файлы из ZIP, например, в «Документы/OBS_Setup». Папку не удаляй: OBS берёт оттуда маски камеры и заставки.')}</p>
                </div>
              </div>

              <div class="qs-item">
                <span class="qs-num">2</span>
                <div>
                  <h4 class="qs-title">${escHead('Импортируй профиль и сцены')}</h4>
                  <p class="qs-text">${escText('В OBS Studio открой «Профиль -> Импорт» (папка profile) и «Коллекция сцен -> Импорт» (файл JSON из scenes).')}</p>
                </div>
              </div>

              <div class="qs-item">
                <span class="qs-num">3</span>
                <div>
                  <h4 class="qs-title">${escHead('Выбери устройства и ключ канала')}</h4>
                  <p class="qs-text">${escText('Укажи свой микрофон и камеру в свойствах источников, затем вставь ключ трансляции в «Настройки -> Трансляция».')}</p>
                </div>
              </div>

              <div class="qs-item">
                <span class="qs-num">4</span>
                <div>
                  <h4 class="qs-title">${escHead('Сделай 3-минутный тест')}</h4>
                  <p class="qs-text">${escText('Запиши короткий ролик на 20 секунд, послушай голос и проверь переключение сцен по горячим клавишам.')}</p>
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
            <span>${escText('Собрать ещё один профиль')}</span>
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
        scrollToConsole();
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
    updateLiveMonitor();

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
    syncMotionButton();
    renderLiveChat();
    bindHeroEvents();
    restartMonitorTimers();

    if (brandLinkEl) {
      brandLinkEl.addEventListener('click', (e) => {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: isMotionEnabled() ? 'smooth' : 'auto' });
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
