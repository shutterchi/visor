#!/usr/bin/env python3
"""Builds visual-design/index.html from the Figma design (Graphic Design - Desktop/Tablet/Mobile).

Layouts and tile sizes are copied from the Figma components (Default and Mobile
variants). Shared parts (icon sprite, nav, footer) come from index.html.
Run from the repository root:  python3 _build/build_graphic_design.py
"""
import html, json, os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
home = open(os.path.join(ROOT, 'index.html')).read()
IMG = '/assets/img/graphic-design'
PORTFOLIO = '/assets/pdf/Farzad-Shafai-Graphic-Design-Portfolio.pdf'

def between(start, end):
    a = home.index(start)
    b = home.index(end, a) + len(end)
    return home[a:b]

sprite = between('<svg width="0" height="0"', '</svg>')
sprite = sprite.replace('</svg>', '''  <symbol id="i-back" viewBox="0 0 24 24"><path d="M5.17 12.42l5.25 5.4a.58.58 0 0 0 .83-.85L6.99 12.6h11.43a.6.6 0 0 0 0-1.2H6.99l4.26-4.38a.6.6 0 0 0-.83-.85l-5.25 5.4a.6.6 0 0 0 0 .85z" fill="currentColor" stroke="currentColor" stroke-width=".4"/></symbol>
  <symbol id="i-chevron-left" viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
  <symbol id="i-chevron-right" viewBox="0 0 24 24"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></symbol>
</svg>''')
nav = between('<nav class="nav"', '</nav>').replace(' aria-current="page"', '')
footer = between('<footer class="footer">', '</footer>')

esc = html.escape

