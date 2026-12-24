#!/usr/bin/env python3
"""Makes the toybox version of the 404 page: the same canvas, guides and reveal, with words of its own.
Run from the repository root, after build_404.py:  python3 _build/toybox_page.py ../shutterchi.github.io
Everything it needs goes into one folder there (build-a-page/), so the toybox does not depend on this site."""
import hashlib, os, re, shutil, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(os.path.abspath(sys.argv[1]), 'build-a-page'); URL = 'https://toybox.shutterchi.com/build-a-page/'
assert os.path.isdir(os.path.join(os.path.dirname(OUT), '.git'))
os.makedirs(OUT, exist_ok=True)
read = lambda p: open(os.path.join(ROOT, p)).read()

# the few shared styles this page uses, then its own
site = read('assets/css/site.css')
def rule(start):
    i = site.index(start); return site[i:site.index('\n}', i) + 2]
font = rule('@font-face {\n  font-family: "Catamaran"').replace('/assets/fonts/', '')
css = '\n\n'.join(['/* Build a page: made from the 404 page of shutterchi.com (visor/_build/toybox_page.py). Change it there. */', font, rule(':root {'),
    '*, *::before, *::after { box-sizing: border-box; }\nhtml { -webkit-text-size-adjust: 100%; }', rule('body {'), 'a { color: inherit; text-decoration: none; }\np { margin: 0; }\nh1, h2, h3 { margin: 0; font-weight: inherit; }',
    rule('.visually-hidden {'), site[site.index('.back__btn {'):site.index('@media', site.index('.back__btn {'))].strip(), read('assets/css/404.css')])
site_js = read('assets/js/site.js')
touch = site_js[site_js.index('  // Hover only for things'):site_js.index('  // Reveal on scroll')]
files = {'style.css': css, 'touch.js': '(function () {\n' + touch.rstrip() + '\n})();\n', 'builder.js': read('assets/js/404.js').replace('// 404: build your own page.', '// Build your own page.'),
         'reveal.js': read('assets/js/404-reveal.js').replace('// 404: the reveal. "404" fades in and "not found" is typed', '// The reveal. The first word of the title fades in and the rest is typed')}
for n, s in files.items(): open(os.path.join(OUT, n), 'w').write(s)
for src in ('assets/fonts/catamaran-var.woff', 'assets/img/favicon.png', 'assets/img/apple-touch-icon.png'): shutil.copyfile(os.path.join(ROOT, src), os.path.join(OUT, os.path.basename(src)))
stamp = lambda n: n + '?v=' + hashlib.sha1(files[n].encode()).hexdigest()[:8]

s = read('404.html')
def swap(a, b, regex=False):
    global s
    n = len(re.findall(a, s)) if regex else s.count(a); assert n == 1, (n, a)
    s = re.sub(a, lambda m: b, s) if regex else s.replace(a, b)
DESC = 'An empty canvas and the pieces of a website. Drag them in, line them up and build a page.'
swap('<!-- An error page: never in search results -->\n<meta name="robots" content="noindex">\n', '')
swap(r'<title>.*?</title>', f'''<title>Build a page for me · Toybox · Farzad Shafai</title>
<meta name="description" content="{DESC}">
<link rel="canonical" href="{URL}">
<meta property="og:title" content="Build a page for me · Toybox">
<meta property="og:description" content="{DESC}">
<meta property="og:type" content="website">
<meta property="og:url" content="{URL}">
<meta property="og:image" content="{URL}share.jpg">
<meta name="twitter:card" content="summary_large_image">''', True)
swap('<b>404</b> <span>not found</span>', '<b>Build</b> <span>a page for me</span>')
swap('<span>This page does not exist.</span>', '<span>This page is empty.</span>')
swap('/assets/img/favicon.png', 'favicon.png'); swap('/assets/img/apple-touch-icon.png', 'apple-touch-icon.png')
swap(r'<link rel="stylesheet" href="/assets/css/site\.css[^"]*">\n', '', True)
swap(r'/assets/css/404\.css[^"]*', stamp('style.css'), True); swap(r'/assets/js/site\.js[^"]*', stamp('touch.js'), True)
swap(r'/assets/js/404\.js[^"]*', stamp('builder.js'), True); swap(r'/assets/js/404-reveal\.js[^"]*', stamp('reveal.js'), True)
assert '/assets/' not in s and '404' not in s, [s[m.start() - 40:m.end() + 40] for m in re.finditer('404|/assets/', s)]
open(os.path.join(OUT, 'index.html'), 'w').write(s); print('written to', OUT, sorted(os.listdir(OUT)))
