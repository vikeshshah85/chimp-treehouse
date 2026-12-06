# Make contact sheets from a folder of screenshots: python3 tools/sheet.py shots/solo [cols] [pattern]
import sys, glob, os
from PIL import Image
d = sys.argv[1]; cols = int(sys.argv[2]) if len(sys.argv) > 2 else 3
pat = sys.argv[3] if len(sys.argv) > 3 else '*'
files = sorted(glob.glob(os.path.join(d, pat + '.png')))
w, h = 640, 400
per = cols * 3
out = os.environ.get('OUT', '/tmp/claude-1000/s/984232421348/scratchpad')
for n in range(0, len(files), per):
    chunk = files[n:n + per]
    rows = (len(chunk) + cols - 1) // cols
    sheet = Image.new('RGB', (cols * w, rows * h), 'white')
    for i, f in enumerate(chunk):
        sheet.paste(Image.open(f).convert('RGB').resize((w, h), Image.LANCZOS), ((i % cols) * w, (i // cols) * h))
    name = f"{out}/{os.path.basename(d)}-{n // per + 1}.jpg"
    sheet.save(name, quality=80)
    print(name, [os.path.basename(f) for f in chunk])