# ---------------------------------------------------------------------------
# Image galleries. Each picture: (number, width, height) of its box in Figma.
# 'cols' = columns of stacked pictures (Default and Mobile variants differ),
# 'rows' = rows of pictures that share one height (same on every size).
# ---------------------------------------------------------------------------
GALLERIES = {
    'chaos-to-clarity': {
        'title': 'Chaos to Clarity Campaign',
        'desc': 'For our go-to-market day, we launched a campaign called "Chaos to Clarity".\nI designed several minimalistic banners and posters and a presentation for the campaign. I\'ll share a few examples.',
        'rows': [[(1, 428, 244.9), (2, 428, 244.9)], [(3, 536.1, 178.8), (4, 214.5, 178.8), (5, 89.4, 178.8)]],
        'alts': {
            1: 'reloTrack “From Chaos to Clarity” banner: a worker walks through a cluttered factory towards neatly stacked boxes',
            2: 'reloTrack presentation slide, “Our vision for future”, with coloured feature cards',
            3: 'reloTrack email newsletter header with tangled white lines on blue: “From Chaos to Clarity with reloTrack”',
            4: 'reloTrack display ad on magenta: tangled lines turn into a straight line, “From Chaos to Clarity”',
            5: 'Tall reloTrack display ad on green: “From Chaos to Clarity” above the reloTrack logo',
        },
    },
    'krudo': {
        'title': 'Krudo Industrial',
        'desc': 'While working with KRUDO Industrial, I was tasked with designing everything required for marketing and the turning of the gears of the company. These included brochures for machinery, social media posts and presentations.\nWhile it\'s a fun and challenging experience, working in the serious world of industry, one gets few chances to unleash the creative flow. The first rule is to stay in the familiar realm of the audience.',
        'desktop': [[(1, 206, 290), (2, 206, 200), (3, 206, 103.1)],
                    [(4, 206, 198), (5, 206, 107.1), (6, 206, 287.9)],
                    [(7, 206, 176.5), (8, 206, 264.7), (9, 206, 151.9)],
                    [(10, 206, 151.5), (11, 206, 151.5), (12, 206, 290)]],
        'mobile': [[(2, 147.3, 139.6), (1, 147.3, 201.6), (10, 147.3, 96.5), (3, 147.3, 86.6)],
                   [(6, 147.3, 179.9), (5, 147.3, 98), (4, 147.3, 127.3), (11, 147.3, 119.1)],
                   [(7, 147.3, 89), (9, 147.3, 63.1), (8, 147.3, 170.9), (12, 147.3, 201.2)]],
        'alts': {
            1: 'Krudo Industrial brochure for nine forging lines from Japan, with photos of the presses and inspection dates',
            2: 'Krudo Industrial social post: seven upgraded forging lines in Stuttgart, privately negotiated sale',
            3: 'Krudo Industrial machine card for a winding section, with the machine photo and its details',
            4: 'Krudo Industrial post on black: “Say NO to Hate & War”',
            5: 'Krudo Industrial client testimonial with five stars in a yellow circle on navy',
            6: 'Krudo Industrial brochure cover on red: complete production lines for cast iron and aluminium e-motors, with a blue motor',
            7: 'Krudo Industrial greeting on black and gold: “Happy Eid-ul-Fitr”, with a crescent moon and stars',
            8: 'Krudo Industrial brochure page for eleven premium electric motor production lines',
            9: 'Krudo Industrial post in blue tones: “Machines feeling a bit blue? Maybe they need a new home!”',
            10: 'Krudo Industrial 2024 brochure cover: global expertise across industries, with factory photos',
            11: 'Krudo Industrial post: “Elevating your Performance Across the Globe”, with a world map of their markets',
            12: 'Krudo Industrial brochure cover for a seamless pipe mill in Częstochowa, Poland',
        },
    },
    'logos': {
        'title': 'Logos',
        'desc': 'The following are some other examples of my work in the field of logo design. Enjoy...',
        'desktop': [[(1, 206, 186), (2, 206, 167.9), (3, 206, 103.1), (4, 206, 167.9)],
                    [(5, 206, 186), (6, 206, 167.9), (7, 206, 103.1), (8, 206, 167.9)],
                    [(9, 206, 186), (10, 206, 167.9), (11, 206, 103.1), (12, 206, 167.9)],
                    [(13, 206, 186), (14, 206, 167.9), (15, 206, 103.1), (16, 206, 167.9)]],
        'mobile': [[(1, 108.5, 98), (2, 108.5, 88.4), (3, 108.5, 54.3), (4, 108.5, 88.4)],
                   [(5, 108.5, 98), (6, 108.5, 88.4), (7, 108.5, 54.3), (8, 108.5, 88.4)],
                   [(9, 108.5, 98), (10, 108.5, 88.4), (11, 108.5, 54.3), (12, 108.5, 88.4)],
                   [(13, 108.5, 98), (14, 108.5, 88.4), (15, 108.5, 54.3), (16, 108.5, 88.4)]],
        'alts': {
            1: 'Beauty of Steel logo: a glossy orange letter mark on black',
            2: 'Forever23 logo in gold, with a molecule made of hexagons',
            3: 'koloM Holding B.V. logo in black',
            4: 'Centroid logo: a three-sided shape in grey, dark blue and red around a red sphere',
            5: 'High Cliff Homes logo: bold black lettering above the outline of a house',
            6: 'PT Builders logo in blue and gold',
            7: 'You are The Phoenix logo, with a red phoenix rising from the lettering',
            8: 'Vyral Gigs logo: a pale green V on dark green',
            9: 'Ingenious Engineering logo: a blue four-pointed star with an E',
            10: 'Centroid logo: a blue and green triangle, “IT Solutions for Tomorrow”',
            11: 'Logo with a figure raising its arms in front of a rising sun, framed by a film strip',
            12: 'Glossy Nails logo: a red brush stroke with handwritten lettering',
            13: 'reloTrack logo on dark grey: “Industrial Relocation Tracking App”',
            14: 'Haigh Investments logo: vertical bars above the name, on grey',
            15: 'Bionic Fluid Technologies logo in blue, with a drop made of hexagons',
            16: 'Hanedar Bau GmbH logo: an H built from bricks with handwritten lettering',
        },
    },
    'ingenious': {
        'title': 'Ingenious Engineering',
        'desc': 'After designing their logo and a simple brand identity, they hired me again to design their booth at an international exhibition. I created the designs and presented them in a simple 3D model of what the booth will look like. Each image might not be impressive on its own, but they get together and serve their purpose as a whole.',
        'desktop': [[(1, 206, 200), (2, 206, 290), (3, 206, 103.1)],
                    [(4, 206, 319.1), (5, 206, 290)],
                    [(6, 206, 198), (7, 206, 107.1), (8, 206, 287.9)],
                    [(9, 206, 277.8), (10, 206, 331.2)]],
        'mobile': [[(1, 147.3, 139.6), (2, 147.3, 201.6), (3, 147.3, 96.5), (7, 147.3, 86.6)],
                   [(5, 147.3, 215.5), (4, 147.3, 197.7), (6, 147.3, 119.1)],
                   [(9, 147.3, 177.4), (10, 147.3, 177.4), (8, 147.3, 177.4)]],
        'alts': {
            1: 'Ingenious Engineering booth panel: the blue logo on black, “Timely Delivery, High Quality”',
            2: 'Booth panel listing their machines in bold white letters on blue',
            3: '3D model of the exhibition booth, with the panels on the walls behind a row of desks',
            4: 'Booth panel with photos of an excavator, a road roller and a mobile crusher',
            5: 'Booth panel with close-up photos of welding and grinding',
            6: 'Booth panel with a photo of a large green horizontal boring machine',
            7: 'Another view of the 3D booth model, with a chair in front of the panels',
            8: 'Booth panel listing their products in white letters on blue',
            9: 'Booth panel listing their quality checks in white letters on blue',
            10: 'Booth panel with the logo and key figures: established 2023, 45 employees',
        },
    },
    'more': {
        'title': '... and more',
        'desc': 'The following are some other examples of my work in the field of graphic design. Enjoy...',
        'rows': [[(1, 428, 423.5), (2, 428, 423.5)], [(3, 729.9, 178.8), (4, 126.1, 178.8)],
                 [(5, 280, 216.2), (6, 280, 216.2), (7, 280, 216.2)]],
        'alts': {
            1: '“Humans of Steel” cover: a grid of portraits of steel workers',
            2: 'Beauty of Steel post: “Explore the beauty that lies within”, over a photo of a steel plant',
            3: 'Beauty of Steel banner: “The first and largest visual database of the steel industry”',
            4: 'The Sky Lounge menu with weekly drink specials on dark blue',
            5: 'Centroid folder and letterhead mock-up in teal',
            6: 'Forever23 business cards in black and white, with a pencil and pen',
            7: 'Theatre programme for the play “Eshgh Abad”, with the cast photo and credits',
        },
    },
}

