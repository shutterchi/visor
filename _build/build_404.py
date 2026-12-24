#!/usr/bin/env python3
"""Builds 404.html, the "page not found" page where visitors can build a page of their own.
The 13 drawings come from the Figma frames "404 - Desktop / Tablet / Mobile" (shapes saved in 404-elements.json).
Run from the repository root, then stamp.py:  python3 _build/build_404.py"""
import json, os, re
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
D = json.load(open(os.path.join(ROOT, '_build/404-elements.json')))
index = open(os.path.join(ROOT, 'ui-ux/index.html')).read()
back = re.search(r'<symbol id="i-back".*?</symbol>', index).group(0)
g = lambda v: f'{v:.3f}'.rstrip('0').rstrip('.')

# order in the panel: key, name, size in the panel (desktop and tablet), size in the phone's row
ITEMS = [('header', 'Header', 96, 18.7, 112, 21.8), ('footer', 'Footer', 96, 36, 96, 36), ('hero', 'Hero', 96, 36.5, 96, 36.5),
         ('avatar', 'Avatar', 97.1, 37, 97.1, 37), ('text', 'Text', 150, 20.4, 88, 11.9), ('dark', 'Dark button', 92, 27.6, 92, 27.6),
         ('light', 'Light button', 92, 27.6, 92, 27.6), ('card', 'Home card', 44, 52, 44, 52), ('number', 'Number', 92, 36.8, 92, 36.8),
         ('photo', 'Photo', 84, 62.2, 65, 48), ('photos', 'Photo grid', 96, 50.9, 96, 50.9), ('video', 'Video', 92, 51.8, 92, 51.8),
         ('videos', 'Video grid', 96, 36.5, 96, 36.5)]

def draw(node, W):
    """Everything inside one frame: plain shapes go into one SVG, frames with a shadow become boxes of their own."""
    w, h = node['b'][2:]; shapes, boxes = [], []
    def add(n, ox=0, oy=0):
        x, y, nw, nh = n['b']; x += ox; y += oy
        if n['t'] == 'TE':
            boxes.append(f'<b class="wf-num" style="left:{g(x / w * 100)}%;top:{g(y / h * 100)}%;font-size:{g(n["fs"] / W * 100)}cqw;line-height:{g(nh / W * 100)}cqw">{n["c"]}</b>'); return
        if n.get('e'):
            cls = 'wf-in' if n['e'][0][0] == 'i' else 'wf-drop'
            boxes.append(f'<i class="{cls}" style="left:{g(x / w * 100)}%;top:{g(y / h * 100)}%;width:{g(nw / w * 100)}%;height:{g(nh / h * 100)}%;border-radius:{g(n["r"] / W * 100)}cqw;background:#{n["f"]}">{draw(n, W)}</i>'); return
        if n['t'] == 'FR':
            for c in n.get('k', []): add(c, x, y)
            return
        if n['t'] == 'VE' and nw == w and nh == h and n.get('f') == node.get('f'): return   # old copy of the background
        paint = (f' fill="#{n["f"]}"' if n.get('f') else ' fill="none"') + (f' stroke="#{n["s"]}" stroke-width="{n["sw"]}" stroke-linecap="round" stroke-linejoin="round"' if n.get('s') else '')
        cls = ' class="wf-name"' if n['n'] == 'Name' else ''
        if n['t'] == 'VE': shapes.append(f'<path{paint} transform="translate({g(x)} {g(y)})" d="{n["p"]}"/>')
        elif n['t'] == 'EL': shapes.append(f'<ellipse{paint} cx="{g(x + nw / 2)}" cy="{g(y + nh / 2)}" rx="{g(nw / 2)}" ry="{g(nh / 2)}"/>')
        else: shapes.append(f'<rect{cls}{paint} x="{g(x)}" y="{g(y)}" width="{g(nw)}" height="{g(nh)}" rx="{g(n.get("r", 0))}"/>')
    for c in node.get('k', []): add(c)
    svg = f'<svg viewBox="0 0 {g(w)} {g(h)}">{"".join(shapes)}</svg>' if shapes else ''
    return svg + ''.join(boxes)

