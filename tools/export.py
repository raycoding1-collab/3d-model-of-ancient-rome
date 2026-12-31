# Turns 4K renders into the two sizes the page uses: python3 export.py <folder with renders> [output folder]
import glob, os, sys
from PIL import Image
src, out = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'pictures')
CROP = {'05_chariot_race.jpg': (120, 0, 3512, 1908)}  # trims empty sand in the foreground
os.makedirs(os.path.join(out, 'small'), exist_ok=True)
for p in sorted(glob.glob(os.path.join(src, '*.jpg'))):
    n, im = os.path.basename(p), Image.open(p).convert('RGB')
    if n in CROP: im = im.crop(CROP[n]).resize((3840, 2160), Image.LANCZOS)
    im.save(os.path.join(out, n), quality=91, optimize=True, progressive=True, subsampling=0)
    im.resize((1600, 900), Image.LANCZOS).save(os.path.join(out, 'small', n), quality=86, optimize=True, progressive=True)
