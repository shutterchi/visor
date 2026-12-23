#!/usr/bin/env python3
"""Builds video/index.html from the Figma design (Video - Desktop/Tablet/Mobile).

Shared parts (icon sprite, nav, footer) are copied from index.html so the
pages stay in sync. Run from the repository root:  python3 _build/build_video.py
"""
import html, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
home = open(os.path.join(ROOT, 'index.html')).read()

def between(start, end):
    a = home.index(start)
    b = home.index(end, a) + len(end)
    return home[a:b]

sprite = between('<svg width="0" height="0"', '</svg>')
sprite = sprite.replace('</svg>', '''  <symbol id="i-back" viewBox="0 0 24 24"><path d="M5.17 12.42l5.25 5.4a.58.58 0 0 0 .83-.85L6.99 12.6h11.43a.6.6 0 0 0 0-1.2H6.99l4.26-4.38a.6.6 0 0 0-.83-.85l-5.25 5.4a.6.6 0 0 0 0 .85z" fill="currentColor" stroke="currentColor" stroke-width=".4"/></symbol>
  <symbol id="i-play" viewBox="0 0 24 24"><path d="M8.5 5.7v12.6a.8.8 0 0 0 1.2.7l10-6.3a.8.8 0 0 0 0-1.4l-10-6.3a.8.8 0 0 0-1.2.7z" fill="currentColor"/></symbol>
</svg>''')
nav = between('<nav class="nav"', '</nav>').replace(' aria-current="page"', '')
footer = between('<footer class="footer">', '</footer>')

# Sections and videos, in the order of the Figma design and the live site.
# Each row is a list of (YouTube id, caption); 2 videos = wide row, 3 = narrow row.
SECTIONS = [
    ('reels', 'REELS',
     'My cinematography reels that showcase pieces of my previous work.\nSince I edited these reels myself, they should also count as editing reels...',
     [[('iBM0_RuAfKc', 'Narrative Reels (2015)'), ('Qrkq-G5A7nA', 'Documentary Reels (2015)')]]),
    ('jimmy-shixin', 'Jimmy Shixin',
     'Jimmy is a photographer living in the UK. He travels around the world and records POVs of himself taking photos. I have been turning those long hours of walking into engaging and insightful photography tutorials.',
     [[('dro4wn2JPns', 'China Daytime Street Photography'), ('XdftTZ9gFaA', 'POV Street Photography in Paris'), ('I0HJk1MWf_E', 'POV Street Photography in China')]]),
    ('krudo-industrial', 'Krudo Industrial',
     'One of my duties at Krudo Industrial was to gather all kinds of footage from one facility and put together a video to represent and hopefully sell that facility. The footage was usually shot by workers or their supervisors who were present on site. Opportunities where I received high quality material were extremely rare.',
     [[('dArRtfohEeQ', 'Inside High-Efficiency Motor Production Factory for Sale'), ('vKIE7OqtX5w', '(11) Premium Electric Motors Production Lines for Sale!'), ('k8owu2FUpGc', 'Open Die Forging Press Bliss 2750 Ton with 5 Ton Wellman Manipulator')]]),
    ('more', '... and more',
     'The following are some other examples of my work in the field of video and video editing. Enjoy...',
     [[('bqdmMMIX0U0', 'Real estate'), ('pWjlDgQ5pTY', 'Timelapse - Artistic Assembly'), ('afYEkeyBheM', 'Zar-Kesht facilities')],
      [('xCZysobAml0', 'Architectural Mood Board'), ('BjGlyqQUtLo', 'Architectural Mood Board')],
      [('B4YYuN6hxQU', 'Open the box'), ('zD1AWJg5_cw', 'Signs of life'), ('8m8CsGPZLA0', 'Driving instruction')]]),
]

def video(vid, caption):
    c = html.escape(caption)
    return (f'<figure class="video reveal-item">'
            f'<div class="video__frame" data-id="{vid}">'
            f'<button class="video__btn" type="button" aria-label="Play video: {c}">'
            f'<img src="https://i.ytimg.com/vi/{vid}/maxresdefault.jpg" alt="" loading="lazy" decoding="async">'
            f'<span class="video__play" aria-hidden="true"><svg><use href="#i-play"/></svg></span>'
            f'</button></div>'
            f'<figcaption>{c}</figcaption></figure>')

sections = []
for sid, title, desc, rows in SECTIONS:
    desc_html = html.escape(desc).replace('\n', '<br>')
    rows_html = ''.join(
        f'<div class="video-row video-row--{len(r)}" data-reveal-row>{"".join(video(v, c) for v, c in r)}</div>'
        for r in rows)
    sections.append(f'''
    <section class="video-section" id="{sid}" aria-labelledby="{sid}-title">
      <div class="video-section__header reveal-title">
        <h2 id="{sid}-title">{html.escape(title)}</h2>
        <p>{desc_html}</p>
      </div>
      <div class="video-section__rows">{rows_html}</div>
    </section>''')

page = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- Staging site: keep search engines away. Remove this line only on the live site. -->
<meta name="robots" content="noindex, nofollow">
<title>Video · Farzad Shafai's creative portfolio</title>
<meta name="description" content="Video and editing work by Farzad Shafai: reels, photography tutorials, industrial films and more.">
<link rel="icon" type="image/png" href="/assets/img/favicon.png">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<link rel="preconnect" href="https://i.ytimg.com">
<!-- Colour for the browser bar above the page: matches the top edge of this page's hero -->
<meta name="theme-color" content="#c19f6d">
<style>html {{ background: #c19f6d; }}</style>
<link rel="stylesheet" href="/assets/css/site.css">
<link rel="stylesheet" href="/assets/css/video.css">
<script>document.documentElement.classList.add('js')</script>
</head>
<body>

{sprite}

{nav}

<div class="page">
  <header class="hero hero--video">
    <div class="hero__media"><img src="/assets/img/video/hero.webp" srcset="/assets/img/video/hero-1200.webp 1200w, /assets/img/video/hero.webp 1920w" sizes="(max-width: 640px) 1000px, 100vw" alt="Handwritten note on paper reading “I really wanna do something, I just don’t know what!”, with a sad face, a signature and a pen" fetchpriority="high"></div>
  </header>

  <div class="page-title">
    <a class="page-title__home" href="/" aria-label="Home"><img class="page-title__avatar" src="/assets/img/home/avatar.webp" alt="Portrait of Farzad Shafai" width="128" height="128"></a>
    <h1 class="page-title__text">
      <span class="page-title__name">Farzad Shafai</span>
      <span class="page-title__sub">video editing<span class="visually-hidden"> portfolio</span></span>
    </h1>
  </div>

  <main class="body body--video">
    <div class="back"><a class="back__btn" href="/"><svg aria-hidden="true"><use href="#i-back"/></svg>Go back</a></div>
    {''.join(sections)}
  </main>

  {footer}
</div>

<script src="/assets/js/site.js" defer></script>
<script src="/assets/js/dock.js" defer></script>
<script src="/assets/js/video.js" defer></script>
</body>
</html>
'''

os.makedirs(os.path.join(ROOT, 'video'), exist_ok=True)
open(os.path.join(ROOT, 'video/index.html'), 'w').write(page)
print('wrote video/index.html', len(page))
