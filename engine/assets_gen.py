"""PNG asset generator for camera masks and minimal dark studio starter screens.

Uses Pillow when available for crisp antialiased shapes and Cyrillic typography,
with a zero-dependency pure-Python (zlib + struct) PNG fallback.
"""

from __future__ import annotations

import io
import os
import struct
import zlib
from typing import Any

from .catalog import normalize_hardware, normalize_stream_plan

try:
    from PIL import Image, ImageDraw, ImageFont  # type: ignore[import-not-found]

    HAS_PIL = True
except Exception:
    Image = None  # type: ignore[assignment]
    ImageDraw = None  # type: ignore[assignment]
    ImageFont = None  # type: ignore[assignment]
    HAS_PIL = False

_FONT_CANDIDATES = (
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "/usr/share/fonts/truetype/montserrat/Montserrat-Medium.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/truetype/noto/NotoSans-SemiCondensedSemiBold.ttf",
)

_FONT_REG_CANDIDATES = (
    "/usr/share/fonts/truetype/montserrat/Montserrat-Medium.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
)


def _encode_png_rgba(width: int, height: int, rows: list[bytes]) -> bytes:
    """Encode raw RGBA rows (each length = width * 4) into a valid PNG byte stream."""
    raw = b"".join(b"\x00" + row for row in rows)

    def chunk(chunk_type: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(chunk_type + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + chunk_type + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", width, height, 8, 6, 0, 0, 0)
    idat = zlib.compress(raw, level=6)
    return (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", ihdr)
        + chunk(b"IDAT", idat)
        + chunk(b"IEND", b"")
    )


def _rounded_mask_pure_python(width: int = 1920, height: int = 1080, radius: int = 72) -> bytes:
    """Pure-Python RGBA PNG generator for a rounded-rectangle alpha mask."""
    white_px = b"\xff\xff\xff\xff"
    clear_px = b"\x00\x00\x00\x00"
    full_white_row = white_px * width
    r2 = radius * radius

    rows: list[bytes] = []
    for y in range(height):
        if radius <= y < height - radius:
            rows.append(full_white_row)
            continue
        dy = (radius - 1 - y) if y < radius else (y - (height - radius))
        dy2 = dy * dy
        # Compute how many corner pixels on left/right fall outside circle
        cut = 0
        for dx in range(radius, 0, -1):
            if (dx - 0.5) * (dx - 0.5) + dy2 > r2:
                cut += 1
            else:
                break
        mid = width - 2 * cut
        rows.append((clear_px * cut) + (white_px * mid) + (clear_px * cut))
    return _encode_png_rgba(width, height, rows)


def _circle_mask_pure_python(size: int = 1080) -> bytes:
    """Pure-Python RGBA PNG generator for a circular alpha mask."""
    white_px = b"\xff\xff\xff\xff"
    clear_px = b"\x00\x00\x00\x00"
    cx = size / 2.0
    cy = size / 2.0
    r = (size / 2.0) - 8.0
    r2 = r * r

    rows: list[bytes] = []
    for y in range(size):
        dy = (y + 0.5) - cy
        rem = r2 - dy * dy
        if rem <= 0:
            rows.append(clear_px * size)
            continue
        half_span = int(rem ** 0.5)
        left = max(0, int(cx - half_span))
        right = min(size, int(cx + half_span))
        mid = max(0, right - left)
        rows.append((clear_px * left) + (white_px * mid) + (clear_px * (size - left - mid)))
    return _encode_png_rgba(size, size, rows)


def _starter_screen_pure_python(
    width: int = 1920,
    height: int = 1080,
    accent_rgba: bytes = b"\x38\xbd\xf8\xff",
) -> bytes:
    """Pure-Python minimal dark studio backdrop PNG with crisp geometric accent frame."""
    bg = b"\x0d\x0f\x14\xff"
    card = b"\x15\x19\x23\xff"
    border = b"\x26\x30\x46\xff"

    full_bg = bg * width
    pad_x = 120
    pad_y = 90
    inner_w = width - 2 * pad_x

    card_border_row = (bg * pad_x) + (border * inner_w) + (bg * pad_x)
    card_accent_row = (bg * pad_x) + (accent_rgba * inner_w) + (bg * pad_x)
    card_body_row = (
        (bg * pad_x)
        + (border * 2)
        + (card * (inner_w - 4))
        + (border * 2)
        + (bg * pad_x)
    )

    rows: list[bytes] = []
    for y in range(height):
        if y < pad_y or y >= height - pad_y:
            rows.append(full_bg)
        elif y < pad_y + 4:
            rows.append(card_accent_row)
        elif y >= height - pad_y - 2:
            rows.append(card_border_row)
        else:
            rows.append(card_body_row)
    return _encode_png_rgba(width, height, rows)


def _load_font(size: int, bold: bool = True) -> Any:
    assert ImageFont is not None
    paths = _FONT_CANDIDATES if bold else _FONT_REG_CANDIDATES
    for path in paths:
        if os.path.isfile(path):
            try:
                return ImageFont.truetype(path, size=size)
            except Exception:
                continue
    return ImageFont.load_default()


def generate_rounded_mask_png(use_pil: bool = True) -> bytes:
    """Generate 1920x1080 smooth rounded-corner RGBA alpha mask PNG."""
    if not (use_pil and HAS_PIL and Image is not None and ImageDraw is not None):
        return _rounded_mask_pure_python(1920, 1080, 72)

    # 2x supersampled alpha mask for silky edges
    scale = 2
    img = Image.new("RGBA", (1920 * scale, 1080 * scale), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    pad = 8 * scale
    draw.rounded_rectangle(
        (pad, pad, 1920 * scale - pad, 1080 * scale - pad),
        radius=76 * scale,
        fill=(255, 255, 255, 255),
    )
    img = img.resize((1920, 1080), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def generate_circle_mask_png(use_pil: bool = True) -> bytes:
    """Generate 1080x1080 smooth circular RGBA alpha mask PNG."""
    if not (use_pil and HAS_PIL and Image is not None and ImageDraw is not None):
        return _circle_mask_pure_python(1080)

    scale = 2
    size = 1080 * scale
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    pad = 12 * scale
    draw.ellipse((pad, pad, size - pad, size - pad), fill=(255, 255, 255, 255))
    img = img.resize((1080, 1080), Image.Resampling.LANCZOS)
    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def generate_starter_screen_png(
    title: str,
    subtitle: str,
    channel_name: str,
    accent_rgb: tuple[int, int, int] = (56, 189, 248),
    use_pil: bool = True,
) -> bytes:
    """Generate clean minimal 1920x1080 dark studio starter screen PNG."""
    if not (use_pil and HAS_PIL and Image is not None and ImageDraw is not None):
        accent_rgba = bytes((accent_rgb[0], accent_rgb[1], accent_rgb[2], 255))
        return _starter_screen_pure_python(1920, 1080, accent_rgba)

    w, h = 1920, 1080
    img = Image.new("RGB", (w, h), (13, 15, 20))
    draw = ImageDraw.Draw(img)

    # Subtle studio grid lines
    grid_color = (22, 27, 38)
    for x in range(0, w, 96):
        draw.line([(x, 0), (x, h)], fill=grid_color, width=1)
    for y in range(0, h, 96):
        draw.line([(0, y), (w, y)], fill=grid_color, width=1)

    # Central dark studio card
    card_box = (140, 120, w - 140, h - 120)
    draw.rounded_rectangle(card_box, radius=28, fill=(21, 25, 35), outline=(42, 52, 74), width=2)

    # Top accent bar
    draw.rounded_rectangle((140, 120, w - 140, 130), radius=6, fill=accent_rgb)

    # Minimal corner accent brackets
    bracket_len = 48
    bx0, by0, bx1, by1 = 180, 170, w - 180, h - 170
    for (x1, y1, x2, y2) in (
        (bx0, by0, bx0 + bracket_len, by0),
        (bx0, by0, bx0, by0 + bracket_len),
        (bx1 - bracket_len, by0, bx1, by0),
        (bx1, by0, bx1, by0 + bracket_len),
        (bx0, by1, bx0 + bracket_len, by1),
        (bx0, by1 - bracket_len, bx0, by1),
        (bx1 - bracket_len, by1, bx1, by1),
        (bx1, by1 - bracket_len, bx1, by1),
    ):
        draw.line([(x1, y1), (x2, y2)], fill=accent_rgb, width=3)

    # Channel badge pill
    font_badge = _load_font(34, bold=True)
    font_title = _load_font(94, bold=True)
    font_sub = _load_font(36, bold=False)

    badge_text = channel_name.upper()[:28]
    b_box = draw.textbbox((0, 0), badge_text, font=font_badge)
    bw = b_box[2] - b_box[0]
    bh = b_box[3] - b_box[1]
    pill_w = bw + 64
    pill_h = bh + 28
    px0 = (w - pill_w) // 2
    py0 = 310
    draw.rounded_rectangle(
        (px0, py0, px0 + pill_w, py0 + pill_h),
        radius=pill_h // 2,
        fill=(29, 35, 49),
        outline=accent_rgb,
        width=2,
    )
    draw.text((w // 2, py0 + pill_h // 2), badge_text, fill=accent_rgb, font=font_badge, anchor="mm")

    # Main title
    draw.text((w // 2, 520), title, fill=(244, 247, 252), font=font_title, anchor="mm")

    # Accent divider line
    draw.rounded_rectangle((w // 2 - 110, 610, w // 2 + 110, 616), radius=3, fill=accent_rgb)

    # Subtitle
    draw.text((w // 2, 680), subtitle, fill=(160, 174, 198), font=font_sub, anchor="mm")

    buf = io.BytesIO()
    img.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def generate_assets(
    hardware: dict[str, Any],
    stream_plan: dict[str, Any],
    use_pil: bool = True,
) -> dict[str, bytes]:
    """Generate all PNG assets required by the user's hardware & stream plan."""
    hw = normalize_hardware(hardware)
    plan = normalize_stream_plan(stream_plan)
    channel = plan["channel_name"]

    files: dict[str, bytes] = {}

    if hw["camera_type"] != "none":
        files["assets/cam_mask_rounded.png"] = generate_rounded_mask_png(use_pil=use_pil)
        files["assets/cam_mask_circle.png"] = generate_circle_mask_png(use_pil=use_pil)

    if plan["include_starting_screen"]:
        files["assets/screen_starting.png"] = generate_starter_screen_png(
            title="СКОРО НАЧНЁМ",
            subtitle="Заваривай чай, эфир стартует через пару минут",
            channel_name=channel,
            accent_rgb=(56, 189, 248),
            use_pil=use_pil,
        )

    if plan["include_brb_screen"]:
        files["assets/screen_brb.png"] = generate_starter_screen_png(
            title="СКОРО ВЕРНУСЬ",
            subtitle="Короткий перерыв, оставайся в чате",
            channel_name=channel,
            accent_rgb=(129, 140, 248),
            use_pil=use_pil,
        )

    if plan["include_ending_screen"]:
        files["assets/screen_ending.png"] = generate_starter_screen_png(
            title="СПАСИБО ЗА СТРИМ",
            subtitle="Увидимся на следующем эфире",
            channel_name=channel,
            accent_rgb=(52, 211, 153),
            use_pil=use_pil,
        )

    return files


def list_expected_asset_paths(hardware: dict[str, Any], stream_plan: dict[str, Any]) -> list[str]:
    """Return sorted relative asset paths that generate_assets() will produce."""
    hw = normalize_hardware(hardware)
    plan = normalize_stream_plan(stream_plan)
    paths: list[str] = []
    if hw["camera_type"] != "none":
        paths.append("assets/cam_mask_rounded.png")
        paths.append("assets/cam_mask_circle.png")
    if plan["include_starting_screen"]:
        paths.append("assets/screen_starting.png")
    if plan["include_brb_screen"]:
        paths.append("assets/screen_brb.png")
    if plan["include_ending_screen"]:
        paths.append("assets/screen_ending.png")
    return sorted(paths)
