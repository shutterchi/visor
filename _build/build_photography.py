#!/usr/bin/env python3
"""Builds photography/index.html from the Figma layout data.

Shared parts (icon sprite, nav, footer) are copied from index.html so the
pages stay in sync. Run from the repository root:  python3 _build/build_photography.py
"""
import json, html, re, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
layout = json.load(open(os.path.join(ROOT, '_build/photography-layout.json')))
files = json.load(open(os.path.join(ROOT, '_build/photography-files.json')))
# Alt text, place, date and camera settings per photo (reviewed by Farzad)
captions = json.load(open(os.path.join(ROOT, '_build/photography-captions.json')))
def cap(sec, n): return captions[f'{sec}-{n:02d}']
home = open(os.path.join(ROOT, 'index.html')).read()

def between(start, end):
    a = home.index(start)
    b = home.index(end, a) + len(end)
    return home[a:b]

sprite = between('<svg width="0" height="0"', '</svg>')
sprite = sprite.replace('</svg>', '''  <symbol id="i-back" viewBox="0 0 24 24"><path d="M5.17 12.42l5.25 5.4a.58.58 0 0 0 .83-.85L6.99 12.6h11.43a.6.6 0 0 0 0-1.2H6.99l4.26-4.38a.6.6 0 0 0-.83-.85l-5.25 5.4a.6.6 0 0 0 0 .85z" fill="currentColor" stroke="currentColor" stroke-width=".4"/></symbol>
  <symbol id="i-camera" viewBox="0 0 48 48"><path d="M36.33 20.96a2.02 2.02 0 1 0 0-4.04 2.02 2.02 0 0 0 0 4.04zM9.11 39.53h29.78c3.39 0 5.11-1.7 5.11-5.05V17.43c0-3.36-1.73-5.03-5.11-5.03h-4.66c-1.29 0-1.68-.26-2.41-1.08l-1.3-1.46c-.82-.9-1.65-1.39-3.33-1.39h-6.5c-1.68 0-2.51.49-3.32 1.39l-1.3 1.46c-.74.8-1.14 1.08-2.41 1.08H9.11C5.71 12.4 4 14.07 4 17.43v17.05c0 3.36 1.71 5.05 5.11 5.05zm.04-2.62c-1.6 0-2.53-.86-2.53-2.56V17.58c0-1.7.93-2.56 2.53-2.56h5.16c1.47 0 2.27-.28 3.08-1.19l1.27-1.43c.93-1.04 1.42-1.3 2.85-1.3h4.87c1.43 0 1.92.26 2.85 1.3l1.27 1.43c.81.91 1.61 1.19 3.08 1.19h5.26c1.61 0 2.54.86 2.54 2.56v16.77c0 1.7-.93 2.56-2.54 2.56H9.15zM24 34.56c4.92 0 8.88-3.94 8.88-8.91 0-4.95-3.94-8.89-8.88-8.89s-8.89 3.94-8.89 8.89c0 4.97 3.96 8.91 8.89 8.91zm0-2.47c-3.53 0-6.43-2.85-6.43-6.44 0-3.56 2.88-6.43 6.43-6.43s6.42 2.87 6.42 6.43c0 3.59-2.87 6.44-6.42 6.44z" fill="currentColor" stroke="currentColor" stroke-width=".6"/></symbol>
  <symbol id="i-chevron-left" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
  <symbol id="i-chevron-right" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
</svg>''')

nav = between('<nav class="nav"', '</nav>').replace(' aria-current="page"', '')
footer = between('<footer class="footer">', '</footer>')

CAL = 'https://calendar.app.google/cM7GtYhZyqxxfbgu7'

TITLES = {
    'landscape': ('Landscape', 'Landscape photography helps me play a tiny part in preserving natural beauty. They don’t serve an agenda. They are there to remind me and everyone who looks at them, that beauty can still be found in the world.'),
    'real-estate': ('Real-estate', 'Photography is not always about showing off your own artistic taste.\nIn architecture, tens of artists work together to create an outstanding work of art. I, as a photographer, merely document the essence.'),
    'people': ('People', 'The best way to take a photo of someone is without them knowing.\nYou can either sneak a shot, or make them forget they are being photographed. At least for 1/200 of a second. I do both!'),
    'night-sky': ('Night Sky', 'More than anything else, I love to capture things that the eye cannot see. The night sky is filled with fascinations that you can’t see unless I take a photo of them.'),
    'product': ('Product', 'Some photographers believe product photography is the most creatively restrictive kind. But I think creativity always find its way.'),
    'cityscape': ('Cityscape', 'It’s always challenging to pick your favorite cityscape photo. I can never tell if the reason I like a photo is because it’s a good picture or I just enjoyed that particular trip.'),
}