def drawing(key):
    n = D[key]; W = n['b'][2]
    if key == 'hero':   # the hero can be stretched in both directions, so its mountains keep their own shape at the bottom left
        m, sun = n['k'][1]['k']; mw, mh = m['b'][2:]
        return ('<div class="wf wf-drop" style="border-radius:min(8px, 4cqw);background:#dfe3ea">'
                f'<svg class="wf-hills" viewBox="0 0 {g(mw)} {g(mh + 45.1)}"><path fill="#{m["f"]}" transform="translate(0 45.1)" d="{m["p"]}"/><circle fill="#{sun["f"]}" cx="246.4" cy="17.6" r="17.6"/></svg></div>')
    cls = ('wf-in' if n['e'][0][0] == 'i' else 'wf-drop') if n.get('e') else ''
    style = (f'border-radius:{g(n["r"] / W * 100)}cqw;' if n.get('r') else '') + (f'background:#{n["f"]}' if n.get('f') else '')
    return f'<div class="wf {cls}" style="{style}">{draw(n, W)}</div>'

items = ''.join(f'''
        <button class="part part--{k}" type="button" data-part="{k}" data-ratio="{g(D[k]["b"][2] / D[k]["b"][3])}" aria-label="Add {n.lower()}">
          <span class="part__box"><span class="part__art piece-art" style="--w:{g(w)}px;--h:{g(h)}px;--mw:{g(mw)}px;--mh:{g(mh)}px" aria-hidden="true">{drawing(k)}</span></span>
          <span class="part__name" aria-hidden="true">{n}</span>
        </button>''' for k, n, w, h, mw, mh in ITEMS)

page = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<!-- An error page: never in search results -->
<meta name="robots" content="noindex">
<title>404 not found · Farzad Shafai's creative portfolio</title>
<link rel="icon" type="image/png" href="/assets/img/favicon.png">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<meta name="theme-color" content="#ffffff">
<link rel="stylesheet" href="/assets/css/site.css">
<link rel="stylesheet" href="/assets/css/404.css">
<script>document.documentElement.classList.add('js');
// The reveal hides the page first. If its script never arrives, show everything after all.
if (!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) {{ document.documentElement.classList.add('nf-intro'); setTimeout(function () {{ if (!window.nfReveal) document.documentElement.classList.remove('nf-intro'); }}, 5000); }}</script>
</head>
<body class="nf">

<svg width="0" height="0" style="position:absolute" aria-hidden="true">{back}</svg>

<header class="nf__top">
  <a class="back__btn nf__home" href="/"><svg aria-hidden="true"><use href="#i-back"/></svg>Go home</a>
  <div class="nf__words" id="words">
    <h1 class="nf__title"><b>404</b> <span>not found</span></h1>
    <p class="nf__text"><span>This page does not exist.</span> <span>Why not build it for me?</span></p>
  </div>
</header>

<main class="stage" id="stage" aria-label="Page builder">
  <div class="stage__pieces" id="pieces"></div>
  <p class="stage__hint" id="hint"><span class="stage__hint-wide">Drag something in here</span><span class="stage__hint-phone">Drag something up here</span></p>
  <div class="select" id="select" hidden>
    <i class="select__h" data-c="nw"></i><i class="select__h" data-c="ne"></i><i class="select__h" data-c="sw"></i><i class="select__h" data-c="se"></i>
    <span class="select__size" id="size"></span>
  </div>
  <section class="panel" id="panel" aria-label="Elements">
    <h2 class="panel__title">Elements</h2>
    <div class="panel__list">{items}
    </div>
  </section>
</main>

<div class="you" id="you" aria-hidden="true" hidden>
  <svg width="20" height="21" viewBox="-1 -1 20 21"><path d="M0 0l17.5 6.9-7.9 3L6.4 18z" fill="#f19a0e" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg><span>You</span>
</div>
<p class="visually-hidden" id="status" role="status"></p>

<script src="/assets/js/site.js"></script>
<script src="/assets/js/404.js"></script>
<script src="/assets/js/404-reveal.js"></script>
</body>
</html>
'''
open(os.path.join(ROOT, '404.html'), 'w').write(page); print('wrote 404.html', len(page))
