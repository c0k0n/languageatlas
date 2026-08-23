from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[1] / 'dist'
font_path = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'

for size, filename, padding in [(192, 'icon-192.png', 28), (512, 'icon-512.png', 70), (512, 'icon-maskable.png', 100)]:
    image = Image.new('RGB', (size, size), '#101c1d')
    draw = ImageDraw.Draw(image)
    inset = max(8, size // 16)
    draw.rounded_rectangle((inset, inset, size - inset, size - inset), radius=size // 8, outline='#d8fa63', width=max(2, size // 64))
    font = ImageFont.truetype(font_path, size // 3)
    text = '</>'
    box = draw.textbbox((0, 0), text, font=font)
    width, height = box[2] - box[0], box[3] - box[1]
    draw.text(((size - width) / 2, (size - height) / 2 - size // 28), text, font=font, fill='#d8fa63')
    image.save(root / filename, optimize=True)
