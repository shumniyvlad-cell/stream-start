"""Personalized offline setup guide generator (ИНСТРУКЦИЯ.html and ИНСТРУКЦИЯ.txt)."""

from __future__ import annotations

import html
import re
from typing import Any

from .catalog import (
    CAMERA_BY_ID,
    MIC_BY_ID,
    OS_BY_ID,
    PLATFORMS_BY_ID,
    normalize_env_cfg,
    normalize_hardware,
    normalize_stream_plan,
    safe_slug,
)

BRAND_MARK_SVG = (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" fill="none" '
    'width="36" height="36" aria-hidden="true">'
    '<path d="M9 5H33V23L27 29H19L15 33V29H9V5Z" fill="#9146FF"/>'
    '<path d="M5 3H29V21L23 27H15L11 31V27H5V3Z" fill="#0B0C10" stroke="#262A36" stroke-width="1.5"/>'
    '<path d="M13.5 9.5L23.5 15L13.5 20.5V16.6L17.4 15L13.5 13.4V9.5Z" fill="#53FC18"/>'
    '<circle cx="24.5" cy="7.5" r="2.6" fill="#FF2E54"/>'
    "</svg>"
)

FAVICON_DATA_URI = (
    "data:image/svg+xml,"
    "%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20viewBox='0%200%2036%2036'%20fill='none'%3E"
    "%3Cpath%20d='M9%205H33V23L27%2029H19L15%2033V29H9V5Z'%20fill='%239146FF'/%3E"
    "%3Cpath%20d='M5%203H29V21L23%2027H15L11%2031V27H5V3Z'%20fill='%230B0C10'%20stroke='%23262A36'%20stroke-width='1.5'/%3E"
    "%3Cpath%20d='M13.5%209.5L23.5%2015L13.5%2020.5V16.6L17.4%2015L13.5%2013.4V9.5Z'%20fill='%2353FC18'/%3E"
    "%3Ccircle%20cx='24.5'%20cy='7.5'%20r='2.6'%20fill='%23FF2E54'/%3E"
    "%3C/svg%3E"
)

_RU_SHORT_WORDS_RE = re.compile(
    r"(^|[\s(«\"])"
    r"(в|во|к|ко|с|со|у|о|об|от|до|за|из|на|по|но|и|а|не|ни|да|то|я|ты|он|мы|вы|"
    r"для|без|про|при|над|под|как|что|или|нет|уже|все|всё|это|так)"
    r" (?=\S)",
    flags=re.IGNORECASE,
)
_RU_PARTICLE_BEFORE_RE = re.compile(r"(\S) (же|бы|ли)(?=[\s.,!?:;»\")\]]|$)", flags=re.IGNORECASE)
_NUM_UNIT_RE = re.compile(
    r"(\d) (FPS|кбит/с|Мбит/с|ГБ|дБ|₽|мин|минуты|минут|секунд|фильтра|шага|монитора|раз)\b"
)


def _typograph_ru(text: str) -> str:
    """Bind Russian short prepositions, particles, and numeric units with NBSP for clean wrapping."""
    if not text:
        return text
    out = text
    # Two passes handle consecutive short words like "и в OBS"
    nbsp = "\u00a0"
    for _ in range(2):
        out = _RU_SHORT_WORDS_RE.sub(r"\1\2" + nbsp, out)
    out = _RU_PARTICLE_BEFORE_RE.sub(r"\1" + nbsp + r"\2", out)
    out = _NUM_UNIT_RE.sub(r"\1" + nbsp + r"\2", out)
    return out


def _os_steps(hw: dict[str, Any]) -> tuple[str, list[str]]:
    os_val = hw["os"]
    if os_val == "macos_apple_silicon":
        return (
            "Подготовка macOS (Apple Silicon)",
            [
                "Скачай OBS Studio 30+ с официального сайта obsproject.com (версия Apple Silicon / arm64) и перетащи в папку «Программы».",
                "Запусти OBS первый раз и сразу открой «Системные настройки -> Конфиденциальность и безопасность».",
                "Включи тумблер для OBS в трёх разделах: «Запись экрана и системного аудио», «Камера» и «Микрофон».",
                "Перезапусти OBS после выдачи разрешений, чтобы система подхватила захват экрана и звука.",
            ],
        )
    if os_val == "macos_intel":
        return (
            "Подготовка macOS (Intel)",
            [
                "Скачай OBS Studio 30+ с obsproject.com (версия Intel / x86_64) и установи в папку «Программы».",
                "Открой «Системные настройки -> Конфиденциальность и безопасность» и выдай OBS доступ к разделам «Запись экрана», «Камера» и «Микрофон».",
                "Перезапусти OBS, чтобы разрешения заработали.",
            ],
        )
    if os_val == "windows":
        return (
            "Подготовка Windows 10 / 11",
            [
                "Скачай и установи OBS Studio 30+ с официального сайта obsproject.com.",
                "Открой «Параметры Windows -> Игры -> Игровой режим» и убедись, что Игровой режим включён.",
                "Нажми правой кнопкой по ярлыку OBS Studio -> «Свойства -> Совместимость» -> поставь галочку «Запускать эту программу от имени администратора». Так игры будут отдавать приоритет захвату видео без рывков.",
            ],
        )
    return (
        "Подготовка Linux",
        [
            "Установи OBS Studio 30+ (рекомендуем официальный Flatpak с Flathub или свежий пакет дистрибутива с поддержкой PipeWire).",
            "При первом выборе сцены с экраном или игрой подтверди доступ к экрану в системном окне PipeWire / xdg-desktop-portal.",
        ],
    )