# new roots and reloTrack (brand identity sections)
NEW_ROOTS_LOGOS = [(1, 'The new roots logo, a mint-to-blue rounded hexagon, on a navy honeycomb'),
                   (2, 'The new roots logo in its gradient version, on navy'),
                   (3, 'The solid new roots logo in dark navy')]
NEW_ROOTS_PRINT = {
    'desktop': [[(4, 206, 130), (5, 206, 206)], [(6, 206, 206), (7, 206, 130)],
                [(8, 206, 206), (9, 206, 130)], [(10, 206, 352)]],
    'mobile': [[(4, 147.3, 93), (5, 147.3, 147.3)], [(6, 147.3, 147.3), (7, 147.3, 93)],
               [(8, 147.3, 147.3), (9, 147.3, 93)]],
    'alts': {
        4: 'new roots business card, front',
        5: 'Invitation to the new roots event ROOTS & ROUTES',
        6: 'Schedule for the new roots event ROOTS & ROUTES',
        7: 'new roots business card, back, with a thin red line',
        8: 'new roots networking bingo card',
        9: 'The new roots logo on the honeycomb, as a profile picture',
        10: 'Phone wallpaper with the new roots hexagon',
    },
}
RELOTRACK_LOGOS = {
    'light': [(1, 'reloTrack logo on a light background'), (2, 'Compact reloTrack logo on light'), (3, 'reloTrack logo mark on light')],
    'dark': [(4, 'reloTrack logo on a dark background'), (5, 'Compact reloTrack logo on dark'), (6, 'reloTrack logo mark on dark')],
}

