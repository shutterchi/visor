#!/usr/bin/env python3
"""Builds ui-ux/index.html from the Figma design (UIUX - Desktop/Tablet/Mobile, components "new roots" and
"reloTrack" in the UI UX section). Shared parts (icon sprite, nav, footer) are copied from index.html.
Run from the repository root:  python3 _build/build_uiux.py  (then python3 _build/stamp.py)
"""
import os
from brand_marks import NEWROOTS, RELOTRACK

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
home = open(os.path.join(ROOT, 'index.html')).read()

def between(start, end):
    a = home.index(start)
    b = home.index(end, a) + len(end)
    return home[a:b]

sprite = between('<svg width="0" height="0"', '</svg>')
sprite = sprite.replace('</svg>', '''  <symbol id="i-back" viewBox="0 0 24 24"><path d="M5.17 12.42l5.25 5.4a.58.58 0 0 0 .83-.85L6.99 12.6h11.43a.6.6 0 0 0 0-1.2H6.99l4.26-4.38a.6.6 0 0 0-.83-.85l-5.25 5.4a.6.6 0 0 0 0 .85z" fill="currentColor" stroke="currentColor" stroke-width=".4"/></symbol>
</svg>''')
nav = between('<nav class="nav"', '</nav>').replace(' aria-current="page"', '')
footer = between('<footer class="footer">', '</footer>')

IMG = '/assets/img/ui-ux/'

def shot(src, w, h, alt):
    return (f'<figure class="uiux-shot reveal-item"><img src="{IMG}{src}" width="{w}" height="{h}" '
            f'alt="{alt}" loading="lazy" decoding="async"></figure>')

newroots = f'''
    <section class="uiux-project" id="new-roots" aria-labelledby="new-roots-title">
      <div class="uiux-project__header reveal-title">
        <h2 id="new-roots-title">new roots</h2>
        <p>“<strong>new roots</strong> is a human-centered, inclusive platform that brings together step-by-step guidance and essential information needed for settling into a new life in Sweden, in one simple, intuitive experience. Our goal is to become every immigrant’s main source of information, confidence and comfort.”</p>
        <p>As the creative director and one of the founders, I have been the hands-on leader to the design team, building everything from scratch.</p>
      </div>
      {shot('newroots-home.webp', 1280, 877, 'The new roots home page: a honeycomb of colourful category tiles (wizard, migration, housing, money, work, school, health, legal, culture) above the welcome text “we lived to tell the tale…”')}
      <div class="uiux-project__text reveal-title">
        <p>My and my team’s first goal was to turn a cold, dry and serious journey into a smooth, calm, and reassuring one.<br>
        Every design decision has been made to achieve this single goal.<br>
        Small letters, fun fonts, simple icons, color coding and white space. These are all careful, calculated steps to eliminate mental exhaustion for our users who were looking for clear guides on how to navigate an unknown world.</p>
      </div>
      <div class="uiux-more reveal-title"><a class="btn" href="/ui-ux/newroots/">{NEWROOTS}View the new roots case study <svg aria-hidden="true"><use href="#i-arrow"/></svg></a></div>
    </section>'''

relotrack = f'''
    <section class="uiux-project" id="relotrack" aria-labelledby="relotrack-title">
      <div class="uiux-project__header reveal-title">
        <h2 id="relotrack-title">reloTrack</h2>
        <p>"<strong>reloTrack</strong> is designed to streamline the intricate process of machinery relocation. From disassembly to reassembly, this platform ensures that every component is meticulously tracked and managed. The use of advanced QR code technology in reloTrack not only simplifies tracking but also enhances the overall efficiency and accuracy of the relocation process."</p>
        <p>I joined the team as the UI/UX designer a few months after they started. The product had no design and was nothing but black text on white background. I started the design-overhaul with the web app (admin panel), and then moved on to the android and iOS app and an intricate landing page.</p>
      </div>
      {shot('relotrack-people.webp', 1438, 1024, 'The reloTrack admin panel: the People page, grouped by project, with team member cards and a role menu open')}
      <div class="uiux-displays" data-reveal-row>
        <img class="reveal-item" src="{IMG}relotrack-display-3.webp" width="1280" height="1030" alt="reloTrack on a desktop screen: the People page" loading="lazy" decoding="async">
        <img class="reveal-item" src="{IMG}relotrack-display-2.webp" width="1280" height="1030" alt="reloTrack on a desktop screen: exporting projects, with the progress of each export" loading="lazy" decoding="async">
        <img class="reveal-item" src="{IMG}relotrack-display-1.webp" width="1280" height="1029" alt="reloTrack on a desktop screen: a project’s containers, with photos of the packed machinery" loading="lazy" decoding="async">
      </div>
      <div class="uiux-project__text reveal-title">
        <p>Over time, I started developing a design system on the side which I gradually applied to the design and development.</p>
      </div>
      <div class="uiux-more reveal-title"><a class="btn" href="/ui-ux/relotrack/">{RELOTRACK}View the reloTrack case study <svg aria-hidden="true"><use href="#i-arrow"/></svg></a></div>
    </section>'''

page = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- Staging site: keep search engines away. Remove this line only on the live site. -->
<meta name="robots" content="noindex, nofollow">
<title>UI/UX Design · Farzad Shafai's creative portfolio</title>
<meta name="description" content="UI/UX design by Farzad Shafai: new roots, a platform for settling into a new life in Sweden, and reloTrack, a machinery relocation tracking app.">
<link rel="icon" type="image/png" href="/assets/img/favicon.png">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<!-- Colour for the browser bar above the page: matches the top edge of this page's hero -->
<meta name="theme-color" content="#1d243f">
<style>html {{ background: #1d243f; }}</style>
<link rel="stylesheet" href="/assets/css/site.css">
<link rel="stylesheet" href="/assets/css/ui-ux.css">
<script>document.documentElement.classList.add('js')</script>
</head>
<body>

{sprite}

{nav}

<div class="page">
  <header class="hero hero--uiux">
    <div class="hero__media"><img src="{IMG}hero.webp" srcset="{IMG}hero-1200.webp 1200w, {IMG}hero.webp 2560w" sizes="(max-width: 640px) 800px, 100vw" alt="A collage of design system components: buttons, toggles, sliders, text styles, cards, lists and input fields" fetchpriority="high"></div>
  </header>

  <div class="page-title">
    <a class="page-title__home" href="/" aria-label="Home"><img class="page-title__avatar" src="/assets/img/home/avatar.webp" alt="Portrait of Farzad Shafai" width="128" height="128"></a>
    <h1 class="page-title__text">
      <span class="page-title__name">Farzad Shafai</span>
      <span class="page-title__sub">ui / ux design</span>
    </h1>
  </div>

  <main class="body body--uiux">
    <div class="back"><a class="back__btn" href="/"><svg aria-hidden="true"><use href="#i-back"/></svg>Go back</a></div>
    {newroots}
    {relotrack}
  </main>

  {footer}
</div>

<script src="/assets/js/site.js" defer></script>
<script src="/assets/js/dock.js" defer></script>
</body>
</html>
'''

os.makedirs(os.path.join(ROOT, 'ui-ux'), exist_ok=True)
open(os.path.join(ROOT, 'ui-ux/index.html'), 'w').write(page)
print('wrote ui-ux/index.html', len(page))