def _camera_steps(hw: dict[str, Any], plan: dict[str, Any]) -> list[str]:
    cam = hw["camera_type"]
    if cam == "none":
        return [
            "Профиль собран без слоя камеры. Если позже подключишь вебку, просто добавь источник камеры в нужную сцену.",
        ]

    cam_label = CAMERA_BY_ID[cam]["label"]
    steps = [
        f"В списке «Источники» сделай двойной клик по «Камера ({cam_label})» и выбери своё устройство в выпадающем списке.",
    ]
    if cam == "iphone_continuity":
        if hw["os"].startswith("macos"):
            steps.append(
                "Для iPhone (Continuity Camera): убедись, что на Mac и iPhone один Apple ID, включены Wi-Fi и Bluetooth, "
                "и положи телефон в держатель экраном от себя. Он появится в списке камер OBS сам."
            )
        else:
            steps.append(
                "Для iPhone на этой ОС установи бесплатное приложение Camo или DroidCam на телефон и компьютер, "
                "затем выбери виртуальную камеру Camo / DroidCam в свойствах слоя камеры."
            )
    elif cam == "dslr_capture":
        steps.append(
            "Подключи фотоаппарат через карту захвата HDMI, выключи на камере отображение служебных иконок (Clean HDMI) "
            "и выбери карту захвата в списке устройств."
        )

    if plan["camera_shape"] == "chromakey":
        steps.append(
            "На камеру уже добавлен фильтр «Хромакей (зелёный фон)». Поставь ровный свет на зелёный фон без резких теней "
            "и при желании подправь ползунок «Сходство» в фильтрах слоя."
        )
    elif plan["camera_shape"] in ("rounded", "circle"):
        mask_file = "cam_mask_rounded.png" if plan["camera_shape"] == "rounded" else "cam_mask_circle.png"
        steps.append(
            f"Маска формы камеры ({mask_file}) уже привязана в фильтрах слоя. После выбора папки assets края станут аккуратными."
        )
    return steps


def _monitor_steps(hw: dict[str, Any], plan: dict[str, Any]) -> list[str]:
    if hw["monitors_count"] == 1:
        tips = [
            "У тебя один монитор: самый удобный способ читать чат зрителей без сворачивания игры, открыть чат на телефоне и поставить его под экраном.",
            "В играх выбирай режим «Окно без рамки» (Borderless Windowed), чтобы переключение сцен горячими клавишами работало мгновенно.",
        ]
        if plan["want_chat_overlay"]:
            tips.append(
                "Слой «Чат на экране» уже добавлен в сцены, зрители будут видеть сообщения прямо в эфире."
            )
        return tips
    return [
        f"У тебя {hw['monitors_count']} монитора: держи игру, фильм или рабочее окно на основном экране.",
        "На второй экран перетащи окно OBS, чат зрителей и ленту донатов, так всё будет перед глазами во время эфира.",
    ]


