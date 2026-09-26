from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[1] / 'dist'
font_candidates = [
    '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/TTF/DejaVuSans-Bold.ttf',
    '/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf',
    'C:/Windows/Fonts/arialbd.ttf',
    '/System/Library/Fonts/Supplemental/Arial Bold.ttf',
]
font_path = next((path for path in font_candidates if Path(path).is_file()), None)

# (size, filename, glyph size as a fraction of the canvas). A maskable icon is
# cropped to a circle by the launcher, so its glyph and ring must stay inside the
# central 80% safe zone; a normal icon may use the full canvas.
for size, filename, glyph_scale, safe in [
    (192, 'icon-192.png', 0.34, False),
    (512, 'icon-512.png', 0.34, False),
    (512, 'icon-maskable.png', 0.24, True),
]:
    image = Image.new('RGB', (size, size), '#101c1d')
    draw = ImageDraw.Draw(image)
    inset = round(size * 0.20) if safe else max(8, size // 16)
    draw.rounded_rectangle(
        (inset, inset, size - inset, size - inset),
        radius=round((size - inset * 2) / 8),
        outline='#d8fa63',
        width=max(2, size // 64),
    )
    font = ImageFont.truetype(font_path, round(size * glyph_scale)) if font_path else ImageFont.load_default()
    text = '</>'
    box = draw.textbbox((0, 0), text, font=font)
    width, height = box[2] - box[0], box[3] - box[1]
    draw.text(((size - width) / 2, (size - height) / 2 - size // 28), text, font=font, fill='#d8fa63')
    image.save(root / filename, optimize=True)
