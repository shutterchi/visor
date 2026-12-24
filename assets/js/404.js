// 404: build your own page. Drag things from the panel onto the canvas, move them, resize them from the corners,
// and drag them back (or press Delete) to remove them. Nothing is saved: a refresh starts over.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var root = document.documentElement, stage = $('stage'), layer = $('pieces'), panel = $('panel'), frame = $('select'), size = $('size'), you = $('you'), status = $('status');
  var pieces = [], selected = null, added = 0;
  var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Real sizes on the canvas, from the Figma frames: desktop, tablet, phone. The hero has a height of its own.
  var W = { header: [288, 288, 184], footer: [560, 432, 319], hero: [912, 432, 319], avatar: [273, 210, 142], text: [280, 200, 140], dark: [160, 160, 140], light: [160, 160, 140],
    card: [220, 200, 140], number: [160, 160, 140], photo: [232, 220, 150], photos: [652, 432, 319], video: [232, 232, 150], videos: [560, 432, 240] };
  var HERO_H = [220, 190, 116];
  var view = function () { return innerWidth <= 640 ? 2 : innerWidth <= 1127 ? 1 : 0; };
  var free = function () {   // the part of the canvas that the panel does not cover
    var s = stage.getBoundingClientRect(), p = panel.getBoundingClientRect();
    return view() === 2 ? { x: 12, y: 12, w: s.width - 24, h: p.top - s.top - 24 } : { x: p.right - s.left + 24, y: 24, w: s.right - p.right - 48, h: s.height - 48 };
  };
  var realSize = function (part) {
    var k = part.dataset.part, v = view(), w = Math.min(W[k][v], Math.max(140, free().w));
    return { w: w, h: k === 'hero' ? HERO_H[v] : w / parseFloat(part.dataset.ratio) };
  };
  var part = function (k) { return panel.querySelector('[data-part="' + k + '"]'); };
  var inside = function (r, x, y) { return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; };
  var say = function (t) { status.textContent = t; };

  function place(p) {
    p.el.style.width = p.w + 'px'; p.el.style.height = p.h + 'px';
    p.el.style.transform = 'translate(' + p.x + 'px,' + p.y + 'px)';
    if (p === selected) drawFrame();
  }
  function drawFrame() {
    frame.hidden = !selected;
    if (!selected) return;
    frame.style.width = selected.w + 'px'; frame.style.height = selected.h + 'px';
    frame.style.transform = 'translate(' + selected.x + 'px,' + selected.y + 'px)';
    size.textContent = Math.round(selected.w) + ' × ' + Math.round(selected.h);
  }
  // The name next to the avatar is white on a hero, as on the real pages, and grey anywhere else
  function names() {
    pieces.forEach(function (a) {
      if (a.kind !== 'avatar') return;
      var x = a.x + a.w * .7, y = a.y + a.h * .375;
      a.el.classList.toggle('on-hero', pieces.some(function (h) { return h.kind === 'hero' && x > h.x && x < h.x + h.w && y > h.y && y < h.y + h.h; }));
    });
  }
  // ---- Guides: while something moves, its edges and centre snap to the other things, to an invisible frame beside the panel
  // (the same space on every side), and to gaps that already exist. Red lines and distances show what it snapped to.
  // Ctrl or Cmd turns snapping off while it is held, as in Figma. Everything is worked out from known positions, so it costs next to nothing.
  var guides = document.createElement('div'); guides.className = 'guides'; guides.setAttribute('aria-hidden', 'true'); document.body.appendChild(guides);
  var NEAR = 6, SAME = .6, AX = [{ p: 'x', s: 'w' }, { p: 'y', s: 'h' }];
  var box = function (r) { return { lo: [r.x, r.y], hi: [r.x + r.w, r.y + r.h] }; };
  var mid = function (b, a) { return (b.lo[a] + b.hi[a]) / 2; };
  var meets = function (a, b, ax) { return Math.min(a.hi[ax], b.hi[ax]) - Math.max(a.lo[ax], b.lo[ax]) > 2; };   // side by side when seen along the other axis

  function setting(except) {   // what there is to snap to; worked out once, when a drag starts
    var others = pieces.filter(function (p) { return p !== except; }).map(box), gaps = [];
    [0, 1].forEach(function (a) {
      others.forEach(function (A) { others.forEach(function (B) {
        var g = B.lo[a] - A.hi[a];
        if (A === B || g < 2 || g > 160 || !meets(A, B, 1 - a)) return;
        if (others.some(function (C) { return C !== A && C !== B && C.lo[a] < B.lo[a] && C.hi[a] > A.hi[a] && meets(C, A, 1 - a) && meets(C, B, 1 - a) && !(C.lo[a] <= A.lo[a] && C.hi[a] >= B.hi[a]); })) return;
        gaps.push({ g: g, a: a, A: A, B: B });
      }); });
    });
    return { others: others, gaps: gaps, frame: box(free()) };
  }
  function neighbours(b, set, a) {   // the nearest thing before and after, in the same row or column
    var n = [null, null];
    set.others.forEach(function (o) {
      if (!meets(o, b, 1 - a)) return;
      if (o.hi[a] <= b.lo[a] + NEAR && (!n[0] || o.hi[a] > n[0].hi[a])) n[0] = o;
      if (o.lo[a] >= b.hi[a] - NEAR && (!n[1] || o.lo[a] < n[1].lo[a])) n[1] = o;
    });
    return n;
  }
  // The smallest step that makes something line up along one axis. edges: which sides are moving ([1, 1] = all of it)
  function step(b, set, a, edges) {
    var best = null, score = 0, whole = edges[0] && edges[1];
    var test = function (d, pull) {   // pull: equal gaps attract a little more than lines do
      var s = Math.abs(d) * (pull || 1);
      if (Math.abs(d) <= NEAR && (best === null || s < score)) { best = d; score = s; }
    };
    if (edges[0]) test(set.frame.lo[a] - b.lo[a]);
    if (edges[1]) test(set.frame.hi[a] - b.hi[a]);
    if (whole) test(mid(set.frame, a) - mid(b, a));
    set.others.forEach(function (o) {
      if (edges[0]) { test(o.lo[a] - b.lo[a]); test(o.hi[a] - b.lo[a]); }
      if (edges[1]) { test(o.lo[a] - b.hi[a]); test(o.hi[a] - b.hi[a]); }
      if (whole) test(mid(o, a) - mid(b, a));
    });
    var n = neighbours(b, set, a);
    set.gaps.forEach(function (g) {
      if (n[0] && edges[0]) test(n[0].hi[a] + g.g - b.lo[a], .4);
      if (n[1] && edges[1]) test(n[1].lo[a] - g.g - b.hi[a], .4);
    });
    if (whole && n[0] && n[1]) test((n[0].hi[a] + n[1].lo[a]) / 2 - mid(b, a), .4);   // the middle between two things
    return best || 0;
  }
  function clearGuides() { guides.textContent = ''; }
  function drawGuides(b, set) {
    var html = '', px = function (v) { return Math.round(v * 2) / 2 + 'px'; };
    var line = function (a, v) { html += '<i class="guide guide--' + 'xy'[a] + '" style="' + (a ? 'top' : 'left') + ':' + px(v) + '"></i>'; };
    var gap = function (a, A, B) {
      var from = A.hi[a], to = B.lo[a], c = (Math.max(A.lo[1 - a], B.lo[1 - a]) + Math.min(A.hi[1 - a], B.hi[1 - a])) / 2;
      html += '<i class="gap gap--' + 'xy'[a] + '" style="' + (a ? 'top:' + px(from) + ';height:' + px(to - from) + ';left:' : 'left:' + px(from) + ';width:' + px(to - from) + ';top:') + px(c) + '"><b>' + Math.round(to - from) + '</b></i>';
    };
    [0, 1].forEach(function (a) {
      var same = function (v, w) { return Math.abs(v - w) < SAME; }, seen = {}, f = set.frame;
      var hit = function (v) { var k = Math.round(v); if (!seen[k]) { seen[k] = 1; line(a, v); } };
      if (same(f.lo[a], b.lo[a])) hit(b.lo[a]);
      if (same(f.hi[a], b.hi[a])) hit(b.hi[a]);
      if (same(mid(f, a), mid(b, a))) hit(mid(b, a));
      set.others.forEach(function (o) {
        var lo = same(o.lo[a], b.lo[a]), hi = same(o.hi[a], b.hi[a]);
        if (lo || same(o.hi[a], b.lo[a])) hit(b.lo[a]);
        if (hi || same(o.lo[a], b.hi[a])) hit(b.hi[a]);
        if (!(lo && hi) && same(mid(o, a), mid(b, a))) hit(mid(b, a));
      });
      // distances: the new gap, and the one (or ones) it matches
      var n = neighbours(b, set, a), g0 = n[0] ? b.lo[a] - n[0].hi[a] : -1, g1 = n[1] ? n[1].lo[a] - b.hi[a] : -1, twins = [];
      var pair = g0 > 1 && same(g0, g1);
      [[g0, n[0], b], [g1, b, n[1]]].forEach(function (q) {
        if (q[0] < 1) return;
        var like = set.gaps.filter(function (g) { return same(g.g, q[0]); });
        if (!like.length && !pair) return;
        gap(a, q[1], q[2]);
        var row = like.filter(function (g) { return g.a === a; });
        (row.length ? row : like).slice(0, 4).forEach(function (g) { if (twins.indexOf(g) < 0) { twins.push(g); gap(g.a, g.A, g.B); } });
      });
    });
    var s = stage.getBoundingClientRect();
    guides.style.left = s.left + 'px'; guides.style.top = s.top + 'px'; guides.style.width = s.width + 'px'; guides.style.height = s.height + 'px';
    var pr = panel.getBoundingClientRect();   // the lines pass behind the panel
    guides.style.clipPath = view() === 2 ? 'inset(0 0 ' + (s.bottom - pr.top) + 'px 0)' : 'inset(0 0 0 ' + (pr.right - s.left) + 'px)';
    guides.innerHTML = html;
    return html !== '';
  }
  // Where the thing lands: its own place, plus a small step on each axis if something is near
  function snap(r, set, off) {
    var b = box(r);
    if (!off) { var d = [step(b, set, 0, [1, 1]), step(b, set, 1, [1, 1])]; r = { x: r.x + d[0], y: r.y + d[1], w: r.w, h: r.h }; }
    return r;
  }

  function select(p) { selected = p; drawFrame(); }
  function keepInView(p) {
    var s = stage.getBoundingClientRect(), m = 28;
    p.x = Math.min(s.width - m, Math.max(m - p.w, p.x)); p.y = Math.min(s.height - m, Math.max(m - p.h, p.y));
  }
  function add(kind, x, y, w, h) {
    var el = document.createElement('div'), label = part(kind).querySelector('.part__name').textContent;
    el.className = 'piece piece-art piece--' + kind; el.tabIndex = 0;
    el.setAttribute('role', 'group'); el.setAttribute('aria-label', label + '. Arrow keys move it, Delete removes it.');
    el.innerHTML = part(kind).querySelector('.part__art').innerHTML;
    var p = { el: el, kind: kind, label: label, x: x, y: y, w: w, h: h };
    layer.appendChild(el); pieces.push(p); stage.classList.add('has-pieces');
    keepInView(p); place(p); select(p); names(); say(label + ' added');
    el.addEventListener('pointerdown', function (e) { hold(e, p); });
    el.addEventListener('focus', function () { if (selected !== p) select(p); });
    return p;
  }
  function remove(p) {
    p.el.remove(); pieces.splice(pieces.indexOf(p), 1);
    if (selected === p) select(null);
    stage.classList.toggle('has-pieces', pieces.length > 0); names(); say(p.label + ' removed');
  }

  // ---- Carrying: the same for a new thing from the panel and for one that is already on the canvas
  function hold(e, from) {
    if (e.button || !e.isPrimary) return;
    var isNew = !from.el, src = isNew ? from.querySelector('.part__art') : from.el, kind = isNew ? from.dataset.part : from.kind;
    var r = src.getBoundingClientRect(), sx = e.clientX, sy = e.clientY, ghost = null, id = e.pointerId, target = e.currentTarget;
    var fx = Math.min(.95, Math.max(.05, (sx - r.left) / r.width)), fy = Math.min(.95, Math.max(.05, (sy - r.top) / r.height));
    var art = part(kind).querySelector('.part__art'), small = { w: art.offsetWidth, h: art.offsetHeight };
    var big = isNew ? realSize(from) : { w: from.w, h: from.h };
    if (!isNew) { select(from); from.el.focus({ preventScroll: true }); }
    if (!isNew || e.pointerType === 'mouse') e.preventDefault();

    var set = null, spot = null;
    var where = function (x, y) { return inside(panel.getBoundingClientRect(), x, y) ? 'panel' : inside(stage.getBoundingClientRect(), x, y) ? 'canvas' : 'out'; };
    function start() {
      ghost = document.createElement('div');
      ghost.className = 'ghost piece piece-art' + (isNew ? ' is-new' : ' is-selected') + (src.classList.contains('on-hero') ? ' on-hero' : '');
      ghost.innerHTML = src.innerHTML;
      ghost.style.width = r.width + 'px'; ghost.style.height = r.height + 'px';
      ghost.style.setProperty('--fx', -fx * 100 + '%'); ghost.style.setProperty('--fy', -fy * 100 + '%');
      ghost.style.setProperty('--ox', fx * 100 + '%'); ghost.style.setProperty('--oy', fy * 100 + '%');
      document.body.appendChild(ghost); ghost.getBoundingClientRect();
      if (!isNew) from.el.classList.add('is-held');
      set = setting(isNew ? null : from);
      frame.hidden = true; root.classList.add('is-carrying'); root.classList.toggle('no-you', e.pointerType !== 'mouse');
    }
    function move(ev) {
      if (ev.pointerId !== id) return;
      if (!ghost) { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return; start(); }
      var at = where(ev.clientX, ev.clientY), s = at === 'panel' || (isNew && at === 'out') ? small : big;
      spot = null; var level = false, gx = ev.clientX, gy = ev.clientY;
      if (at === 'canvas') {
        var c = stage.getBoundingClientRect(), raw = { x: Math.round(gx - c.left - fx * big.w), y: Math.round(gy - c.top - fy * big.h), w: big.w, h: big.h }, off = ev.ctrlKey || ev.metaKey;
        spot = snap(raw, set, off);
        level = !off && drawGuides(box(spot), set); if (off) clearGuides();
        gx = c.left + spot.x + fx * big.w; gy = c.top + spot.y + fy * big.h;
      } else clearGuides();
      ghost.classList.toggle('is-level', level);
      ghost.style.left = gx + 'px'; ghost.style.top = gy + 'px';
      ghost.style.width = s.w + 'px'; ghost.style.height = s.h + 'px';
      ghost.classList.toggle('is-out', at !== 'canvas');
    }
    function end(ev) {
      if (ev.pointerId !== id) return;
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      root.classList.remove('is-carrying', 'no-you');
      if (!ghost) return;
      if (ev.type !== 'pointercancel') move(ev);   // the last position, with its snapping
      var tilted = !ghost.classList.contains('is-level');
      ghost.remove(); clearGuides();
      if (isNew) { justDragged = true; setTimeout(function () { justDragged = false; }, 0); }
      else from.el.classList.remove('is-held');
      var at = ev.type === 'pointercancel' ? 'out' : where(ev.clientX, ev.clientY), x = spot && spot.x, y = spot && spot.y, p = from;
      if (at === 'canvas') {
        if (isNew) {
          p = add(kind, x, y, big.w, big.h);
          var art2 = p.el.firstChild;
          if (!calm && tilted && art2.animate) { art2.style.transformOrigin = fx * 100 + '% ' + fy * 100 + '%'; art2.animate([{ transform: 'rotate(-3deg)' }, { transform: 'none' }], { duration: 180, easing: 'ease-out' }); }
        } else { p.x = x; p.y = y; keepInView(p); place(p); names(); }
      } else if (at === 'panel' && !isNew) remove(from);
      else drawFrame();
    }
    addEventListener('pointermove', move); addEventListener('pointerup', end); addEventListener('pointercancel', end);
    if (target.hasPointerCapture && target.hasPointerCapture(id)) target.releasePointerCapture(id);
  }

  // A click, a tap or Enter on something in the panel puts it in the middle of the canvas
  var justDragged = false;
  panel.querySelectorAll('.part').forEach(function (b) {
    b.addEventListener('pointerdown', function (e) { hold(e, b); });
    b.addEventListener('dragstart', function (e) { e.preventDefault(); });
    b.addEventListener('click', function () {
      if (justDragged) return;
      var f = free(), s = realSize(b), step = (added++ % 6) * 14;
      add(b.dataset.part, Math.min(f.x + (f.w - s.w) / 2 + step, f.x + f.w - s.w), Math.min(f.y + (f.h - s.h) / 2 + step, f.y + f.h - s.h), s.w, s.h);
    });
  });

  // ---- Resizing from a corner. Things keep their shape; only the hero can be stretched freely.
  frame.querySelectorAll('.select__h').forEach(function (h) {
    h.addEventListener('pointerdown', function (e) {
      if (e.button || !e.isPrimary || !selected) return;
      e.preventDefault(); e.stopPropagation(); h.setPointerCapture(e.pointerId);
      var p = selected, o = { x: p.x, y: p.y, w: p.w, h: p.h }, c = h.dataset.c, left = c[1] === 'w', top = c[0] === 'n', sx = e.clientX, sy = e.clientY;
      var max = stage.clientWidth * 1.5, set = setting(p), ex = left ? [1, 0] : [0, 1], ey = top ? [1, 0] : [0, 1];
      function move(ev) {
        var w = o.w + (left ? sx - ev.clientX : ev.clientX - sx), hh = o.h + (top ? sy - ev.clientY : ev.clientY - sy);
        var off = ev.ctrlKey || ev.metaKey, at = function (w, hh) { return { x: left ? o.x + o.w - w : o.x, y: top ? o.y + o.h - hh : o.y, w: w, h: hh }; };
        var limit = function (k) { return Math.min(max / o.w, Math.max(Math.max(40 / o.w, 16 / o.h), k)); };
        if (p.kind === 'hero') {
          w = Math.min(max, Math.max(80, w)); hh = Math.min(max, Math.max(40, hh));
          if (!off) { var b = box(at(w, hh)); w += step(b, set, 0, ex) * (left ? -1 : 1); hh += step(b, set, 1, ey) * (top ? -1 : 1); }
        } else {
          var k = limit(Math.max(w / o.w, hh / o.h));
          if (!off) {   // one side decides, because the shape stays the same: the nearest one
            var b2 = box(at(o.w * k, o.h * k)), dx = step(b2, set, 0, ex) * (left ? -1 : 1), dy = step(b2, set, 1, ey) * (top ? -1 : 1);
            var kx = dx ? dx / o.w : 0, ky = dy ? dy / o.h : 0;
            k = limit(k + (kx && (!ky || Math.abs(dx) <= Math.abs(dy)) ? kx : ky));
          }
          w = o.w * k; hh = o.h * k;
        }
        var q = at(w, hh); p.x = q.x; p.y = q.y; p.w = w; p.h = hh; place(p); names();
        if (off) clearGuides(); else drawGuides(box(p), set);
      }
      function end() { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', end); h.removeEventListener('pointercancel', end); clearGuides(); keepInView(p); place(p); }
      h.addEventListener('pointermove', move); h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
    });
  });

  // An empty spot takes the selection away
  stage.addEventListener('pointerdown', function (e) { if (e.target === stage || e.target === layer) { select(null); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } });

  addEventListener('keydown', function (e) {
    if (!selected || e.metaKey || e.ctrlKey || e.altKey || root.classList.contains('is-carrying')) return;
    var step = e.shiftKey ? 10 : 1, d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    var onPart = document.activeElement && document.activeElement.closest('.part, a');
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); remove(selected); }
    else if (e.key === 'Escape') select(null);
    else if (d && !onPart) { e.preventDefault(); selected.x += d[0]; selected.y += d[1]; keepInView(selected); place(selected); names(); }
  });

  addEventListener('resize', function () { pieces.forEach(function (p) { keepInView(p); place(p); }); names(); });

  // ---- The orange "You" cursor follows a mouse over the canvas
  var showYou = function (on) { you.hidden = !on; root.classList.toggle('has-you', on); };
  var last = null;
  function follow(e) {
    if (e.pointerType !== 'mouse') { last = null; if (!you.hidden) showYou(false); return; }
    last = e;
    var there = !root.classList.contains('nf-intro') || stage.classList.contains('is-open');   // during the reveal: a normal cursor until the canvas is there
    var on = root.classList.contains('is-carrying') || (there && inside(stage.getBoundingClientRect(), e.clientX, e.clientY) && !(e.target.closest && e.target.closest('.select__h')));
    if (on === you.hidden) showYou(on);
    if (on) you.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)';
  }
  addEventListener('pointermove', follow);
  addEventListener('nf-canvas', function () { if (last) follow(last); });   // the canvas has grown under a mouse that lies still
  document.addEventListener('pointerleave', function () { last = null; showYou(false); });
})();