def generate_guide(
    hardware: dict[str, Any],
    stream_plan: dict[str, Any],
    env_cfg: dict[str, Any] | None,
    *,
    profile_name: str,
    scene_filename: str,
    collection_name: str,
    encoder: dict[str, Any],
    mic_filters: list[dict[str, Any]],
    scenes_meta: list[dict[str, Any]],
    hotkeys: list[dict[str, str]],
    has_assets: bool,
) -> tuple[str, str]:
    """Generate personalized standalone ИНСТРУКЦИЯ.html and plain-text ИНСТРУКЦИЯ.txt."""
    hw = normalize_hardware(hardware)
    plan = normalize_stream_plan(stream_plan)
    cfg = normalize_env_cfg(env_cfg)

    channel = plan["channel_name"]
    safe_channel = safe_slug(channel, fallback="MyStream")
    plat = PLATFORMS_BY_ID[plan["platform"]]
    os_label = OS_BY_ID[hw["os"]]["label"]
    mic_label = MIC_BY_ID[hw["mic_type"]]["label"]
    echo_ref_url = cfg["echo_ref_url"]

    os_title, os_step_list = _os_steps(hw)
    cam_step_list = _camera_steps(hw, plan)
    monitor_step_list = _monitor_steps(hw, plan)

    esc = lambda s: html.escape(str(s), quote=True)
    esc_ru = lambda s: html.escape(_typograph_ru(str(s)), quote=True)

    # Checklist items built dynamically with unique IDs
    check_counter = 0

    def next_chk(text_html: str) -> str:
        nonlocal check_counter
        check_counter += 1
        cid = f"step_{safe_channel}_{check_counter}"
        return (
            f'<label class="chk-row" for="{esc(cid)}">'
            f'<input type="checkbox" id="{esc(cid)}" data-chk="{esc(cid)}">'
            f'<span class="chk-box" aria-hidden="true"></span>'
            f'<span class="chk-text">{text_html}</span>'
            f"</label>"
        )

    # Section 1: OS setup
    os_html = "\n".join(next_chk(esc_ru(item)) for item in os_step_list)

    # Section 2: Import profile & scenes
    import_items = [
        esc_ru(
            f"Распакуй весь архив в постоянную папку (например, в «Документы / OBS_{safe_channel}») "
            "и потом её не удаляй, внутри лежат маски и заставки."
        ),
        (
            f'{esc_ru("В верхнем меню OBS открой «Профиль -> Импорт», выбери папку")} '
            f'<code>profile/{esc(profile_name)}</code> {esc_ru("и нажми «Открыть».")}'
        ),
        (
            f'{esc_ru("Выбери профиль в меню: «Профиль ->")} '
            f'<strong>{esc(profile_name)}</strong>».'
        ),
        (
            f'{esc_ru("Открой «Коллекция сцен -> Импорт», укажи файл")} '
            f'<code>{esc(scene_filename)}</code> {esc_ru("и нажми «Импорт».")}'
        ),
        (
            f'{esc_ru("Включи её через меню «Коллекция сцен ->")} '
            f'<strong>{esc(collection_name)}</strong>».'
        ),
    ]
    if has_assets:
        import_items.append(
            f'{esc_ru("Если OBS покажет окно «Отсутствующие файлы», нажми «Поиск каталога» и выбери папку")} '
            f'<code>assets</code> {esc_ru("из распакованного архива. Все заставки и маски подтянутся одним кликом.")}'
        )
    import_html = "\n".join(next_chk(item) for item in import_items)

    # Section 3: Audio & Camera
    media_items = [
        esc_ru(
            f"Микрофон ({mic_label}): в блоке «Микшер аудио» нажми на три точки у «Микрофон» -> «Свойства» "
            "и выбери своё устройство. Все 4 фильтра (шумодав RNNoise, гейт, компрессор и лимитер) уже включены."
        ),
    ]
    for c_step in cam_step_list:
        media_items.append(esc_ru(c_step))
    if plan["separate_music_audio"]:
        if hw["os"].startswith("macos"):
            media_items.append(
                esc_ru(
                    "Отдельная дорожка «Музыка и браузер»: дважды кликни по источнику и выбери приложение "
                    "(Spotify, браузер или Яндекс Музыку). При разговоре музыка автоматически приглушается."
                )
            )
        elif hw["os"] == "windows":
            media_items.append(
                esc_ru(
                    "Отдельная дорожка «Музыка и браузер»: дважды кликни по источнику «Музыка и браузер (отдельная дорожка)» "
                    "и выбери окно браузера или плеера. Звук идёт на дорожку эфира (1), а на Twitch VOD (дорожка 2) музыка не попадёт."
                )
            )
        else:
            media_items.append(
                esc_ru(
                    "Отдельная дорожка «Музыка и браузер»: проверь громкость в микшере, на дорожке уже стоят "
                    "лимитер и приглушение под голос."
                )
            )
    media_html = "\n".join(next_chk(item) for item in media_items)

    # Section 4: Platform & Stream Key
    plat_items: list[str] = []
    if not plan["has_platform_account"]:
        plat_items.append(
            f'{esc_ru("Зарегистрируй канал на")} <strong>{esc(plat["name"])}</strong>: '
            f'<a href="{esc(plat["register_url"])}" target="_blank" rel="noopener">{esc(plat["register_url"])}</a>. '
            f'{esc_ru(plat["beginner_note"])}'
        )
    else:
        plat_items.append(
            f'{esc_ru("Открой кабинет")} <strong>{esc(plat["name"])}</strong>: '
            f'<a href="{esc(plat["stream_key_url"])}" target="_blank" rel="noopener">{esc(plat["stream_key_url"])}</a>.'
        )
    plat_items.append(
        f'{esc_ru("Скопируй ключ потока по пути:")} <strong>{esc_ru(plat["stream_key_path"])}</strong>.'
    )
    plat_items.append(
        esc_ru(
            "В OBS открой «Настройки -> Трансляция», вставь ключ в поле «Ключ потока» (сервер уже выбран) и нажми «OK»."
        )
    )
    plat_html = "\n".join(next_chk(item) for item in plat_items)

    # Section 5: Donations (optional)
    donations_section_html = ""
    donations_txt_lines: list[str] = []
    if plan["want_donations"] and plan["donation_service"] != "none":
        svc_name = "Echo" if plan["donation_service"] == "echo" else "DonationAlerts"
        don_items: list[str] = []
        echo_cta_html = ""
        if plan["donation_service"] == "echo":
            echo_cta_html = (
                '<div class="echo-card">'
                f'<div class="echo-title">{esc_ru("Донаты через Echo (echoplay.ru)")}</div>'
                f'<p class="echo-desc">{esc_ru("Удобный вывод на российские карты и СБП, готовые алерты и простая привязка к OBS.")}</p>'
                f'<a class="btn-echo" href="{esc(echo_ref_url)}" target="_blank" rel="noopener">{esc_ru("Открыть Echo и зарегистрироваться")}</a>'
                f'<div class="echo-url">{esc_ru("Прямая ссылка:")} <a href="{esc(echo_ref_url)}" target="_blank" rel="noopener">{esc(echo_ref_url)}</a></div>'
                "</div>"
            )
            donations_txt_lines.append(f"Регистрация и кабинет Echo: {echo_ref_url}")

        if plan["donation_widget_url"]:
            don_items.append(
                esc_ru(
                    f"Твоя ссылка на виджет алертов ({svc_name}) уже вшита в слой «Донаты ({svc_name})». "
                    "Остаётся нажать «Тестовое оповещение» в кабинете и проверить, что звук и картинка появились в OBS."
                )
            )
            donations_txt_lines.append(
                f"Ссылка на виджет алертов уже вставлена в слой «Донаты ({svc_name})»: {plan['donation_widget_url']}"
            )
        else:
            don_items.append(
                esc_ru(
                    f"Зайди в кабинет {svc_name}, открой раздел «Виджеты -> Оповещения» и скопируй ссылку для OBS."
                )
            )
            don_items.append(
                esc_ru(
                    f"В OBS сделай двойной клик по слою «Донаты ({svc_name})», вставь ссылку в поле URL и нажми «OK»."
                )
            )
            don_items.append(esc_ru("Отправь тестовый донат из кабинета и проверь громкость оповещения в наушниках."))
            donations_txt_lines.extend([
                f"1. Зайди в кабинет {svc_name}, открой раздел «Виджеты -> Оповещения» и скопируй ссылку для OBS.",
                f"2. В OBS дважды кликни по слою «Донаты ({svc_name})», вставь ссылку в поле URL и нажми OK.",
                "3. Отправь тестовый донат и проверь звук в наушниках.",
            ])
        don_html = "\n".join(next_chk(item) for item in don_items)
        donations_section_html = (
            '<section class="card">'
            '<div class="card-head"><span class="step-badge">05</span>'
            f'<h2>{esc_ru(f"Шаг 5. Подключение донатов ({svc_name})")}</h2></div>'
            f"{echo_cta_html}"
            f'<div class="checklist">{don_html}</div>'
            "</section>"
        )

    # Section 6: Chat & Monitors
    chat_monitor_items: list[str] = []
    if plan["want_chat_overlay"]:
        if plan["chat_widget_url"]:
            chat_monitor_items.append(
                esc_ru(
                    "Ссылка на виджет чата уже вставлена в слой «Чат на экране». Напиши тестовое сообщение "
                    "в чат своего канала и проверь отображение."
                )
            )
        else:
            chat_monitor_items.append(
                esc_ru(
                    "Слой «Чат на экране» уже расположен и оформлен. Возьми ссылку на чат-виджет в кабинете Echo / платформы, "
                    "дважды кликни по слою «Чат на экране» в OBS и вставь URL."
                )
            )
    for m_tip in monitor_step_list:
        chat_monitor_items.append(esc_ru(m_tip))
    chat_monitor_html = "\n".join(next_chk(item) for item in chat_monitor_items)

    # Section 7: 3-minute pre-stream test
    test_items = [
        "Нажми «Начать запись» в OBS на 30 секунд: поговори в микрофон, попереключай сцены, открой игру или видео.",
        "Останови запись и посмотри готовый файл: слышно ли голос чётко поверх игры/музыки, нет ли эха и лишнего шума.",
        "Посмотри на нижнюю панель OBS: нагрузка на ЦП должна быть спокойной, а «Пропущено кадров» на отметке 0 (0.0%).",
        "Проверь, что горячие клавиши переключения сцен и выключения микрофона срабатывают.",
        "Готово: включай сцену старта и жми «Начать трансляцию».",
    ]
    test_html = "\n".join(next_chk(esc_ru(item)) for item in test_items)

    # Hotkeys rows
    hk_rows_html = "\n".join(
        f"<tr><td>{esc_ru(h['action'])}</td><td><code>{esc(h['keys'])}</code></td></tr>"
        for h in hotkeys
    )

    # Scenes summary list
    scenes_html = "\n".join(
        f"<li><strong>{esc_ru(s['name'])}</strong>: "
        + ", ".join(esc_ru(src["name"]) for src in s["sources"])
        + "</li>"
        for s in scenes_meta
    )

    # Mic filters list
    mic_filters_html = "\n".join(
        f"<li><strong>{esc_ru(f['name'])}</strong>: {esc_ru(f['summary'])}</li>"
        for f in mic_filters
    )

    step_chat_num = 6 if donations_section_html else 5
    step_hk_num = step_chat_num + 1
    step_test_num = step_hk_num + 1

    res_label = "1080p" if encoder["resolution"] == "1920x1080" else "720p"
    video_summary = _typograph_ru(f"{res_label} {int(encoder['fps'])} FPS, {int(encoder['bitrate_kbps'])} кбит/с")

    html_doc = f"""<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" type="image/svg+xml" href="{FAVICON_DATA_URI}">
<title>Инструкция OBS: {esc(channel)}</title>
<style>
  :root {{
    --bg: #07080B;
    --surface: #101218;
    --surface-2: #161922;
    --border: rgba(255, 255, 255, 0.09);
    --border-strong: rgba(255, 255, 255, 0.16);
    --text: #F2F4F8;
    --muted: #9BA3B4;
    --lime: #53FC18;
    --ink-on-lime: #07080B;
    --violet: #9146FF;
    --cyan: #29D9FF;
    --live: #FF2E54;
  }}
  * {{ box-sizing: border-box; }}
  body {{
    margin: 0;
    padding: 28px 16px 64px;
    background: var(--bg);
    color: var(--text);
    font-family: "Golos Text", -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, Arial, sans-serif;
    line-height: 1.55;
    -webkit-font-smoothing: antialiased;
  }}
  .wrap {{ max-width: 880px; margin: 0 auto; }}
  .hero {{
    background: var(--surface);
    border: 1px solid var(--border);
    border-top: 2px solid var(--lime);
    border-radius: 16px;
    padding: 24px 26px;
    margin-bottom: 18px;
  }}
  .brand-row {{
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    margin-bottom: 14px;
  }}
  .brand-id {{
    display: inline-flex;
    align-items: center;
    gap: 10px;
  }}
  .brand-name {{
    font-weight: 700;
    font-size: 15px;
    color: var(--text);
    letter-spacing: -0.01em;
  }}
  .live-pill {{
    display: inline-flex;
    align-items: center;
    gap: 7px;
    padding: 5px 11px;
    border-radius: 999px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    font-size: 13px;
    font-weight: 600;
    color: var(--text);
  }}
  .live-dot {{
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--live);
    display: inline-block;
  }}
  h1, h2 {{
    font-family: "Oswald", "Golos Text", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    text-wrap: balance;
    letter-spacing: -0.01em;
  }}
  h1 {{ margin: 0 0 10px; font-size: 32px; line-height: 1.15; font-weight: 700; }}
  h2 {{ margin: 0; font-size: 22px; line-height: 1.25; font-weight: 700; }}
  p {{ margin: 0 0 10px; color: var(--muted); text-wrap: pretty; }}
  .meta-grid {{
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(175px, 1fr));
    gap: 10px;
    margin-top: 16px;
  }}
  .meta-item {{
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 10px 12px;
  }}
  .meta-label {{ font-size: 12px; color: var(--muted); display: block; }}
  .meta-val {{
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 13px;
    font-weight: 700;
    color: var(--text);
    margin-top: 3px;
    display: block;
  }}
  .progress-wrap {{
    margin-top: 18px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    border-radius: 10px;
    padding: 12px 14px;
  }}
  .progress-top {{
    display: flex;
    justify-content: space-between;
    font-size: 13px;
    font-weight: 600;
    margin-bottom: 8px;
  }}
  #progress-label {{
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    color: var(--lime);
  }}
  .progress-bar {{
    height: 8px;
    background: var(--bg);
    border: 1px solid var(--border);
    border-radius: 999px;
    overflow: hidden;
  }}
  .progress-fill {{
    height: 100%;
    width: 0%;
    background: var(--lime);
    transition: width 0.2s ease;
  }}
  .card {{
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 16px;
    padding: 22px 24px;
    margin-bottom: 16px;
  }}
  .card-head {{
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 14px;
  }}
  .step-badge {{
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 32px;
    height: 28px;
    padding: 0 8px;
    border-radius: 8px;
    background: rgba(145, 70, 255, 0.16);
    border: 1px solid rgba(145, 70, 255, 0.5);
    color: #C79BFF;
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 13px;
    font-weight: 700;
    flex-shrink: 0;
  }}
  .checklist {{ display: flex; flex-direction: column; gap: 10px; }}
  .chk-row {{
    display: flex;
    align-items: flex-start;
    gap: 12px;
    padding: 11px 13px;
    border-radius: 10px;
    background: var(--surface-2);
    border: 1px solid var(--border);
    cursor: pointer;
    transition: border-color 0.15s ease;
  }}
  .chk-row:hover {{ border-color: rgba(145, 70, 255, 0.55); }}
  .chk-row input {{ position: absolute; opacity: 0; pointer-events: none; }}
  .chk-box {{
    width: 20px;
    height: 20px;
    min-width: 20px;
    margin-top: 2px;
    border-radius: 6px;
    border: 2px solid var(--muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    background: transparent;
  }}
  .chk-row input:checked + .chk-box {{
    background: var(--lime);
    border-color: var(--lime);
  }}
  .chk-row input:checked + .chk-box::after {{
    content: "";
    width: 5px;
    height: 10px;
    border: solid var(--ink-on-lime);
    border-width: 0 2.5px 2.5px 0;
    transform: rotate(45deg);
    margin-bottom: 2px;
  }}
  .chk-row input:checked ~ .chk-text {{
    color: var(--muted);
    text-decoration: line-through;
  }}
  .chk-text {{ font-size: 15px; color: var(--text); text-wrap: pretty; }}
  code {{
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-size: 13px;
    background: var(--bg);
    border: 1px solid var(--border-strong);
    color: var(--cyan);
    padding: 2px 6px;
    border-radius: 6px;
    white-space: nowrap;
  }}
  a {{ color: var(--cyan); text-decoration: none; }}
  a:hover {{ text-decoration: underline; }}
  .echo-card {{
    background: var(--surface-2);
    border: 1px solid rgba(145, 70, 255, 0.48);
    border-left: 3px solid var(--violet);
    border-radius: 12px;
    padding: 16px 18px;
    margin-bottom: 14px;
  }}
  .echo-title {{ font-weight: 700; font-size: 16px; margin-bottom: 6px; color: var(--text); }}
  .echo-desc {{ font-size: 14px; margin-bottom: 14px; color: var(--muted); text-wrap: pretty; }}
  .btn-echo {{
    display: inline-block;
    background: var(--lime);
    color: var(--ink-on-lime);
    font-weight: 700;
    font-size: 14px;
    padding: 11px 18px;
    border-radius: 10px;
    text-decoration: none;
  }}
  .btn-echo:hover {{ text-decoration: none; filter: brightness(0.93); }}
  .echo-url {{ margin-top: 10px; font-size: 13px; color: var(--muted); word-break: break-all; }}
  table {{ width: 100%; border-collapse: collapse; margin-top: 10px; }}
  th, td {{
    text-align: left;
    padding: 10px 12px;
    border-bottom: 1px solid var(--border);
    font-size: 14px;
  }}
  th {{ color: var(--muted); font-weight: 600; }}
  ul.plain {{ margin: 10px 0 0; padding-left: 20px; color: var(--muted); }}
  ul.plain li {{ margin-bottom: 6px; font-size: 14px; text-wrap: pretty; }}
  ul.plain strong {{ color: var(--text); }}
  .footer {{ text-align: center; color: var(--muted); font-size: 13px; margin-top: 24px; text-wrap: pretty; }}
  @media (max-width: 600px) {{
    body {{ padding: 16px 12px 48px; }}
    .hero, .card {{ padding: 18px 16px; }}
    h1 {{ font-size: 26px; }}
    h2 {{ font-size: 19px; }}
  }}
  @media print {{
    body {{ background: #fff; color: #111; padding: 0; }}
    .card, .hero {{ border-color: #ccc; background: #fff; break-inside: avoid; }}
    .chk-row, .meta-item, .echo-card {{ background: #f8f8f8; }}
    .chk-text, h1, h2, .meta-val, .brand-name {{ color: #111; }}
  }}
</style>
</head>
<body>
<div class="wrap">
  <header class="hero">
    <div class="brand-row">
      <div class="brand-id">
        {BRAND_MARK_SVG}
        <span class="brand-name">{esc_ru("OBS Старт: персональный гайд")}</span>
      </div>
      <span class="live-pill"><span class="live-dot" aria-hidden="true"></span><span>{esc(channel)}</span></span>
    </div>
    <h1>{esc_ru(f"Запуск стрима для канала {channel}")}</h1>
    <p>{esc_ru("Проходи шаги сверху вниз и отмечай галочками: прогресс сохраняется прямо в браузере, интернет для этой страницы не нужен.")}</p>
    <div class="meta-grid">
      <div class="meta-item"><span class="meta-label">Система</span><span class="meta-val">{esc(os_label)}</span></div>
      <div class="meta-item"><span class="meta-label">Площадка</span><span class="meta-val">{esc(plat["name"])}</span></div>
      <div class="meta-item"><span class="meta-label">Видео</span><span class="meta-val">{esc(video_summary)}</span></div>
      <div class="meta-item"><span class="meta-label">Кодировщик</span><span class="meta-val">{esc(encoder["human_name"])}</span></div>
    </div>
    <div class="progress-wrap">
      <div class="progress-top">
        <span>{esc_ru("Готовность к первому эфиру")}</span>
        <span id="progress-label">0 из 0</span>
      </div>
      <div class="progress-bar"><div class="progress-fill" id="progress-fill"></div></div>
    </div>
  </header>

  <section class="card">
    <div class="card-head"><span class="step-badge">01</span><h2>{esc_ru(f"Шаг 1. {os_title}")}</h2></div>
    <div class="checklist">{os_html}</div>
  </section>

  <section class="card">
    <div class="card-head"><span class="step-badge">02</span><h2>{esc_ru("Шаг 2. Импорт профиля и коллекции сцен в OBS")}</h2></div>
    <div class="checklist">{import_html}</div>
  </section>

  <section class="card">
    <div class="card-head"><span class="step-badge">03</span><h2>{esc_ru("Шаг 3. Микрофон, камера и звук")}</h2></div>
    <div class="checklist">{media_html}</div>
    <ul class="plain">{mic_filters_html}</ul>
  </section>

  <section class="card">
    <div class="card-head"><span class="step-badge">04</span><h2>{esc_ru(f"Шаг 4. Площадка и ключ потока ({plat['name']})")}</h2></div>
    <div class="checklist">{plat_html}</div>
  </section>

  {donations_section_html}

  <section class="card">
    <div class="card-head"><span class="step-badge">{step_chat_num:02d}</span><h2>{esc_ru(f"Шаг {step_chat_num}. Чат и работа с мониторами")}</h2></div>
    <div class="checklist">{chat_monitor_html}</div>
  </section>

  <section class="card">
    <div class="card-head"><span class="step-badge">{step_hk_num:02d}</span><h2>{esc_ru(f"Шаг {step_hk_num}. Сцены и горячие клавиши")}</h2></div>
    <ul class="plain">{scenes_html}</ul>
    <table>
      <thead><tr><th>Действие</th><th>Клавиши</th></tr></thead>
      <tbody>{hk_rows_html}</tbody>
    </table>
  </section>

  <section class="card">
    <div class="card-head"><span class="step-badge">{step_test_num:02d}</span><h2>{esc_ru(f"Шаг {step_test_num}. Тест на 3 минуты перед первым эфиром")}</h2></div>
    <div class="checklist">{test_html}</div>
  </section>

  <div class="footer">{esc_ru(f"Профиль {profile_name} и коллекция {collection_name} готовы к работе в OBS Studio 30+.")}</div>
</div>
<script>
(function() {{
  const KEY = "obs_guide_state_{esc(safe_channel)}";
  const inputs = Array.from(document.querySelectorAll('input[data-chk]'));
  const label = document.getElementById('progress-label');
  const fill = document.getElementById('progress-fill');
  let saved = {{}};
  try {{ saved = JSON.parse(localStorage.getItem(KEY) || '{{}}'); }} catch (e) {{}}
  function refresh() {{
    const done = inputs.filter(i => i.checked).length;
    const total = inputs.length || 1;
    label.textContent = done + " из " + total;
    fill.style.width = Math.round((done / total) * 100) + "%";
  }}
  inputs.forEach(input => {{
    if (saved[input.dataset.chk]) input.checked = true;
    input.addEventListener('change', () => {{
      saved[input.dataset.chk] = input.checked;
      try {{ localStorage.setItem(KEY, JSON.stringify(saved)); }} catch (e) {{}}
      refresh();
    }});
  }});
  refresh();
}})();
</script>
</body>
</html>
"""

    # Build plain-text companion guide (ИНСТРУКЦИЯ.txt)
    txt_lines: list[str] = [
        f"ПЕРСОНАЛЬНАЯ ИНСТРУКЦИЯ OBS STUDIO: {channel}",
        "=" * 64,
        f"Система: {os_label}",
        f"Площадка: {plat['name']}",
        f"Видео: {res_label} {int(encoder['fps'])} FPS, {int(encoder['bitrate_kbps'])} кбит/с (CBR)",
        f"Кодировщик: {encoder['human_name']} ({encoder['obs_encoder_id']})",
        f"Профиль OBS: profile/{profile_name}",
        f"Сцены OBS: {scene_filename}",
        "",
        f"ШАГ 1. {os_title.upper()}",
    ]
    for i, item in enumerate(os_step_list, 1):
        txt_lines.append(f"  {i}. {item}")

    txt_lines.extend([
        "",
        "ШАГ 2. ИМПОРТ ПРОФИЛЯ И СЦЕН В OBS",
        f"  1. Распакуй архив целиком в постоянную папку (например, Документы/OBS_{safe_channel}).",
        f"  2. В OBS открой: Профиль -> Импорт -> выбери папку profile/{profile_name}.",
        f"  3. Активируй профиль: Профиль -> {profile_name}.",
        f"  4. Открой: Коллекция сцен -> Импорт -> выбери файл {scene_filename}.",
        f"  5. Активируй коллекцию: Коллекция сцен -> {collection_name}.",
    ])
    if has_assets:
        txt_lines.append(
            "  6. Если OBS покажет «Отсутствующие файлы», нажми «Поиск каталога» и укажи папку assets."
        )

    txt_lines.extend([
        "",
        "ШАГ 3. МИКРОФОН И КАМЕРА",
        f"  - Микрофон ({mic_label}): Микшер аудио -> Микрофон -> Свойства -> выбери своё устройство.",
    ])
    for flt in mic_filters:
        txt_lines.append(f"    * {flt['name']}: {flt['summary']}")
    for c_step in cam_step_list:
        txt_lines.append(f"  - {c_step}")

    txt_lines.extend([
        "",
        f"ШАГ 4. ПЛОЩАДКА ({plat['name']}) И КЛЮЧ ПОТОКА",
        f"  - Регистрация / кабинет: {plat['register_url'] if not plan['has_platform_account'] else plat['stream_key_url']}",
        f"  - Где взять ключ: {plat['stream_key_path']}",
        "  - В OBS: Настройки -> Трансляция -> вставь Ключ потока -> OK.",
    ])

    if donations_txt_lines:
        txt_lines.append("")
        txt_lines.append("ШАГ 5. ДОНАТЫ")
        for line in donations_txt_lines:
            txt_lines.append(f"  - {line}")

    txt_lines.extend([
        "",
        f"ШАГ {step_chat_num}. ЧАТ И МОНИТОРЫ",
    ])
    if plan["want_chat_overlay"]:
        txt_lines.append("  - Слой «Чат на экране» уже добавлен в сцены. Вставь URL чат-виджета в свойствах слоя.")
    for tip in monitor_step_list:
        txt_lines.append(f"  - {tip}")

    txt_lines.extend([
        "",
        f"ШАГ {step_hk_num}. ГОРЯЧИЕ КЛАВИШИ",
    ])
    for hk in hotkeys:
        txt_lines.append(f"  - {hk['action']}: {hk['keys']}")

    txt_lines.extend([
        "",
        f"ШАГ {step_test_num}. ТЕСТ НА 3 МИНУТЫ ПЕРЕД ЭФИРОМ",
    ])
    for i, item in enumerate(test_items, 1):
        txt_lines.append(f"  [ ] {i}. {item}")
    txt_lines.append("")

    return html_doc, "\n".join(txt_lines)
