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
      // Starts once most of the box is in view, and is done just before the box reaches the middle of the screen
      var from = vh - r.height * .8, to = vh * .55 - r.height / 2;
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
      box.setAttribute('data-mode', mode);
      demo.style.background = mode === 'dark' ? '#000' : '#fff';
      all('.cs-demo__card', demo).forEach(function (c) {
        var s = data[c.getAttribute('data-cat')];
        c.style.background = s[IDX[m.bg]];
        c.querySelector('b').style.color = s[IDX[m.text]];
        all('i', c).forEach(function (i, n) { i.style.background = s[IDX[n ? m.card : m.pos]]; });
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
    var tabs = all('.cs-tab', v), stages = all('.cs-stage', v), cur = 0, auto = !reduced, timer = null;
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
      stages.forEach(function (s) { [].forEach.call(s.children, function (p, k) { p.classList.toggle('is-on', k === i); }); });
      clearTimeout(timer);
      if (auto) timer = setTimeout(function () { show((cur + 1) % tabs.length); }, DUR);
    }
    tabs.forEach(function (t, k) { t.addEventListener('click', function () { auto = false; show(k); }); });
    show(0);
    clearTimeout(timer);
    onView([v], function () { show(0); }, .4);
  });

  // ---- Rows that appear one by one: wait until every picture is ready, so they always come in order
  onView(all('[data-steps]'), function (row) {
    var go = function () { row.classList.add('is-in'); };
    var ready = all('img', row).map(function (i) { i.loading = 'eager'; return i.decode ? i.decode().catch(function () {}) : null; });
    Promise.race([Promise.all(ready), new Promise(function (ok) { setTimeout(ok, 1500); })]).then(go);
  }, .3);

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
    var nodes = all('.cs-node', tree), touched = false;
    function pick(i) {
      var n = nodes[i], path = [n], lvl = +n.getAttribute('data-lvl');
      for (var k = i - 1; k >= 0 && lvl > 0; k--) {
        var l = +nodes[k].getAttribute('data-lvl');
        if (l < lvl) { path.unshift(nodes[k]); lvl = l; }
      }
      var same = n.classList.contains('is-path') && path.length === all('.is-path', tree).length;
      nodes.forEach(function (x) {
        x.classList.toggle('is-path', !same && path.indexOf(x) > -1);
        x.style.setProperty('--step', Math.max(0, path.indexOf(x)));
      });
      tree.classList.toggle('has-path', !same);
    }
    nodes.forEach(function (n, i) {
      n.style.setProperty('--i', i);
      n.addEventListener('click', function () { touched = true; tree.classList.add('is-ready'); pick(i); });
    });
    // The rows come in one by one, then one part shows where it belongs
    onView([tree], function () {
      tree.classList.add('is-in');
      setTimeout(function () { tree.classList.add('is-ready'); if (!touched) pick(4); }, reduced ? 0 : 1500);
    }, .4);
  });

  // ---- Every piece fits: the loose hexagon finds its place as you scroll ----
  all('.cs-fit').forEach(function (box) {
    var piece = box.querySelector('.piece'), ticking = false;
    var dx = +piece.getAttribute('data-dx'), dy = +piece.getAttribute('data-dy');
    function draw() {
      ticking = false;
      var r = box.getBoundingClientRect(), vh = window.innerHeight;
      // Done while the picture is still a little below the middle of the screen
      var from = vh - r.height * .6, to = vh * .62 - r.height / 2;
      var p = reduced ? 1 : clamp((from - r.top) / (from - to), 0, 1);
      var k = 1 - Math.pow(1 - p, 2);
      piece.setAttribute('transform', 'translate(' + dx * (1 - k) + ' ' + (dy * (1 - k) - Math.sin(k * Math.PI) * 40) + ') rotate(' + 60 * (1 - k) + ' ' + piece.getAttribute('data-c') + ')');
    }
    window.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(draw); } }, { passive: true });
    window.addEventListener('resize', draw);
    draw();
  });

  // ---- The reloTrack logo: dismantle, relocate in a box, reassemble. Plays once by itself, then with the buttons ----
  all('.cs-move').forEach(function (box) {
    var lines = all('.cs-move__line', box), crate = box.querySelector('.cs-move__box'), btns = all('.cs-move__steps button', box), timers = [];
    var A = { x: 150, y: 135 }, B = { x: 490, y: 135 }, C = { x: 138, y: 124 };   // the two sites, and the logo's own middle
    var N = lines.length, here = A, packed = false;
    var mids = lines.map(function (l) { var b = l.getBBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
    var OUT = 'cubic-bezier(.16, 1, .3, 1)', INOUT = 'cubic-bezier(.6, 0, .2, 1)', IN = 'cubic-bezier(.5, 0, .8, .4)';
    // The same "random" numbers every time, so the mess always looks good
    var seed = 11, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    // Loose parts lie around the spot where the box will appear and leave that spot empty.
    // Every part tries a number of random places and takes the one farthest from the others, so they spread out evenly
    var size = lines.map(function (l) { var b = l.getBBox(); return Math.sqrt(b.width * b.width + b.height * b.height) / 2; });
    var BOX = { x: 62, y: 46 }, ROOM = { x: 142, y: 127 };                       // half sizes: the box, and the floor around it
    var mess = [], order = lines.map(function (l, i) { return i; }).sort(function (a, b) { return size[b] - size[a]; });
    order.forEach(function (i) {
      var best = null, far = -Infinity, tries = 0, w = ROOM.x - size[i], h = ROOM.y - size[i];
      for (var n = 0; n < 2000 && tries < 14; n++) {
        var x = (rnd() * 2 - 1) * w, y = (rnd() * 2 - 1) * h;
        var gap = Math.max(Math.abs(x) - BOX.x, Math.abs(y) - BOX.y) - size[i] * .8;   // how far it stays off the box
        if (gap < 4 || Math.pow(Math.abs(x) / w, 2.6) + Math.pow(Math.abs(y) / h, 2.6) > 1) continue;   // not on the box, not in the far corners
        tries++;
        var near = Infinity;
        mess.forEach(function (m, k) { near = Math.min(near, Math.hypot(m.x - x, m.y - y) - (size[i] + size[k]) * .5); });
        if (near > far) { far = near; best = { x: x, y: y, r: 0, d: 0 }; }
      }
      best.r = (rnd() - .5) * 320; best.d = rnd(); mess[i] = best;
    });
    // Step by step: where every line goes, how long it takes, how it moves, and how much later the last one leaves
    function lay(spot, t, e, spread) {
      lines.forEach(function (l, i) {
        var s = spot(i);
        l.style.setProperty('--t', t + 's'); l.style.setProperty('--e', e); l.style.setProperty('--d', (mess[i].d * spread).toFixed(3) + 's');
        l.style.transform = 'translate(' + (s.x - (s.free ? 0 : mids[i].x)).toFixed(1) + 'px,' + (s.y - (s.free ? 0 : mids[i].y)).toFixed(1) + 'px) rotate(' + (s.r || 0).toFixed(0) + 'deg) scale(' + (s.k || 1) + ')';
      });
    }
    var whole = function () { return { x: here.x - C.x, y: here.y - C.y, free: true }; };
    var loose = function (i) { return { x: here.x + mess[i].x, y: here.y + mess[i].y, r: mess[i].r }; };
    var burst = function (i) { return { x: here.x + mess[i].x * .8, y: here.y + mess[i].y * .85, r: mess[i].r * .6 }; };
    var inside = function (i) { return { x: here.x + mess[i].x * .22, y: here.y + mess[i].y * .22, r: mess[i].r * .5, k: .6 }; };
    function put(k, show, t, e, d) {
      crate.style.setProperty('--t', t + 's'); crate.style.setProperty('--e', e); crate.style.setProperty('--d', (d || 0) + 's');
      crate.style.opacity = show ? '1' : '0';
      crate.style.transform = 'translate(' + here.x + 'px,' + here.y + 'px) scale(' + k + ')';
    }
    function mark(k) { btns.forEach(function (b, i) { b.classList.toggle('is-on', i === k); }); }
    function later(ms, fn) { timers.push(setTimeout(fn, ms)); }
    function stop() { timers.forEach(clearTimeout); timers = []; }
    function open() {               // the box swells a little and lets go
      packed = false;
      put(1.12, true, .16, 'ease-out');
      later(150, function () { put(1.3, false, .3, 'ease-out'); });
    }
    function go(k) {
      mark(k);
      if (k === 0) {
        if (packed) { open(); later(150, function () { lay(loose, .9, OUT, .08); }); }
        else { put(1.1, false, .2, 'ease-out'); lay(loose, 1.1, OUT, .3); }   // also hides a box that was still opening
      }
      if (k === 1) {
        var move = function () {
          here = here === A ? B : A;
          put(1, true, 1, INOUT); lay(inside, 1, INOUT, 0);
        };
        if (packed) { move(); return; }
        // A box appears, the parts go in, and off it goes
        crate.style.setProperty('--t', '0s'); crate.style.setProperty('--d', '0s');
        crate.style.transform = 'translate(' + here.x + 'px,' + here.y + 'px) scale(.7)'; crate.getBoundingClientRect();
        put(1, true, .45, OUT);
        lay(inside, .5, IN, .3);
        packed = true;
        later(900, move);
      }
      if (k === 2) {
        if (packed) {
          open();
          later(150, function () { lay(burst, .6, OUT, .06); });
          later(720, function () { lay(whole, .9, INOUT, .35); });
        } else { put(1.1, false, .2, 'ease-out'); lay(whole, .9, INOUT, .35); }
      }
    }
    btns.forEach(function (b, k) { b.addEventListener('click', function () { stop(); go(k); }); });
    lay(whole, 0, 'ease', 0); put(.7, false, 0, 'ease');
    box.getBoundingClientRect(); box.classList.add('is-live');
    if (!reduced) onView([box], function () {
      later(500, function () { go(0); }); later(2200, function () { go(1); }); later(4700, function () { go(2); });
    }, .6);
  });

  // ---- reloTrack buttons: a click shows the loading state for two rounds, then the label comes back ----
  all('.rt-btn').forEach(function (b) {
    b.addEventListener('touchstart', function () {}, { passive: true });   // lets iPhones show the pressed state
    b.addEventListener('click', function () {
      if (b.classList.contains('is-loading')) return;
      b.classList.add('is-loading'); b.setAttribute('aria-busy', 'true');
      setTimeout(function () { b.classList.remove('is-loading'); b.removeAttribute('aria-busy'); }, 2400);
    });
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
