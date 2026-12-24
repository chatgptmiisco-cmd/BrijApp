"""Copies the original app-icon artwork into the admin console as 512 px WebP previews (no new artwork is made).

    python tools/sync-admin-app-icons.py

Reads apps/mobile/plugins/app-icons/source/<id>.png (the 1024 px masters bundled in the app) and
apps/mobile/assets/images/icon.png (the default icon); writes apps/admin/public/app-icons/<id>.webp and default.webp.
"""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent.parent
src = root / 'apps' / 'mobile' / 'plugins' / 'app-icons' / 'source'
out = root / 'apps' / 'admin' / 'public' / 'app-icons'
out.mkdir(parents=True, exist_ok=True)
files = sorted(src.glob('*.png')) + [root / 'apps' / 'mobile' / 'assets' / 'images' / 'icon.png']
for f in files:
    name = 'default' if f.name == 'icon.png' else f.stem
    Image.open(f).convert('RGB').resize((512, 512), Image.LANCZOS).save(out / f'{name}.webp', quality=90, method=6)
print(len(files), 'previews ->', out)
