#!/usr/bin/env python3
"""Builds the case study pages: ui-ux/newroots/ and ui-ux/relotrack/.
Text comes from the Figma frames "UIUX / newroots" and "UIUX / relotrack", shortened for the web.
Shared parts (icon sprite, nav, footer) are copied from index.html.
Run from the repository root:  python3 _build/build_case_studies.py  (then python3 _build/stamp.py)
"""
from brand_marks import NEWROOTS, RELOTRACK
import html, json, math, os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
home = open(os.path.join(ROOT, 'index.html')).read()
esc = lambda s: html.escape(s, quote=True)

def between(start, end):
    a = home.index(start)
    b = home.index(end, a) + len(end)
    return home[a:b]

sprite = between('<svg width="0" height="0"', '</svg>').replace('</svg>', '''  <symbol id="i-back" viewBox="0 0 24 24"><path d="M5.17 12.42l5.25 5.4a.58.58 0 0 0 .83-.85L6.99 12.6h11.43a.6.6 0 0 0 0-1.2H6.99l4.26-4.38a.6.6 0 0 0-.83-.85l-5.25 5.4a.6.6 0 0 0 0 .85z" fill="currentColor" stroke="currentColor" stroke-width=".4"/></symbol>
  <symbol id="i-chevron-left" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
  <symbol id="i-chevron-right" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
</svg>''')
nav = between('<nav class="nav"', '</nav>').replace(' aria-current="page"', '')
footer = between('<footer class="footer">', '</footer>')
IMG = '/assets/img/case-studies/'

# ---------- Building blocks ----------
def size(name):
    with Image.open(os.path.join(ROOT, 'assets/img/case-studies', name + '.webp')) as im:
        return im.size

def photos(items, title):
    """The lightbox list for a section: [(name, alt), ...]"""
    out = []
    for n, alt in items:
        w, h = size(n)
        out.append({'src': f'{IMG}{n}.webp', 'thumb': f'{IMG}{n}-t.webp', 'w': w, 'h': h, 'alt': alt})
    return f'data-photos="{esc(json.dumps(out, ensure_ascii=False))}" data-title="{esc(title)}"'

def tile(name, alt, idx, cls='cs-shot', eager=False):
    w, h = size(name)
    load = 'fetchpriority="high"' if eager else 'loading="lazy"'
    return (f'<button class="tile {cls}" type="button" data-index="{idx}" aria-label="Enlarge: {esc(alt)}">'
            f'<img src="{IMG}{name}.webp" width="{w}" height="{h}" alt="{esc(alt)}" {load} decoding="async"></button>')

def section(sid, title, body, intro='', attrs=''):
    ps = ''.join(f'<p>{p}</p>' for p in ([intro] if isinstance(intro, str) else intro) if p)
    return f'''
    <section class="cs-section" id="{sid}" aria-labelledby="{sid}-title" {attrs}>
      <div class="cs-head reveal-title"><h2 id="{sid}-title">{title}</h2>{ps}</div>
      {body}
    </section>'''

def notes(items, cols=2):
    """Plain title and text in columns, like the sub-sections on the Visual Design page"""
    return f'<div class="cs-notes reveal-title" style="--cols:{cols}">' + ''.join(f'<div><h3>{t}</h3><p>{p}</p></div>' for t, p in items) + '</div>'

def stats(items, cols=3):
    return f'<div class="cs-stats" style="--cols:{cols}">' + ''.join(
        f'<div class="cs-stat"><b data-count="{esc(n)}">{n}</b><span>{l}</span></div>' for n, l in items) + '</div>'

def facts(items):
    return '<div class="cs-facts reveal-title">' + ''.join(f'<div><span>{a}</span><b>{b}</b></div>' for a, b in items) + '</div>'

def quote(text, cite='', accent=False):
    c = f'<cite>{cite}</cite>' if cite else ''
    return f'<blockquote class="cs-quote{" cs-quote--accent" if accent else ""}"><p>{text}</p>{c}</blockquote>'

def split_viewer(tabs, stacked=False):
    """Tabs in a box with the text below them (1/3), the screen next to them (2/3). tabs: [(label, name, alt, text)]
    stacked: tabs and text on top, the screen below at full width (for wide screens with good proportions), with the tabs from the reloTrack design system"""
    t = ''.join(f'<button class="cs-tab" type="button" role="tab" aria-selected="false">{l}<span class="cs-tab__bar"></span></button>' for l, *_ in tabs)
    x = ''.join(f'<p>{txt}</p>' for *_, txt in tabs)
    p = ''.join(f'<div role="tabpanel">{tile(n, alt, i)}</div>' for i, (l, n, alt, txt) in enumerate(tabs))
    return f'<div class="cs-viewer cs-viewer--{"stacked" if stacked else "split"}"><div class="cs-side"><div class="{"rt-line-tabs" if stacked else "cs-tabs"}" role="tablist">{t}</div><div class="cs-stage">{x}</div></div><div class="cs-stage">{p}</div></div>'

