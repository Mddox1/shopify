"""contact sheet: python3 tools/sheet.py out.jpg a.jpg b.jpg ...  (5 per row, 270x480 tiles, frame number labels)"""
import sys
from PIL import Image, ImageDraw
out, files = sys.argv[1], sys.argv[2:]
W, H, N = 270, 480, 5
rows = (len(files) + N - 1) // N
sheet = Image.new("RGB", (W * N, H * rows), "black")
for i, f in enumerate(files):
    im = Image.open(f).convert("RGB").resize((W, H))
    ImageDraw.Draw(im).text((6, 6), f.split("_")[-1].split(".")[0], fill="yellow")
    sheet.paste(im, ((i % N) * W, (i // N) * H))
sheet.save(out, quality=88)