def size(sec, n):
    with Image.open(os.path.join(ROOT, f'assets/img/graphic-design/{sec}/{n:02d}.webp')) as im:
        return im.size

def tile(sec, n, w, h, alt, alts=None):
    # data-index is the picture's place in the section's lightbox list (sorted by number)
    idx = sorted(alts).index(n) if alts else n - 1
    return (f'<button class="tile reveal-item" type="button" data-index="{idx}" style="aspect-ratio:{w}/{h}">'
            f'<img src="{IMG}/{sec}/{n:02d}-m.webp" alt="{esc(alt)}" loading="lazy" decoding="async"></button>')

def cols_gallery(sec, cols, kind, alts):
    out = [f'<div class="gallery gallery--{kind}" style="--cols:{len(cols)}">']
    for col in cols:
        out.append('<div class="gallery__col">' + ''.join(tile(sec, n, w, h, alts[n], alts) for n, w, h in col) + '</div>')
    return ''.join(out) + '</div>'

def rows_gallery(sec, rows, alts):
    out = ['<div class="gd-rows">']
    for row in rows:
        # Same height in a row: each box grows in proportion to its width in Figma
        out.append('<div class="gd-row">' + ''.join(
            tile(sec, n, w, h, alts[n], alts).replace('style="', f'style="flex:{w} 1 0;')
            for n, w, h in row) + '</div>')
    return ''.join(out) + '</div>'

def photo_list(sec, alts, title):
    items = []
    for n in sorted(alts):
        w, h = size(sec, n)
        items.append({'src': f'{IMG}/{sec}/{n:02d}.webp', 'thumb': f'{IMG}/{sec}/{n:02d}-t.webp', 'w': w, 'h': h, 'alt': alts[n]})
    return esc(json.dumps(items, ensure_ascii=False))

def header(sid, title, desc):
    return (f'<div class="photo-section__header reveal-title"><h2 id="{sid}-title">{esc(title)}</h2>'
            f'<p>{esc(desc).replace(chr(10), "<br>")}</p></div>')

def gallery_section(sid):
    g = GALLERIES[sid]
    if 'rows' in g:
        body = rows_gallery(sid, g['rows'], g['alts'])
    else:
        body = cols_gallery(sid, g['desktop'], 'desktop', g['alts']) + cols_gallery(sid, g['mobile'], 'mobile', g['alts'])
    return (f'\n    <section class="photo-section gd-section" id="{sid}" aria-labelledby="{sid}-title" '
            f'data-photos="{photo_list(sid, g["alts"], g["title"])}" data-title="{esc(g["title"])}">'
            f'{header(sid, g["title"], g["desc"])}{body}</section>')

def sub(title, desc, content):
    d = f'<p>{esc(desc)}</p>' if desc else ''
    return f'<div class="gd-sub reveal-title"><h3>{esc(title)}</h3>{d}{content}</div>'

def swatches(items):
    out = ['<div class="swatches">']
    for name, value, bg, ink, narrow in items:
        if narrow:
            out.append(f'<div class="swatch swatch--narrow" style="background:{bg}" role="img" aria-label="{esc(name)}, {esc(value)}"></div>')
        else:
            out.append(f'<div class="swatch" style="background:{bg};color:{ink}"><span class="swatch__name">{esc(name)}</span><span class="swatch__value">{esc(value)}</span></div>')
    return ''.join(out) + '</div>'

def type_cards(cards):
    out = ['<div class="type-cards">']
    for family, name, use, note in cards:
        n = f'<p class="type-card__note">{esc(note)}</p>' if note else ''
        out.append(f'<div class="type-card" style="font-family:{family}"><span class="type-card__aa" aria-hidden="true">Aa</span>'
                   f'<p class="type-card__name">{esc(name)}</p><p class="type-card__use">{esc(use)}</p>{n}</div>')
    return ''.join(out) + '</div>'

def portfolio_button():
    return (f'<div class="gd-more reveal-title"><a class="back__btn" href="{PORTFOLIO}" target="_blank" rel="noopener">'
            f'See the full portfolio</a></div>')