def tile(sec, hsh, w, h):
    f = files[sec][hsh]
    n = f['n']
    base = f'/assets/img/photography/{sec}/{n:02d}'
    alt = html.escape(cap(sec, n)['alt'])
    return (f'<button class="tile reveal-item" type="button" data-index="{n - 1}" '
            f'style="aspect-ratio:{w}/{h}">'
            f'<img src="{base}-m.webp" alt="{alt}" loading="lazy" decoding="async"></button>')

def gallery(sec, cols, kind):
    out = [f'<div class="gallery gallery--{kind}">']
    for col in cols:
        out.append('<div class="gallery__col">')
        for t in col:
            if kind == 'desktop':
                hsh, x, y, w, h = t
            else:
                hsh, w, h = t
            out.append(tile(sec, hsh, w, h))
        out.append('</div>')
    out.append('</div>')
    return ''.join(out)

def photo_list(sec):
    items = sorted(files[sec].values(), key=lambda f: f['n'])
    return json.dumps([{'src': f'/assets/img/photography/{sec}/{f["n"]:02d}.webp',
                        'thumb': f'/assets/img/photography/{sec}/{f["n"]:02d}-t.webp',
                        'w': f['w'], 'h': f['h'], **cap(sec, f['n'])} for f in items], ensure_ascii=False)

ORDER = ['landscape', 'product', 'people', 'real-estate', 'night-sky', 'cityscape']

sections = []
for sec in ORDER:
    d = layout[sec]
    title, desc = TITLES[sec]
    desc_html = html.escape(desc).replace('\n', '<br>')
    sections.append(f'''
    <section class="photo-section" id="{sec}" aria-labelledby="{sec}-title" data-photos="{html.escape(photo_list(sec))}" data-title="{html.escape(title)}">
      <div class="photo-section__header reveal-title">
        <h2 id="{sec}-title">{html.escape(title)}</h2>
        <p>{desc_html}</p>
      </div>
      {gallery(sec, d['desktop'], 'desktop')}
      {gallery(sec, d['mobile'], 'mobile')}
    </section>''')

book = f'''<div class="book reveal-title"><a class="book__btn" href="{CAL}" target="_blank" rel="noopener">Book a Photoshoot <svg aria-hidden="true"><use href="#i-camera"/></svg></a></div>'''

page = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- Staging site: keep search engines away. Remove this line only on the live site. -->
<meta name="robots" content="noindex, nofollow">
<title>Photography · Farzad Shafai's creative portfolio</title>
<meta name="description" content="Photography by Farzad Shafai: landscape, real estate, people, night sky, product and cityscape.">
<link rel="icon" type="image/png" href="/assets/img/favicon.png">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<!-- Colour for the browser bar above the page: matches the top edge of this page's hero -->
<meta name="theme-color" content="#7b5824">
<style>html {{ background: #7b5824; }}</style>
<link rel="stylesheet" href="/assets/css/site.css">
<link rel="stylesheet" href="/assets/css/photography.css">
<script>document.documentElement.classList.add('js')</script>
</head>
<body>

{sprite}

{nav}

<div class="page">
  <header class="hero hero--photography">
    <div class="hero__media"><img src="/assets/img/photography/hero.webp" srcset="/assets/img/photography/hero-1200.webp 1200w, /assets/img/photography/hero.webp 2560w" sizes="(max-width: 640px) 1000px, 100vw" alt="A woman with curly hair laughing in a doorway, toned in warm gold and deep blue" fetchpriority="high"></div>
  </header>

  <div class="page-title">
    <a class="page-title__home" href="/" aria-label="Home"><img class="page-title__avatar" src="/assets/img/home/avatar.webp" alt="Portrait of Farzad Shafai" width="128" height="128"></a>
    <h1 class="page-title__text">
      <span class="page-title__name">Farzad Shafai</span>
      <span class="page-title__sub">photography<span class="visually-hidden"> portfolio</span></span>
    </h1>
  </div>

  <main class="body body--photography">
    <div class="back"><a class="back__btn" href="/"><svg aria-hidden="true"><use href="#i-back"/></svg>Go back</a></div>
    {book}
    {''.join(sections)}
    {book.replace('Book a Photoshoot', 'Book a Photography Session')}
  </main>

  {footer}
</div>

<script src="/assets/js/site.js" defer></script>
<script src="/assets/js/dock.js" defer></script>
<script src="/assets/js/lightbox.js" data-smudge="/assets/js/smudge.js" defer></script>
</body>
</html>
'''

os.makedirs(os.path.join(ROOT, 'photography'), exist_ok=True)
open(os.path.join(ROOT, 'photography/index.html'), 'w').write(page)
print('wrote photography/index.html', len(page))