# The hero of each page: picture, extra classes, and the colour of the browser bar above it
HERO = {
    'newroots': dict(img='hero-newroots', cls=' hero--newroots', title='', bar='#5f7088',
                     alt='Parts of the new roots design system: category hexagons, page headers, article cards, the share window, filter buttons and the honeycomb menu'),
    'relotrack': dict(img='hero', cls='', title='', bar='#1d243f',
                      alt='A collage of design system components: buttons, toggles, sliders, text styles, cards, lists and input fields'),
}

def page(slug, title, desc, accent, sections, toy):
    hero = HERO[slug]
    out = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- Staging site: keep search engines away. Remove this line only on the live site. -->
<meta name="robots" content="noindex, nofollow">
<title>{title} case study · Farzad Shafai's creative portfolio</title>
<meta name="description" content="{desc}">
<link rel="icon" type="image/png" href="/assets/img/favicon.png">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<meta name="theme-color" content="{hero['bar']}">
<style>html {{ background: {hero['bar']}; }}</style>
<link rel="stylesheet" href="/assets/css/site.css">
<link rel="stylesheet" href="/assets/css/photography.css">
<link rel="stylesheet" href="/assets/css/ui-ux.css">
<link rel="stylesheet" href="/assets/css/case-study.css">
<script>document.documentElement.classList.add('js')</script>
</head>
<body>

{sprite}

{nav}

<div class="page">
  <header class="hero hero--uiux{hero['cls']}">
    <div class="hero__media"><img src="/assets/img/ui-ux/{hero['img']}.webp" srcset="/assets/img/ui-ux/{hero['img']}-1200.webp 1200w, /assets/img/ui-ux/{hero['img']}.webp 2560w" sizes="(max-width: 640px) 800px, 100vw" alt="{hero['alt']}" fetchpriority="high"></div>
  </header>

  <div class="page-title{hero['title']}">
    <a class="page-title__home" href="/" aria-label="Home"><img class="page-title__avatar" src="/assets/img/home/avatar.webp" alt="Portrait of Farzad Shafai" width="128" height="128"></a>
    <h1 class="page-title__text">
      <span class="page-title__name">Farzad Shafai</span>
      <span class="page-title__sub">ui / ux design<span class="visually-hidden">: {title} case study</span></span>
    </h1>
  </div>

  <main class="body body--cs">
    <div class="back"><a class="back__btn" href="/ui-ux/"><svg aria-hidden="true"><use href="#i-back"/></svg>Go back</a></div>
    <div class="cs" style="--accent:{accent}">
    {"".join(sections)}
    </div>
  </main>

  {footer}
</div>

{toy}

