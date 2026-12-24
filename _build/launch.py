#!/usr/bin/env python3
"""Makes the live copy of the site from this staging site.
Run from the repository root:  python3 _build/launch.py ../shutterchi.com
It copies every page and file, then changes only what differs on the live site: search engines are allowed,
each page gets its real address and a preview picture for shared links, and old addresses forward to the new ones."""
import html, os, re, shutil, subprocess, sys

SITE = 'https://www.shutterchi.com'
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.abspath(sys.argv[1])
assert os.path.isdir(os.path.join(OUT, '.git')) and OUT != ROOT
# page: preview picture (cut to 1200 x 630 from the page's own header picture), vertical position of the cut
PAGES = {'': 'home', 'photography/': 'photography', 'visual-design/': 'visual-design', 'ui-ux/': 'ui-ux',
         'video/': 'video', 'ui-ux/newroots/': 'newroots', 'ui-ux/relotrack/': 'relotrack'}
OLD = {'uiux': 'ui-ux/', 'videos': 'video/', 'visualdesign': 'visual-design/'}

for name in os.listdir(OUT):
    if name != '.git':
        p = os.path.join(OUT, name); shutil.rmtree(p) if os.path.isdir(p) and not os.path.islink(p) else os.remove(p)
for f in subprocess.check_output(['git', 'ls-files', '-z'], cwd=ROOT, text=True).split('\0'):
    if not f or f in ('CNAME', 'README.md', 'assets/video-links.txt') or f.startswith('_build/'): continue
    os.makedirs(os.path.dirname(os.path.join(OUT, f)), exist_ok=True); shutil.copyfile(os.path.join(ROOT, f), os.path.join(OUT, f))

def write(path, text):
    path = os.path.join(OUT, path); os.makedirs(os.path.dirname(path), exist_ok=True); open(path, 'w').write(text)

for page, share in PAGES.items():
    s = open(os.path.join(ROOT, page, 'index.html')).read()
    s = re.sub(r'<!-- Staging site:.*?-->\n', '', s)
    s, n = re.subn(r'<meta name="robots" content="noindex, nofollow">\n', '', s); assert n == 1, page
    s = re.sub(r'<meta property="og:[^>]*>\n', '', s)
    title = re.search(r'<title>(.*?)</title>', s).group(1); desc = re.search(r'<meta name="description" content="([^"]*)">\n', s)
    q = title.replace('"', '&quot;'); url = f'{SITE}/{page}'
    tags = (f'<link rel="canonical" href="{url}">\n<meta property="og:title" content="{q}">\n<meta property="og:description" content="{desc.group(1)}">\n'
            f'<meta property="og:type" content="website">\n<meta property="og:url" content="{url}">\n<meta property="og:image" content="{SITE}/assets/img/share/{share}.jpg">\n'
            f'<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n<meta name="twitter:card" content="summary_large_image">\n')
    s = s[:desc.end()] + tags + s[desc.end():]
    write(page + 'index.html', s)
    src = os.path.join(ROOT, '_build/share', share + '.jpg'); os.makedirs(os.path.join(OUT, 'assets/img/share'), exist_ok=True)
    shutil.copyfile(src, os.path.join(OUT, 'assets/img/share', share + '.jpg'))

for old, new in OLD.items():
    write(old + '/index.html', f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Farzad Shafai's creative portfolio</title>
<link rel="canonical" href="{SITE}/{new}">
<meta http-equiv="refresh" content="0; url=/{new}">
<script>location.replace('/{new}')</script>
</head>
<body><a href="/{new}">This page has moved</a></body>
</html>
''')
write('CNAME', SITE.split('//')[1] + '\n')
write('README.md', '# shutterchi.com\n\nThe live site, at https://www.shutterchi.com\n\nMade from the staging site (shutterchi/visor) with `_build/launch.py`. Make changes there first, then run it again.\n')
write('robots.txt', f'User-agent: *\nAllow: /\n\nSitemap: {SITE}/sitemap.xml\n')
write('sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + ''.join(f'  <url><loc>{SITE}/{p}</loc></url>\n' for p in PAGES) + '</urlset>\n')
print('live copy written to', OUT)
