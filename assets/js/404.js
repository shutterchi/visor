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
      frame.hidden = true; root.classList.add('is-carrying'); root.classList.toggle('no-you', e.pointerType !== 'mouse');
    }
    function move(ev) {
      if (ev.pointerId !== id) return;
      if (!ghost) { if (Math.hypot(ev.clientX - sx, ev.clientY - sy) < 4) return; start(); }
      var at = where(ev.clientX, ev.clientY), s = at === 'panel' || (isNew && at === 'out') ? small : big;
      ghost.style.left = ev.clientX + 'px'; ghost.style.top = ev.clientY + 'px';
      ghost.style.width = s.w + 'px'; ghost.style.height = s.h + 'px';
      ghost.classList.toggle('is-out', at !== 'canvas');
    }
    function end(ev) {
      if (ev.pointerId !== id) return;
      removeEventListener('pointermove', move); removeEventListener('pointerup', end); removeEventListener('pointercancel', end);
      root.classList.remove('is-carrying', 'no-you');
      if (!ghost) return;
      ghost.remove();
      if (isNew) { justDragged = true; setTimeout(function () { justDragged = false; }, 0); }
      else from.el.classList.remove('is-held');
      var at = ev.type === 'pointercancel' ? 'out' : where(ev.clientX, ev.clientY), s = stage.getBoundingClientRect();
      if (at === 'canvas') {
        var x = ev.clientX - s.left - fx * big.w, y = ev.clientY - s.top - fy * big.h, p = from;
        if (isNew) {
          p = add(kind, x, y, big.w, big.h);
          var art2 = p.el.firstChild;
          if (!calm && art2.animate) { art2.style.transformOrigin = fx * 100 + '% ' + fy * 100 + '%'; art2.animate([{ transform: 'rotate(-3deg)' }, { transform: 'none' }], { duration: 180, easing: 'ease-out' }); }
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
      var max = stage.clientWidth * 1.5;
      function move(ev) {
        var w = o.w + (left ? sx - ev.clientX : ev.clientX - sx), hh = o.h + (top ? sy - ev.clientY : ev.clientY - sy);
        if (p.kind === 'hero') { w = Math.min(max, Math.max(80, w)); hh = Math.min(max, Math.max(40, hh)); }
        else { var k = Math.max(w / o.w, hh / o.h); k = Math.min(max / o.w, Math.max(Math.max(40 / o.w, 16 / o.h), k)); w = o.w * k; hh = o.h * k; }
        p.x = left ? o.x + o.w - w : o.x; p.y = top ? o.y + o.h - hh : o.y; p.w = w; p.h = hh; place(p); names();
      }
      function end() { h.removeEventListener('pointermove', move); h.removeEventListener('pointerup', end); h.removeEventListener('pointercancel', end); keepInView(p); place(p); }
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
  addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') { if (!you.hidden) showYou(false); return; }
    var on = root.classList.contains('is-carrying') || (inside(stage.getBoundingClientRect(), e.clientX, e.clientY) && !(e.target.closest && e.target.closest('.select__h')));
    if (on === you.hidden) showYou(on);
    if (on) you.style.transform = 'translate(' + e.clientX + 'px,' + e.clientY + 'px)';
  });
  document.addEventListener('pointerleave', function () { showYou(false); });
})();
