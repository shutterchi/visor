"""Add a version stamp to every CSS/JS link, and to the case study, UI/UX and logo pictures, in the site's pages (?v=<first 8 of the file's hash>).
The stamp only changes when the file itself changes, so browsers (Safari especially) fetch the new file
right away instead of keeping an old copy. Run after the other build scripts: python3 _build/stamp.py"""
import hashlib, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
pat = re.compile(r'(/assets/(?:(?:css|js)/[\w.-]+\.(?:css|js)|img/(?:case-studies|ui-ux|home|logos)/[\w.-]+\.webp))(\?v=[0-9a-f]+)?')
def stamp(m):
    f = root / m.group(1).lstrip('/')
    return m.group(1) + ('?v=' + hashlib.sha1(f.read_bytes()).hexdigest()[:8] if f.exists() else '')
for page in root.rglob('*.html'):
    if '_build' in page.parts or '.git' in page.parts: continue
    s = page.read_text(); t = pat.sub(stamp, s)
    if t != s: page.write_text(t); print('stamped', page.relative_to(root))