def new_roots():
    sec = 'new-roots'
    logos = ''.join(f'<img class="gd-logo" src="{IMG}/{sec}/{n:02d}-m.webp" alt="{esc(a)}" loading="lazy" decoding="async">'
                    for n, a in NEW_ROOTS_LOGOS)
    p = NEW_ROOTS_PRINT
    return f'''
    <section class="photo-section gd-section gd-brand" id="new-roots" aria-labelledby="new-roots-title" data-photos="{photo_list(sec, p['alts'], 'new roots')}" data-title="new roots">
      {header('new-roots', 'Brand Identity - new roots', 'new roots helps internationals settle in and feel at home in Sweden. As a co-founder, I built the brand from scratch. The brief was to feel warm and welcoming, never like a government office. That is also why the name is always written in lowercase. Since the soft launch, people have called it approachable and easy to remember.')}
      {sub('A place in the honeycomb', 'The logo is a single rounded hexagon. Hexagons fit together without gaps, so in a honeycomb each one has its place, just like a newcomer finding theirs.', f'<div class="gd-logos">{logos}</div>')}
      {sub('Colours', 'The palette is calm: mostly light neutrals, plenty of navy for trust, and a small amount of the bright mint-to-blue gradient for hope and energy. Red came later, and it is only ever a thin detail, like the line on the business card.', swatches([
          ('Navy', '#1B365A', '#1b365a', '#fff', False),
          ('Gradient', '#6CFFCC → #6ED8FF', 'linear-gradient(to bottom right, #6cffcc, #6ed8ff)', '#1b365a', False),
          ('Neutral', '#F2F2F2', '#f2f2f2', '#1b365a', False),
          ('Red', '#BF092F', '#bf092f', '', True)]))}
      {sub('Typography', '', type_cards([
          ('Sansation, sans-serif', 'sansation', 'Headings and key statements, always in lowercase. Its rounded forms echo the hexagon.', ''),
          ('Inter, sans-serif', 'Inter', 'Body text and interface. Calm and highly readable in long, practical guides.', '')]))}
      {sub('Print and digital', 'The hexagon shows up on everything we make, from business cards and event print to profile pictures and phone wallpapers. Every now and then, the honeycomb joins in as a little reminder of what new roots is really about: community.',
           cols_gallery(sec, p['desktop'], 'desktop', p['alts']) + cols_gallery(sec, p['mobile'], 'mobile', p['alts']))}
      {portfolio_button()}
    </section>'''

def relotrack():
    sec = 'relotrack'
    def group(kind):
        (n1, a1), (n2, a2), (n3, a3) = RELOTRACK_LOGOS[kind]
        img = lambda n, a, cls: f'<img class="{cls}" src="{IMG}/{sec}/{n:02d}-m.webp" alt="{esc(a)}" loading="lazy" decoding="async">'
        return (f'<div class="rt-logos__col">{img(n1, a1, "rt-logo rt-logo--wide")}'
                f'<div class="rt-logos__pair">{img(n2, a2, "rt-logo rt-logo--compact")}{img(n3, a3, "rt-logo rt-logo--mark")}</div></div>')
    return f'''
    <section class="photo-section gd-section gd-brand" id="relotrack" aria-labelledby="relotrack-title">
      {header('relotrack', 'Brand Identity - reloTrack', 'reloTrack is an app that tracks every part of a factory line while it is taken apart, shipped and rebuilt somewhere else. As the only designer in a team of six, I created the brand from scratch, alongside the mobile app, the web app and the website. In an industry full of grey and safety yellow, it had to feel modern and trustworthy. Users and partners say it stands out among industrial apps.')}
      {sub('Built from small parts', 'My early drafts showed the app itself: QR codes, screens and boxes. Then I realised the real story was the journey of the parts. Tiny lines build simple shapes, and simple shapes build the whole, just like a machine. Each shape and colour stands for one phase of a relocation: dismantling, relocation and re-assembly. In the apps, the fine lines of the logo return as a subtle background texture.', f'<div class="rt-logos">{group("light")}{group("dark")}</div>')}
      {sub('Colours with a job', 'Saturated, slightly unexpected colours give the brand a futuristic edge. Each phase has its own colour, with a lighter version for dark mode. In the apps, the colours also guide actions: blue for information, green to confirm and magenta to cancel.', swatches([
          ('Blue', '#0064D7', '#0064d7', '#fff', False),
          ('Purple', '#960796', '#960796', '#fff', False),
          ('Green', '#00926E', '#00926e', '#fff', False),
          ('Black', '#1E1E23', '#1e1e23', '#fff', False),
          ('White', '#EBEBEB', '#ebebeb', '#1e1e23', False)]))}
      {sub('Typography', '', type_cards([
          ('Inter, sans-serif', 'Futura PT', 'Used for the logo and marketing. Geometric, like the logo itself.', 'Shown here in Inter, because I do not have a web licence for Futura PT.'),
          ("'Open Sans', sans-serif", 'Open Sans', 'Used in the mobile and web apps, where legibility matters most.', '')]))}
      {portfolio_button()}
    </section>'''

