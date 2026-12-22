// Case study pages: the small interactive pieces.
(function () {
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var ease = function (t) { return 1 - Math.pow(1 - t, 3); };

  // Run fn once, the first time el comes into view
  function onView(els, fn, threshold) {
    if (!('IntersectionObserver' in window)) { els.forEach(fn); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { fn(e.target); io.unobserve(e.target); } });
    }, { threshold: threshold || .3 });
    els.forEach(function (el) { io.observe(el); });
  }
  var all = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  // ---- Numbers that count up ("450+", "2,000+ t", "8 × 6") ----
  onView(all('[data-count]'), function (el) {
    var text = el.getAttribute('data-count');
    if (reduced) { el.textContent = text; return; }
    var parts = text.split(/(\d[\d,]*)/);          // keeps numbers and what is around them
    var t0 = performance.now(), dur = 1400;
    (function step(now) {
      var p = ease(clamp((now - t0) / dur, 0, 1));
      el.textContent = parts.map(function (s) {
        if (!/^\d[\d,]*$/.test(s)) return s;
        var n = Math.round(parseInt(s.replace(/,/g, ''), 10) * p);
        return s.indexOf(',') > -1 ? n.toLocaleString('en-US') : String(n);
      }).join('');
      if (p < 1) requestAnimationFrame(step);
    })(t0);
  }, .5);

  // ---- Big quotes: the words come in one after another ----
  all('.cs-quote p').forEach(function (p) {
    var words = p.textContent.trim().split(/\s+/);
    p.innerHTML = words.map(function (w, i) {
      return '<span class="w" style="transition-delay:' + (i * 55) + 'ms">' + w.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>';
    }).join(' ');
  });
  onView(all('.cs-quote'), function (q) { q.classList.add('is-on'); }, .6);

  onView(all('.cs-tree'), function (t) { t.classList.add('is-in'); }, .3);

  // ---- Scattered websites come together into one honeycomb, with the scroll ----
  all('.cs-scatter').forEach(function (box) {
    var wins = all('.cs-scatter__win', box), hive = box.querySelector('.cs-scatter__hive');
    var labels = all('.cs-scatter__label', box);
    var seeds = wins.map(function (w, i) {
      var a = (i / wins.length) * Math.PI * 2 + (i % 3) * .4;
      return { a: a, r: .62 + (i % 4) * .1, rot: ((i * 37) % 30) - 15, d: (i % 5) * .04 };
    });
    var ticking = false;
    function draw() {
      ticking = false;
      var r = box.getBoundingClientRect(), vh = window.innerHeight;
      // Starts once most of the box is in view, and is done when the box sits in the middle of the screen
      var from = vh - r.height * .8, to = vh * .42 - r.height / 2;
      var p = reduced ? 1 : clamp((from - r.top) / (from - to), 0, 1);
      var W = r.width / 2, H = r.height / 2;
      wins.forEach(function (w, i) {
        var s = seeds[i], k = clamp((p - s.d) / (.8 - s.d), 0, 1); k = k * k * (3 - 2 * k);
        var x = Math.cos(s.a) * (W - 40) * s.r * (1 - k), y = Math.sin(s.a) * H * s.r * (1 - k);
        w.style.transform = 'translate(' + x + 'px,' + y + 'px) rotate(' + s.rot * (1 - k) + 'deg) scale(' + (1 - .6 * k) + ')';
        w.style.opacity = String(1 - clamp((k - .7) / .3, 0, 1));
      });
      var h = clamp((p - .7) / .3, 0, 1);
      hive.style.opacity = String(h);
      hive.style.transform = 'scale(' + (.6 + .4 * ease(h)) + ')';
      labels[0].style.opacity = String(1 - clamp(p / .25, 0, 1));
      labels[1].style.opacity = String(clamp((h - .4) / .6, 0, 1));
    }
    function req() { if (!ticking) { ticking = true; requestAnimationFrame(draw); } }
    window.addEventListener('scroll', req, { passive: true });
    window.addEventListener('resize', req);
    draw();
  });

  // ---- Honeycomb: pick a category to see its colour scale ----
  all('.cs-hive').forEach(function (hive) {
    var scale = all('.cs-scale i', hive), name = hive.querySelector('.cs-hive__name');
    var hexes = all('.hex', hive);
    function pick(h) {
      hexes.forEach(function (x) { x.classList.toggle('is-active', x === h); });
      hive.classList.toggle('has-active', !!h);
      var cols = h ? h.getAttribute('data-scale').split(',') : null;
      scale.forEach(function (i, k) { i.style.background = cols ? cols[k] : ''; });
      if (name) name.textContent = h ? h.getAttribute('data-name') + ': its own six-step colour scale' : name.getAttribute('data-default');
    }
    hexes.forEach(function (h) {
      h.addEventListener('mouseenter', function () { pick(h); });
      h.addEventListener('click', function () { pick(h); });
      h.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(h); } });
    });
    pick(hexes[0]);
  });

  // ---- Token explorer: switch the demo between light and dark mode ----
  all('.cs-tokens').forEach(function (box) {
    var data = JSON.parse(box.getAttribute('data-scales'));   // {category: [10,20,40,60,80,90]}
    var demo = box.querySelector('.cs-demo'), btns = all('.cs-toggle button', box);
    // Light mode → dark mode, as in the Figma slide: 10→90, 20→80, positive 40→60, negative 60→40, 80→20
    var IDX = { 10: 0, 20: 1, 40: 2, 60: 3, 80: 4, 90: 5 };
    var MAP = { light: { bg: 10, card: 20, pos: 40, neg: 60, text: 80 }, dark: { bg: 90, card: 80, pos: 60, neg: 40, text: 20 } };
    function paint(mode) {
      var m = MAP[mode];
      demo.style.background = mode === 'dark' ? '#000' : '#fff';
      all('.cs-demo__card', demo).forEach(function (c) {
        var s = data[c.getAttribute('data-cat')];
        c.style.background = s[IDX[m.bg]];
        c.querySelector('b').style.color = s[IDX[m.text]];
        all('i', c).forEach(function (i) { i.style.background = s[IDX[m.card]]; });
        var u = c.querySelector('u'); u.style.background = s[IDX[m.neg]]; u.style.color = s[IDX[m.bg]];
      });
      btns.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === mode)); });
    }
    btns.forEach(function (b) { b.addEventListener('click', function () { paint(b.getAttribute('data-mode')); stop(); }); });
    paint('light');
    // Flips by itself every few seconds until someone uses the switch
    var timer = null, mode = 'light';
    function stop() { clearInterval(timer); timer = null; }
    onView([box], function () {
      if (reduced) return;
      timer = setInterval(function () { mode = mode === 'light' ? 'dark' : 'light'; paint(mode); }, 2600);
    }, .4);
  });

  // ---- Tabbed screen viewer: moves on by itself until someone picks a tab ----
  all('.cs-viewer').forEach(function (v) {
    var tabs = all('.cs-tab', v), panels = all('.cs-stage > *', v), cur = 0, auto = !reduced, timer = null;
    var DUR = 5000;
    v.style.setProperty('--dur', DUR + 'ms');
    function show(i) {
      cur = i;
      tabs.forEach(function (t, k) {
        t.setAttribute('aria-selected', String(k === i));
        var bar = t.querySelector('.cs-tab__bar');
        bar.classList.remove('is-running'); void bar.offsetWidth;
        if (auto && k === i) bar.classList.add('is-running');
      });
      panels.forEach(function (p, k) { p.classList.toggle('is-on', k === i); });
      clearTimeout(timer);
      if (auto) timer = setTimeout(function () { show((cur + 1) % tabs.length); }, DUR);
    }
    tabs.forEach(function (t, k) { t.addEventListener('click', function () { auto = false; show(k); }); });
    show(0);
    clearTimeout(timer);
    onView([v], function () { show(0); }, .4);
  });

  // ---- Timeline: the line fills as you scroll past it ----
  all('.cs-timeline').forEach(function (tl) {
    var fill = tl.querySelector('.cs-timeline__fill'), steps = all('.cs-step', tl), ticking = false;
    function draw() {
      ticking = false;
      var r = tl.getBoundingClientRect(), vh = window.innerHeight;
      var p = reduced ? 1 : clamp((vh * .8 - r.top) / (r.height + vh * .3), 0, 1);
      fill.style.setProperty('--p', p.toFixed(3));
      steps.forEach(function (s, i) { s.classList.toggle('is-reached', p >= i / steps.length + .02); });
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(draw); } }, { passive: true });
    draw();
  });

  // ---- Phones: arrows scroll the row by one phone ----
  all('.cs-phones-wrap').forEach(function (w) {
    var row = w.querySelector('.cs-phones');
    all('[data-dir]', w).forEach(function (b) {
      b.addEventListener('click', function () {
        var one = row.querySelector('.cs-phone').getBoundingClientRect().width + 24;
        row.scrollBy({ left: one * +b.getAttribute('data-dir'), behavior: 'smooth' });
      });
    });
  });

  // ---- Tall pages: on touch screens they scroll inside their frame when they come into view ----
  if (window.matchMedia && matchMedia('(hover: none)').matches && !reduced) {
    onView(all('.cs-page .tile'), function (t) { t.classList.add('is-scrolling'); }, .6);
  }

  // ---- Entity tree: tap a part to light up its path up to the container ----
  all('.cs-tree').forEach(function (tree) {
    var nodes = all('.cs-node', tree);
    nodes.forEach(function (n, i) {
      n.style.setProperty('--i', i);
      n.addEventListener('click', function () {
        var path = [], lvl = +n.getAttribute('data-lvl');
        path.push(n);
        for (var k = i - 1; k >= 0 && lvl > 0; k--) {
          var l = +nodes[k].getAttribute('data-lvl');
          if (l < lvl) { path.push(nodes[k]); lvl = l; }
        }
        var same = n.classList.contains('is-path') && tree.classList.contains('has-path') && path.length === all('.is-path', tree).length;
        nodes.forEach(function (x) { x.classList.toggle('is-path', !same && path.indexOf(x) > -1); });
        tree.classList.toggle('has-path', !same);
      });
    });
  });

  // ---- Brand swatches: tap to copy the colour ----
  all('.cs-swatch').forEach(function (s) {
    s.addEventListener('click', function () {
      var hex = s.getAttribute('data-hex');
      if (navigator.clipboard) navigator.clipboard.writeText(hex).catch(function () {});
      var old = s.textContent; s.textContent = 'Copied';
      setTimeout(function () { s.textContent = old; }, 900);
    });
  });

  // ---- Every piece fits: the loose hexagon finds its place as you scroll ----
  all('.cs-fit').forEach(function (box) {
    var piece = box.querySelector('.piece'), ticking = false;
    var dx = +piece.getAttribute('data-dx'), dy = +piece.getAttribute('data-dy');
    function draw() {
      ticking = false;
      var r = box.getBoundingClientRect(), vh = window.innerHeight;
      var from = vh - r.height * .6, to = vh * .42 - r.height / 2;
      var p = reduced ? 1 : clamp((from - r.top) / (from - to), 0, 1);
      var k = 1 - Math.pow(1 - p, 2);
      piece.setAttribute('transform', 'translate(' + dx * (1 - k) + ' ' + (dy * (1 - k) - Math.sin(k * Math.PI) * 40) + ') rotate(' + 60 * (1 - k) + ' ' + piece.getAttribute('data-c') + ')');
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(draw); } }, { passive: true });
    window.addEventListener('resize', draw);
    draw();
  });

  // ---- The reloTrack logo: dismantle, relocate, reassemble ----
  all('.cs-move').forEach(function (box) {
    var lines = all('path', box), btns = all('.cs-move__steps button', box), timers = [];
    var A = { x: 150, y: 130 }, B = { x: 490, y: 130 }, C = { x: 138, y: 124 };   // the two sites, and the logo's own middle
    var here = A, state = 'whole';
    var mids = lines.map(function (l) { var b = l.getBBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
    lines.forEach(function (l, i) { l.style.setProperty('--i', i); });
    function put(place, apart) {
      lines.forEach(function (l, i) {
        var x, y;
        if (!apart) { x = place.x - C.x; y = place.y - C.y; }
        else { x = place.x + (i % 9 - 4) * 23 - mids[i].x; y = place.y + (Math.floor(i / 9) - 1.5) * 44 - mids[i].y; }
        l.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      });
    }
    function mark(k) { btns.forEach(function (b, i) { b.classList.toggle('is-on', i === k); }); }
    function other() { return here === A ? B : A; }
    function go(k) {
      mark(k);
      if (k === 0) { put(here, true); state = 'apart'; }
      if (k === 1) {
        if (state === 'whole') { put(here, true); }
        var next = other(); here = next; state = 'apart';
        put(next, true);
      }
      if (k === 2) { put(here, false); state = 'whole'; }
    }
    function play() {
      timers.forEach(clearTimeout);
      timers = [setTimeout(function () { go(0); }, 500), setTimeout(function () { go(1); }, 2300), setTimeout(function () { go(2); }, 4300)];
    }
    btns.forEach(function (b, k) { b.addEventListener('click', function () { timers.forEach(clearTimeout); go(k); }); });
    put(A, false);
    if (!reduced) onView([box], play, .6);
  });

  // ---- The factory lights: dark mode, the way people on site need it ----
  all('.cs-lights').forEach(function (box) {
    var sw = box.querySelector('.cs-switch'), text = box.querySelector('.cs-lights__bar p');
    function set(dark) {
      box.classList.toggle('is-dark', dark);
      sw.setAttribute('aria-checked', String(!dark));
      text.textContent = text.getAttribute(dark ? 'data-off' : 'data-on');
    }
    sw.addEventListener('click', function () { set(!box.classList.contains('is-dark')); });
  });
})();