<script src="/assets/js/site.js" defer></script>
<script src="/assets/js/dock.js" defer></script>
<script src="/assets/js/lightbox.js" data-smudge="/assets/js/smudge.js" defer></script>
<script src="/assets/js/case-study.js" defer></script>
<script src="/assets/js/toy.js" defer></script>
</body>
</html>
'''
    os.makedirs(os.path.join(ROOT, 'ui-ux', slug), exist_ok=True)
    open(os.path.join(ROOT, 'ui-ux', slug, 'index.html'), 'w').write(out)
    print('wrote', slug, len(out))

# ---------- new roots ----------
# Colour tokens, sampled from the "Tokens" slide in Figma: steps 10, 20, 40, 60, 80, 90
SCALES = {
    'migration': ['#f5fcef', '#e3f7d4', '#ccf1b1', '#59b31a', '#31620e', '#122405'],
    'housing':   ['#effcf6', '#d4f7e6', '#b1f1d1', '#1ab266', '#0e6238', '#052414'],
    'money':     ['#eff9fc', '#d4eef7', '#b1e1f1', '#1a8cb3', '#0e4d62', '#051c24'],
    'work':      ['#f0effc', '#d7d4f7', '#b6b1f1', '#3c3399', '#211c54', '#0c0a1f'],
    'school':    ['#fbeffc', '#f5d4f7', '#ecb1f1', '#9929a3', '#54175a', '#1f0821'],
    'health':    ['#fceff2', '#f7d4da', '#f1b1bc', '#b31a33', '#620e1c', '#24050a'],
    'legal':     ['#fdf4ef', '#f9e0d3', '#f4c6af', '#b94b15', '#66290c', '#250f04'],
    'culture':   ['#fdfbee', '#faf3d1', '#f6eaac', '#c8a705', '#6e5c03', '#282101'],
}
# The real shapes, exported from Figma: the category hexagon (140 x 153) with its icon and label, and the logo's hexagon
SHAPES = json.load(open(os.path.join(ROOT, '_build/newroots-shapes.json')))
shape_defs = ('<svg width="0" height="0" style="position:absolute" aria-hidden="true">'
    + f'<symbol id="nr-hex" viewBox="0 0 140 153"><path d="{SHAPES["hexagon"]}"/></symbol>'
    + ''.join(f'<symbol id="nr-{c}" viewBox="0 0 140 153">' + ''.join(f'<path d="{d}"{" fill-rule=" + chr(34) + "evenodd" + chr(34) if eo else ""}/>' for d, eo in SHAPES['glyphs'][c]) + '</symbol>' for c in SCALES)
    + '</svg>')

def hive(interactive=False, glyphs=True):
    """Category hexagons in two rows, like the new roots home page: 148 across, and 125.1 down so the gap is 8 on every side"""
    out = []
    for i, c in enumerate(SCALES):
        r, col = divmod(i, 4)
        x, y = col * 148 + (74 if r else 0), r * 125.1
        a = f' tabindex="0" role="button" aria-label="{c}" data-scale="{",".join(SCALES[c])}"' if interactive else ''
        g = f'<use class="hex__glyph" href="#nr-{c}" x="{x}" y="{y}" width="140" height="153"/>' if glyphs else ''
        out.append(f'<g class="hex" data-name="{c}"{a}><use class="hex__shape" href="#nr-hex" x="{x}" y="{y}" width="140" height="153" fill="{SCALES[c][2]}"/>{g}</g>')
    return f'<svg viewBox="0 0 658 278.1" aria-hidden="{"false" if interactive else "true"}">{"".join(out)}</svg>'

topics = ['taxes', 'healthcare', 'housing', 'permits', 'personnummer', 'BankID', 'bank account', 'renting', 'finding work', 'school',
          'insurance', 'legal help', 'culture', 'diplomas', 'unions', 'a dentist', 'expat groups', 'translation', 'daycare', 'citizenship']
scatter = ('<div class="cs-scatter" role="img" aria-label="Twenty scattered websites come together into one honeycomb">'
           + ''.join(f'<div class="cs-scatter__win"><span>{t}</span><i></i><i></i></div>' for t in topics)
           + f'<div class="cs-scatter__hive">{hive(glyphs=False)}</div>'
           + '<p class="cs-scatter__label">More than twenty websites</p><p class="cs-scatter__label cs-scatter__label--after">One place</p></div>')

# Each role points to one step in light mode and another in dark mode (page 15 of the case study PDF; 90 is in the Figma variables, categories/90, but not in the PDF)
STEPS = [10, 20, 40, 60, 80, 90]
ROLES = [('10', 10, 90), ('20', 20, 80), ('positive', 40, 60), ('negative', 60, 40), ('80', 80, 20), ('90', 90, 10)]
strip = lambda n, m: f'<span class="cs-roles__strip" data-side="{m}">' + ''.join(f'<i style="background:{v[STEPS.index(n)]}"></i>' for v in SCALES.values()) + '</span>'
grid = ('<div class="cs-roles" role="img" aria-label="Every role and its colours in light mode and in dark mode. Positive is a soft shade in light mode and a bright one in dark mode.">'
        '<b></b><em data-side="light">Light</em><em data-side="dark">Dark</em>'
        + ''.join(f'<b>{r}<small>{a} → {b}</small></b>{strip(a, "light")}{strip(b, "dark")}' for r, a, b in ROLES) + '</div>')
demo = '<div class="cs-demo">' + ''.join(
    f'<div class="cs-demo__card" data-cat="{c}"><b>{c}</b><i></i><i></i><u>open</u></div>' for c in ('migration', 'money', 'school', 'culture')) + '</div>'
tokens = (f'<div class="cs-tokens reveal-title" data-scales="{esc(json.dumps(SCALES))}">'
          f'<div class="cs-tokens__text"><h3>One token, two modes</h3><p>Every colour has a role, and each role points to one step of the scale in light mode and another one in dark mode. “Positive”, for example, is a soft shade in light mode and a bright one in dark mode. So every category adapts without new colours.</p>'
          f'<div class="cs-toggle" role="group" aria-label="Colour mode"><button type="button" data-mode="light" aria-pressed="true">Light</button><button type="button" data-mode="dark" aria-pressed="false">Dark</button></div></div>'
          f'{grid}{demo}</div>')

def fit():
    """The logo's sharp grid with one empty place, and the soft hexagon that belongs there.
    Proportions measured on the logo: the grid repeats every 197.5, its lines are 11 wide.
    The hexagon is 146 wide there; here it is 168, because it looked too small on its own."""
    w = 118; R = w / math.sqrt(3); W, H = 872, 380
    k = w / 197.5; mw = 168 * k; ms = mw / 99.08; mh = 108.27 * ms
    hexa = lambda cx, cy: ' '.join(f'{cx + R * math.sin(math.radians(60 * i)):.1f},{cy - R * math.cos(math.radians(60 * i)):.1f}' for i in range(6))
    cells, home_c = [], None
    for r in range(-1, 5):
        for col in range(-1, 9):
            cx = col * w + (w / 2 if r % 2 else 0); cy = r * R * 1.5 + H / 2 - R * 1.5
            if r == 1 and col == 5: home_c = (cx, cy)
            cells.append(f'<polygon points="{hexa(cx, cy)}"/>')
    cx, cy = home_c
    # The colours of the grid, sampled from the logo
    glows = [(330, 120, 210, '#2cd87b'), (210, 240, 150, '#308240'), (640, 200, 260, '#196a9a'), (860, 60, 230, '#143c79'), (40, 60, 220, '#11567e'), (500, 340, 220, '#1c6a74'), (60, 360, 190, '#1e5053')]
    g = ''.join(f'<radialGradient id="fit-g{i}" gradientUnits="userSpaceOnUse" cx="{x}" cy="{y}" r="{r}"><stop offset="0" stop-color="{c}"/><stop offset="1" stop-color="{c}" stop-opacity="0"/></radialGradient>' for i, (x, y, r, c) in enumerate(glows))
    return (f'<div class="cs-fit" role="img" aria-label="The new roots hexagon finds its place in a honeycomb"><svg viewBox="0 0 {W} {H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'
            f'<defs>{g}<mask id="fit-lines" maskUnits="userSpaceOnUse" x="0" y="0" width="{W}" height="{H}"><g fill="none" stroke="#fff" stroke-width="{11 * k:.1f}">{"".join(cells)}</g></mask>'
            f'<linearGradient id="fit-fill" x1=".12" y1=".1" x2=".88" y2=".9"><stop offset="0" stop-color="#6cffcc"/><stop offset="1" stop-color="#6ed8ff"/></linearGradient></defs>'
            f'<g mask="url(#fit-lines)"><rect width="{W}" height="{H}" fill="#17506f"/>' + ''.join(f'<rect width="{W}" height="{H}" fill="url(#fit-g{i})"/>' for i in reversed(range(len(glows))))
            + f'</g><g class="piece" data-dx="-354" data-dy="68" data-c="{cx:.1f} {cy:.1f}"><path transform="translate({cx - mw / 2:.2f} {cy - mh / 2:.2f}) scale({ms:.4f})" d="{SHAPES["mark"]}" fill="url(#fit-fill)"/></g></svg></div>')

GD = '/assets/img/graphic-design/'
def gd_size(path):
    with Image.open(os.path.join(ROOT, 'assets/img/graphic-design', path + '.webp')) as im: return im.size
def photos_gd(items, title):
    out = [{'src': f'{GD}{n}.webp', 'thumb': f'{GD}{n}-m.webp', 'w': gd_size(n)[0], 'h': gd_size(n)[1], 'alt': a} for n, a in items]
    return f'data-photos="{esc(json.dumps(out, ensure_ascii=False))}" data-title="{esc(title)}"'
def row(items):
    out = []
    for i, (n, a) in enumerate(items):
        w, h = gd_size(n)
        out.append(f'<button class="tile reveal-item" type="button" data-index="{i}" aria-label="Enlarge: {esc(a)}" style="flex:{w / h:.4f} 1 0;aspect-ratio:{w}/{h}"><img src="{GD}{n}-m.webp" alt="{esc(a)}" loading="lazy" decoding="async"></button>')
    return '<div class="cs-row" data-reveal-row>' + ''.join(out) + '</div>'
nr_brand = [('new-roots/01', 'new roots logo over a honeycomb pattern'), ('new-roots/05', 'Invitation to the Roots and Routes event'), ('new-roots/08', 'Networking bingo card made of hexagons'), ('new-roots/10', 'Roll-up banner with the new roots logo')]

NR_SYSTEM = 'Components from the new roots design system: category hexagons, headers, tags, cards and a share dialog'
NR_HOME = 'new roots home page: the honeycomb of categories'
nr_screens = [
    ('Category', 'nr-category', 'new roots category page: migration, with its own honeycomb and introduction', 'Each category opens with its own honeycomb and a short, plain introduction.'),
    ('Article', 'nr-article', 'new roots article about permanent right of residence, with the table of contents, the TL;DR and an expert', 'Every article starts with a TL;DR and keeps the same structure, so you can skim it.'),
    ('Expert', 'nr-expert', 'new roots expert profile page', 'Every expert is vetted and has a page with their background, contact details and related content.'),
]
NR_ON = {'Desktop': 'new roots home page on desktop', 'Tablet': 'new roots home page on a tablet', 'Landscape': 'new roots home page on a phone held sideways', 'Portrait': 'new roots home page on a phone'}
nr_devices = [('nr-home', 'Desktop', 1841 / 1300), ('nr-tablet', 'Tablet', 800 / 1290), ('nr-landscape', 'Landscape', 605 / 1305), ('nr-portrait', 'Portrait', 375 / 1417)]

nr = [
    shape_defs + f'''
    <section class="cs-section" id="overview" aria-labelledby="overview-title" {photos([('nr-home', NR_HOME)], 'new roots')}>
      <div class="cs-head reveal-title"><h2 id="overview-title">new roots</h2>
      <p>new roots is a human-centred platform that helps newcomers settle into a new life in Sweden, one clear step at a time.</p>
      <p>I am a co-founder and the creative director. We are four co-founders, and I also led our UI/UX and video interns. We started in October 2025 and soft-launched at <a class="cs-link" href="https://newroots.se" target="_blank" rel="noopener">newroots.se</a> in June 2026.</p></div>
      <div class="reveal-title">{tile('nr-home', NR_HOME, 0)}</div>
    </section>''',
    section('problem', 'The problem', scatter + notes([
        ('Scattered and unclear', 'Guidance on taxes, healthcare, housing and permits is spread over many websites, and it is not always consistent.'),
        ('Mostly in Swedish', 'Many official resources are only in Swedish, and several do not work well with machine translation.'),
        ('Hard to feel at home', 'Newcomers struggle to build a social network and often depend on scattered expat groups.')], 3)
        + quote('How might we help newcomers find clear, trustworthy guidance and feel at home in Sweden, from the moment they decide to move?')),
    section('research', 'Research',
        notes([
        ('The personnummer is the first domino', 'Without a personnummer, BankID and a bank account, people cannot rent, bank or log in. So our guides start there.'),
        ('People want a roadmap', 'People in our survey asked for one clear order of steps, which led to step-by-step guides.'),
        ('The process is the barrier', 'Even people who speak Swedish struggle with how things work. Many also rely on browser translation, which cannot read text in images. So we write in plain English and keep text out of images.'),
        ('Edge cases have no answers', 'Questions about diplomas, unions or finding a dentist could not be answered online. So every article has FAQs, and there are experts people can contact.'),
        ('Belonging comes from peers', 'Friends made people feel at home, which led to events, the community and the podcast.'),
        ('Trust is earned through clarity', 'Every article shows its author, its date and, where possible, its sources.')], 2)
        + quote('“Making friends with Swedish people is harder than sending a human to Mars and living there.”', 'Survey participant'),
        'We started with a survey, a competitor review and keyword research. They gave us eight proto-personas and a journey map, and six findings that shaped the product.'),
    section('architecture', 'Information architecture',
        f'<div class="cs-hive reveal-title">{hive(interactive=True)}<div class="cs-scale" aria-hidden="true">' + ''.join(f'<i>{n}</i>' for n in (10, 20, 40, 60, 80, 90)) + '</div><p class="cs-hive__name" data-default="Pick a category"></p></div>',
        'The structure changed three times as we learned how newcomers think about their problems. Four broad sections became life areas, because that is how people describe what they need. Today there are eight, each with its own colour, so you always know where you are. The hexagons echo the logo, so the brand and the navigation become the same thing.'),
    section('brand', 'Brand identity', fit() + row(nr_brand),
        'When a plant moves to new soil, it needs time, care and the right conditions to grow new roots. So does every newcomer. The logo is a rounded hexagon: in a honeycomb, every piece fits, just like a newcomer finding their place. The voice is friendly, never like a government office.',
        photos_gd(nr_brand, 'new roots, brand identity')),
    section('design-system', 'Design system', f'<div class="reveal-title">{tile("nr-system", NR_SYSTEM, 0)}</div>' + tokens,
        'We are not rushing to build a full design system, because the product does not need one yet. Instead, it grows one component at a time, as new pages ask for them. Underneath are more than 450 variables, 41 icons and a six-step colour scale for each of the eight categories.',
        photos([('nr-system', NR_SYSTEM)], 'new roots, design system')),
    section('screens', 'Key screens', split_viewer(nr_screens), attrs=photos([(n, a) for _, n, a, _ in nr_screens], 'new roots screens')),
    section('responsive', 'Responsive design',
        '<div class="cs-devices" data-steps>' + ''.join(f'<div class="cs-device" style="flex:{r:.3f} 1 0;--i:{i}">{tile(n, NR_ON[l], i)}<span>{l}</span></div>' for i, (n, l, r) in enumerate(nr_devices)) + '</div>',
        'Four breakpoints. On phones the honeycomb takes up less height, and the footer folds into an accordion.',
        photos([(n, NR_ON[l]) for n, l, _ in nr_devices], 'new roots, responsive')),
    section('status', 'Status and next steps', '',
        ['new roots soft-launched in June 2026 at the Roots and Routes event, and our content team has published more than 130 articles so far. The admin panel they use was my idea: I mapped out its structure and supervised the intern who built it.',
         'Next, we will run moderated tests with 10 to 20 newcomers. They will show us how quickly people find a guide, where they get confused, and what they search for but cannot find. The goal is simple: newcomers find what they need on their own.']),
    section('learned', 'What I learned', notes([
        ('Good design goes unnoticed', 'When the design does its job, people simply find their way. They follow the colours without having to think about them.'),
        ('Look at data, not opinions', 'The survey changed our categories and pushed me towards the podcast. Opinions, including my own, are a good starting point, but data should make the final call.'),
        ('Delegating is not letting go', 'Leading the interns taught me that handing over work does not mean stepping away. Often it means being even more involved: setting the direction, answering questions and reviewing every step.'),
        ('The canvas is only part of the job', 'Besides UI/UX, I cover video, marketing material and board meetings. Some weeks went by without me drawing a single line, because meetings, the team and reviews came first.')], 2)
        + '''<div class="cs-more reveal-title">
        <a class="btn" href="/ui-ux/relotrack/">''' + RELOTRACK + '''Next: reloTrack<svg aria-hidden="true"><use href="#i-arrow"/></svg></a></div>'''),
]
# The floating button (assets/js/toy.js): the logo's own hexagon
nr_toy = (f'<a class="toy toy--newroots" data-toy="newroots" href="/assets/pdf/Farzad-Shafai-Case-Study-new-roots.pdf" target="_blank" rel="noopener" aria-label="Full PDF: the new roots case study">'
          f'<span class="toy__body"><svg viewBox="0 0 99.08 108.27" aria-hidden="true"><defs><linearGradient id="toy-fill" x1="0" y1=".5" x2="1" y2=".5" gradientTransform="matrix(1 1 -1 0.7894 0.5 -0.3947)"><stop offset=".2" stop-color="#1b365a"/><stop offset=".8" stop-color="#172436"/></linearGradient></defs><path class="toy__shape" d="{SHAPES["mark"]}" fill="url(#toy-fill)"/></svg><span class="toy__label">Full<br>PDF</span></span></a>')
page('newroots', 'new roots', 'Case study: new roots, a human-centred platform that helps newcomers settle into a new life in Sweden. Research, information architecture, brand, design system and screens by Farzad Shafai.', '#1a8cb3', nr, nr_toy)

# ---------- reloTrack ----------
LOGO = json.load(open(os.path.join(ROOT, '_build/relotrack-logo.json')))
BLUE, GREEN, MAGENTA = '#0064d7', '#00926e', '#960796'
PARTS = (('tri', BLUE), ('sq', GREEN), ('ci', MAGENTA))
# The logo's lines, huge and faint: the same background texture the apps use
texture = '<g class="cs-move__texture" transform="translate(-20 -330) scale(3.4)">' + ''.join(f'<path d="{d}"/>' for k, _ in PARTS for d in LOGO[k]) + '</g>'
move = ('<div class="cs-move"><svg viewBox="0 0 640 270" role="img" aria-label="The reloTrack logo is taken apart, moved and put back together">' + texture
        + ''.join(f'<path class="cs-move__line" d="{d}" fill="{c}"/>' for k, c in PARTS for d in LOGO[k])
        + '<defs><linearGradient id="crate" x1="0" y1="0" x2="1" y2="1"><stop offset=".4" stop-color="#fff"/><stop offset="1" stop-color="#f1f1f1"/></linearGradient>'
        '<filter id="crate-shadow" x="-40%" y="-40%" width="180%" height="200%"><feGaussianBlur stdDeviation="7"/></filter><filter id="crate-edge" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.6"/></filter></defs>'
        # A white card with a soft shadow, like the cards in the web app
        '<g class="cs-move__box"><rect x="-60" y="-36" width="120" height="92" rx="16" fill="#1e1e23" opacity=".28" filter="url(#crate-shadow)"/>'
        '<rect x="-62" y="-46" width="124" height="92" rx="14" fill="#1e1e23" opacity=".22" filter="url(#crate-edge)"/>'
        '<rect x="-62" y="-46" width="124" height="92" rx="14" fill="url(#crate)"/>'
        # The QR code from Figma, at half size, in the top left corner of the box
        f'<path transform="translate(-51 -35) scale(.5)" fill="#1e1e23" fill-rule="evenodd" d="{"".join(json.load(open(os.path.join(ROOT, "_build/relotrack-qr.json"))))}"/></g>'
        + f'</svg><div class="cs-move__control"><button class="cs-move__play" type="button" aria-label="Play"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="is-play" d="M8.500 6.200v11.600l9.300-5.800z"/><path class="is-pause" d="M8.300 6.700v10.600M15.700 6.700v10.600"/></svg></button><div class="rt-slider"><i class="rt-slider__fill"></i><i class="rt-slider__knob"></i><input type="range" min="0" max="100" value="0" aria-label="Move the logo through a relocation"></div><div class="cs-move__steps"><span style="--c:{BLUE}">Dismantle</span><span style="--c:{MAGENTA}">Relocate</span><span style="--c:{GREEN}">Reassemble</span></div></div></div>')
# The app's own button: blue, green and danger, size medium. The three loading shapes are exported from its Loading state in Figma
loader = ('<svg viewBox="0 0 52 16" aria-hidden="true">' + ''.join(f'<path transform="translate({at})" fill-rule="evenodd" d="{d}"/>' for at, d in json.load(open(os.path.join(ROOT, '_build/relotrack-loader.json')))) + '</svg>')
meanings = '<div class="cs-meanings reveal-title">' + ''.join(f'<button class="rt-btn" type="button" style="--bg:{c}"><span>{t}</span>{loader}</button>' for c, t in ((BLUE, 'Blue informs'), (GREEN, 'Green confirms'), (MAGENTA, 'Magenta cancels'))) + '</div>'

qr = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M3 3h8v8H3V3zm2 2v4h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zM3 13h8v8H3v-8zm2 2v4h4v-4H5zm8-2h3v3h-3v-3zm5 0h3v3h-3v-3zm-2.500 3h3v3h-3v-3zM13 18h3v3h-3v-3zm5 0h3v3h-3v-3z"/></svg>'
# Names taken from the app's own container screen
nodes = [(0, '01. 40 ft. OT', 'container'), (1, 'Wooden Crate 37', 'package'), (2, 'cBelt', 'part'), (3, 'cBeltEComponents', 'part'), (3, 'cBeltDisplayHolder', 'part'), (2, 'cPanelPartB', 'part'), (1, 'Wooden Crate 92', 'package'), (2, 'GripBoltA234', 'part')]
tree = ('<div class="cs-tree">' + ''.join(f'<button class="cs-node" type="button" data-lvl="{l}" style="--lvl:{l}">{qr}{n}<small>{d}</small></button>' for l, n, d in nodes)
        + '<p class="cs-tree__hint">Pick any item to see where it belongs.</p></div>')

lights = ('<div class="cs-lights reveal-title"><div class="cs-lights__bar"><p data-on="Factories are dark. Try switching off the lights." data-off="Much easier on the eyes. Dark mode was part of the design from day one.">Factories are dark. Try switching off the lights.</p>'
          '<button class="cs-switch" type="button" role="switch" aria-checked="true" aria-label="Factory lights"><i></i></button></div>'
          + notes([
              ('Workers wear gloves', 'They have to take them off to use a phone, so every task needs as few steps as possible.'),
              ('Phones break on site', 'Workers choose cheaper Android phones for a rough site, so we designed for Android first.'),
              ('Managers could not see the site', 'They could only watch boxes being filled. The web app shows them what is happening.'),
              ('Months pass between the two ends', 'Projects are handed off with all their data. Assemblers can read, but not change anything.')], 2).replace(' reveal-title', '') + '</div>')

rt_phones = [
    ('rt-ph-login', 'Scan from the menu', 'reloTrack app menu with a large tap-to-scan QR button'),
    ('rt-ph-tree', 'Parts and their children', 'reloTrack app: a tree of parts and their children'),
    ('rt-ph-part', 'Every part, measured', 'reloTrack app: part details with its size, weight, package and container'),
    ('rt-ph-photos', 'Photos saved to the part', 'reloTrack app: selecting photos of a package'),
    ('rt-ph-plan', 'Limits you can see', 'reloTrack app: the plan, storage and QR codes left'),
    ('rt-ph-profile', 'Profile', 'reloTrack app: editing contact details'),
]
phones = ('<div class="cs-phones-wrap"><div class="cs-phones" data-steps tabindex="0" role="group" aria-label="Screens of the mobile app">'
          + ''.join(f'<div class="cs-phone" style="--i:{i}">{tile(n, a, i)}<span>{l}</span></div>' for i, (n, l, a) in enumerate(rt_phones))
          + '</div><div class="cs-phones-nav"><button type="button" data-dir="-1" aria-label="Previous screens"><svg width="20" height="20" aria-hidden="true"><use href="#i-chevron-left"/></svg></button><button type="button" data-dir="1" aria-label="More screens"><svg width="20" height="20" aria-hidden="true"><use href="#i-chevron-right"/></svg></button></div></div>')

RT_PEOPLE = 'reloTrack web app: people by project, with a role menu open'
rt_web = [
    ('Containers', 'rt-containers', 'reloTrack web app: the containers of a project, with photos and documents', 'Every container, document and photo of a project, from a desk far away from the site.'),
    ('Exports', 'rt-web-export', 'reloTrack web app: exporting projects, with the progress of each export', 'When the dismantling is done, a project is handed off with all its images and data. It only takes a phone number.'),
    ('Subscription', 'rt-web-subs', 'reloTrack web app: changing storage and seats of a subscription', 'Quotas change colour as they fill up, so admins can act before work stops.'),
]
rt_pages = [('rt-web-dismantle', 'Dismantling', 'reloTrack website: the dismantling page, in blue', BLUE), ('rt-web-relocation', 'Relocation', 'reloTrack website: the relocation page, in magenta', MAGENTA), ('rt-web-reassemble', 'Re-assembly', 'reloTrack website: the re-assembly page, in green', GREEN)]
changes = [
    ('People forgot where they were if interrupted mid-task.', 'A breadcrumb on every screen', 'From the camera to the details. People noticed it and were happy with it.'),
    ('They had to use workarounds to figure out where an existing part belonged.', 'A hierarchy tree', 'Parents, package and container, right in the details tab.'),
    ('The contact cards on the project page went unused.', 'An activity log', 'A live feed of everything logged. It was so useful that the company put it behind a paywall.'),
    ('Most people looked for a way to make the list bigger.', 'A full-screen list', 'It later held batch editing and reporting tools.'),
    ('On the factory floor, people tapped the drawer handle instead of swiping.', 'A menu button', 'Planned, but not built while I was there.'),
]

rt = [
    f'''
    <section class="cs-section" id="overview" aria-labelledby="overview-title" {photos([('rt-people', RT_PEOPLE)], 'reloTrack')}>
      <div class="cs-head reveal-title"><h2 id="overview-title">reloTrack</h2>
      <p>Relocating machinery and whole factory lines, one QR code at a time.</p></div>
      {facts([('Role', 'Brand designer and UI/UX designer'), ('Team', 'Sole designer in a team of six'), ('Timeline', 'Late 2021 – October 2025'), ('Status', 'Live on the app stores and the web')])}
      <div class="reveal-title">{tile('rt-people', RT_PEOPLE, 0)}</div>
      <p class="reveal-title">A product by Centroid. I designed the web app, the Android app and the website, plus the brand identity, sixteen email templates and a design system.</p>
    </section>''',
    section('numbers', 'Production lines for a major German car maker, moved in four months',
        stats([('7', 'production lines dismantled'), ('2,000+', 'QR codes generated'), ('1,500+', 'parts catalogued'), ('10,000+', 'photos stored'), ('600+', 'packages prepared'), ('2,000+ t', 'of equipment moved')])),
    section('problem', 'The problem', f'''<div class="cs-split">{tree}<div class="cs-notes reveal-title" style="--cols:1"><div><h3>Everything is an entity</h3><p>A part, a package or a container. Each gets a QR code with its data and photos. Parts sit in a parent-and-child tree, so the structure of each machine survives the move.</p></div>
        <div><h3>Two companies, two ends of the journey</h3><p>One takes the line apart and logs every part. Two to five months later, the other scans each box to see what is inside.</p></div></div></div>''',
        'Relocating a production line means taking thousands of parts apart, packing them, shipping them and putting them back together somewhere else. Without one shared record, assets go missing, teams fall out of sync, and time and money leak away.'),
    section('site', 'What we learned on site', lights, 'The company needed the app for its own relocation work, so its project manager became our first user, interviewee and test subject.'),
    section('brand', 'Brand identity', move + meanings,
        'Tiny lines build simple shapes, and simple shapes build the whole, just like a machine is made of small parts. Each shape and colour stands for one phase of a relocation, and in the apps the same colours guide every action.'),
    section('mobile', 'Mobile app: built for the field', phones, 'Dismantlers work in noisy halls, often with gloves on, against a deadline. Scan a code, assign it, measure the part, done.', photos([(n, a) for n, _, a in rt_phones], 'reloTrack mobile app')),
    section('web', 'Web app: the big picture', split_viewer(rt_web, stacked=True), attrs=photos([(n, a) for _, n, a, _ in rt_web], 'reloTrack web app')),
    section('design-system', 'Design system', f'''<div class="reveal-title">{tile('rt-ds', 'Overview of the reloTrack design system: type, buttons, inputs, cards and lists in light and dark', 0)}</div>''',
        'It started with one table of every colour, its hex code and where it was used. That alone made life easier for the developers. Over four months, as a side project, it grew into a full system, applied step by step so the product never had to pause.', photos([('rt-ds', 'Overview of the reloTrack design system')], 'reloTrack design system')),
    section('website', 'Website, plans and emails', '<div class="cs-pages" data-steps>' + ''.join(f'<div class="cs-page" style="--i:{i}">{tile(n, a, i)}<span>{l}</span></div>' for i, (n, l, a, c) in enumerate(rt_pages)) + '</div>',
        'One landing page for each phase, each in its own colour. I also designed the plans and payments from scratch, and sixteen email templates that I built in HTML and CSS.', photos([(n, a) for n, _, a, _ in rt_pages], 'reloTrack website')),
    section('changes', 'Changed by real use', '<div class="cs-changes"><div class="cs-changes__top"><span>What people did</span><span>What I changed</span></div>'
        + ''.join(f'<div class="cs-change reveal-title"><p>{a}</p><div><h3>{b}</h3><p>{c}</p></div></div>' for a, b, c in changes) + '</div>'),
    section('learned', 'What I learned', notes([
        ('Simplicity is what I am proud of', 'Organising extremely complicated, connected data, and showing all of it without overloading the user.'),
        ('Fresh eyes', 'As the only designer, I let my designs rest for a few days before going back to them.'),
        ('Let it grow', 'I was in a rush to build a design system. Next time, I would let it grow with the product.'),
        ('UX first, then UI', 'Presenting the flow and the details at once made things harder for the developers.'),
        ('Document everything', 'I had all the frames, but not always the story behind them.')], 3)
        + '''<div class="cs-more reveal-title"><p>See how new roots came together.</p>
        <a class="btn" href="/ui-ux/newroots/">''' + NEWROOTS + '''new roots<svg aria-hidden="true"><use href="#i-arrow"/></svg></a></div>'''),
]
# The floating button: starts as the logo's circle, becomes the triangle and the square at the walls
rt_toy = ('<a class="toy toy--relotrack" data-toy="relotrack" href="https://www.figma.com/design/NHASe082NDk6eIMKer1j7N?node-id=0-1" target="_blank" rel="noopener" aria-label="Figma file: the full reloTrack case study">'
          f'<span class="toy__body"><svg viewBox="-60 -60 120 120" aria-hidden="true"><path class="toy__shape" fill="{MAGENTA}"/></svg><span class="toy__label">Figma<br>file</span></span></a>')
page('relotrack', 'reloTrack', 'Case study: reloTrack, an app for relocating machinery and whole factory lines with QR codes. Brand, mobile app, web app, website and design system by Farzad Shafai.', GREEN, rt, rt_toy)