sections = (gallery_section('chaos-to-clarity') + gallery_section('krudo') + gallery_section('logos')
            + new_roots() + relotrack() + gallery_section('ingenious') + gallery_section('more'))

page = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- Staging site: keep search engines away. Remove this line only on the live site. -->
<meta name="robots" content="noindex, nofollow">
<title>Visual Design · Farzad Shafai's creative portfolio</title>
<meta name="description" content="Graphic design by Farzad Shafai: campaigns, brochures, logos, brand identities and exhibition design.">
<link rel="icon" type="image/png" href="/assets/img/favicon.png">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<!-- Colour for the browser bar above the page: matches the top edge of this page's hero -->
<meta name="theme-color" content="#__HEROTOP__">
<style>html {{ background: #__HEROTOP__; }}</style>
<link rel="stylesheet" href="/assets/css/site.css">
<link rel="stylesheet" href="/assets/css/photography.css">
<link rel="stylesheet" href="/assets/css/graphic-design.css">
<script>document.documentElement.classList.add('js')</script>
</head>
<body>

{sprite}

{nav}

<div class="page">
  <header class="hero hero--design">
    <div class="hero__media"><img src="{IMG}/hero.webp" srcset="{IMG}/hero-1200.webp 1200w, {IMG}/hero.webp 2560w" sizes="(max-width: 640px) 1000px, 100vw" alt="__HEROALT__" fetchpriority="high"></div>
  </header>

  <div class="page-title page-title--dark">
    <a class="page-title__home" href="/" aria-label="Home"><img class="page-title__avatar" src="/assets/img/home/avatar.webp" alt="Portrait of Farzad Shafai" width="128" height="128"></a>
    <h1 class="page-title__text">
      <span class="page-title__name">Farzad Shafai</span>
      <span class="page-title__sub">visual design</span>
    </h1>
  </div>

  <main class="body body--photography body--design">
    <div class="back"><a class="back__btn" href="/"><svg aria-hidden="true"><use href="#i-back"/></svg>Go back</a></div>
    {sections}
  </main>

  {footer}
</div>

<script src="/assets/js/site.js" defer></script>
<script src="/assets/js/dock.js" defer></script>
<script src="/assets/js/lightbox.js" data-smudge="/assets/js/smudge.js" defer></script>
</body>
</html>
'''

# Browser-bar colour: the hero's top edge
with Image.open(os.path.join(ROOT, 'assets/img/graphic-design/hero-1200.webp')) as im:
    top = im.convert('RGB').crop((0, 0, im.width, 4)).resize((1, 1), Image.BOX).getpixel((0, 0))
page = page.replace('__HEROTOP__', '%02x%02x%02x' % top)
page = page.replace('__HEROALT__', esc(json.load(open(os.path.join(ROOT, '_build/graphic-design-hero.json')))['alt']))

os.makedirs(os.path.join(ROOT, 'visual-design'), exist_ok=True)
open(os.path.join(ROOT, 'visual-design/index.html'), 'w').write(page)
print('wrote visual-design/index.html', len(page))
