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
  // The limits are set here: Safari on iPhone keeps going past the last phone if it is asked to scroll further
  all('.cs-phones-wrap').forEach(function (w) {
    var row = w.querySelector('.cs-phones'), arrows = all('[data-dir]', w), goal = null, calm = 0;
    var end = function () { return Math.max(0, row.scrollWidth - row.clientWidth); };
    var within = function (v) { return Math.min(end(), Math.max(0, v)); };
    var update = function () {                                  // an arrow with nowhere left to go is faded
      var at = goal === null ? row.scrollLeft : goal;
      arrows.forEach(function (b) { b.setAttribute('aria-disabled', +b.getAttribute('data-dir') < 0 ? at < 4 : at > end() - 4); });
    };
    arrows.forEach(function (b) {
      b.addEventListener('click', function () {
        var one = row.children[1].offsetLeft - row.children[0].offsetLeft;
        var from = within(goal === null ? row.scrollLeft : goal), to = within(from + one * +b.getAttribute('data-dir'));
        if (Math.abs(to - row.scrollLeft) < 1) { goal = null; update(); return; }
        goal = to; update();
        row.scrollTo({ left: to, behavior: reduced ? 'auto' : 'smooth' });
      });
    });
    row.addEventListener('scroll', function () {
      clearTimeout(calm); calm = setTimeout(function () { goal = null; update(); }, 160);
    }, { passive: true });
    row.addEventListener('touchstart', function () { goal = null; }, { passive: true });
    window.addEventListener('resize', function () { goal = null; update(); });
    update();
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

  // ---- The reloTrack logo: dismantle, relocate in a box, reassemble. Plays once by itself, then with the slider ----
  all('.cs-move').forEach(function (box) {
    var lines = all('.cs-move__line', box), crate = box.querySelector('.cs-move__box'), names = all('.cs-move__steps span', box);
    var A = { x: 150, y: 135 }, B = { x: 490, y: 135 }, C = { x: 138, y: 124 };   // the two sites, and the logo's own middle
        var mids = lines.map(function (l) { var b = l.getBBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; });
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
    // The whole story from 0 to 1. Every moment only depends on p, so it can be dragged forwards and backwards
    var clamp01 = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
    var part = function (p, a, b) { return clamp01((p - a) / (b - a)); };
    var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); }, easeIn = function (t) { return t * t; };
    var easeBoth = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
    
    function draw(p) {
      var go = easeBoth(part(p, .46, .62)), hx = A.x + (B.x - A.x) * go, hy = A.y;          // from the old site to the new one
      lines.forEach(function (l, i) {
        var m = mess[i], home = { x: mids[i].x - C.x, y: mids[i].y - C.y };
        var t, x, y, r, k = 1;
        if (p < .34) {                                                                       // the logo falls apart
          t = easeOut(part(p, m.d * .07, .23 + m.d * .07));
          x = home.x + (m.x - home.x) * t; y = home.y + (m.y - home.y) * t; r = m.r * t;
        } else if (p < .64) {                                                                // the parts go into the box
          t = easeIn(part(p, .35 + m.d * .02, .43 + m.d * .02));
          x = m.x * (1 - .78 * t); y = m.y * (1 - .78 * t); r = m.r * (1 - .5 * t); k = 1 - .4 * t;
        } else {                                                                             // they burst out, and find their places again
          t = easeOut(part(p, .65, .76));
          x = m.x * (.22 + .58 * t); y = m.y * (.22 + .63 * t); r = m.r * (.5 + .1 * t); k = .6 + .4 * t;
          t = easeBoth(part(p, .74 + m.d * .06, .94 + m.d * .06));
          x += (home.x - x) * t; y += (home.y - y) * t; r *= 1 - t;
        }
        l.style.transform = 'translate(' + (hx + x - mids[i].x).toFixed(1) + 'px,' + (hy + y - mids[i].y).toFixed(1) + 'px) rotate(' + r.toFixed(1) + 'deg) scale(' + k.toFixed(3) + ')';
      });
      var show = part(p, .35, .39), open = part(p, .645, .70);                               // the box appears; later it swells and lets go
      crate.style.opacity = (show * (1 - part(p, .66, .70))).toFixed(3);
      crate.style.transform = 'translate(' + hx.toFixed(1) + 'px,' + hy + 'px) scale(' + ((.7 + .3 * easeOut(show)) * (1 + .3 * open)).toFixed(3) + ')';
      slider.style.setProperty('--p', p.toFixed(4));
      input.value = Math.round(p * 100);
      var now = p < .004 ? -1 : p < .36 ? 0 : p < .66 ? 1 : 2;                        // dismantle, relocate, reassemble
      names.forEach(function (b, i) { b.classList.toggle('is-on', i === now); });
      input.setAttribute('aria-valuetext', now < 0 ? 'The logo' : names[now].textContent);
    }
    var slider = box.querySelector('.rt-slider'), input = slider.querySelector('input'), key = box.querySelector('.cs-move__play');
    var at = 0, goal = 0, tween = null, raf = 0, last = 0, wait = 0;
    function frame(t) {
      var dt = Math.min(.05, (t - last) / 1000); last = t;
      if (tween) {
        if (tween.t0 === null) tween.t0 = t;
        var q = clamp01((t - tween.t0) / tween.ms);
        // An even speed with a soft start and stop, because the story has its own rhythm
        var s = .08, e = q < s ? q * q / (2 * s) : q > 1 - s ? 1 - s - Math.pow(1 - q, 2) / (2 * s) + 0 : q - s / 2;
        at = goal = tween.from + (tween.to - tween.from) * (q >= 1 ? 1 : e / (1 - s));
        if (q >= 1) { var next = tween.then; tween = null; if (next) next(); else button(); }
      } else {
        at += (goal - at) * (1 - Math.exp(-dt * 16));                                        // follows the finger, a little softly
        if (Math.abs(goal - at) < .0005) at = goal;
      }
      draw(at);
      raf = tween || at !== goal ? requestAnimationFrame(frame) : 0;
    }
    function run() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    function follow(v) { clearTimeout(wait); tween = null; button(); goal = clamp01(v); if (reduced) at = goal; run(); }
    function glide(to, whole, story, then) {
      clearTimeout(wait); if (reduced && !story) { follow(to); return; }
      tween = { from: at, to: to, t0: null, ms: Math.max(500, Math.abs(to - at) * whole), story: story, then: then }; button(); run();
    }
    // Play goes on from where the slider is. At the end it first runs back to the start
    var STORY = 6200;
    function play() { if (at > .995) glide(0, 1400, true, function () { glide(1, STORY, true); }); else glide(1, STORY, true); }
    function button() {
      var on = !!(tween && tween.story);
      key.classList.toggle('is-playing', on); key.setAttribute('aria-label', on ? 'Pause' : 'Play');
    }
    key.addEventListener('click', function () { if (tween && tween.story) follow(at); else play(); });
    // Drag the knob, or press anywhere on the rail. Moving up or down still scrolls the page
    var hand = null;
    var where = function (e) { var r = slider.getBoundingClientRect(); return (e.clientX - r.left - 12.25) / (r.width - 24.5); };
    slider.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      var w = where(e), grip = Math.abs(w - at) < .1;
      hand = { id: e.pointerId, x: e.clientX, off: grip ? at - w : 0, moved: false };
      if (grip) follow(at);
      try { slider.setPointerCapture(e.pointerId); } catch (err) {}
    });
    slider.addEventListener('pointermove', function (e) {
      if (!hand || e.pointerId !== hand.id) return;
      if (!hand.moved && Math.abs(e.clientX - hand.x) > 3) hand.moved = true;
      if (hand.moved) follow(where(e) + hand.off);
    });
    slider.addEventListener('pointerup', function (e) {
      if (!hand || e.pointerId !== hand.id) return;
      if (!hand.moved && !hand.off) glide(clamp01(where(e)), 2600);
      hand = null;
    });
    slider.addEventListener('pointercancel', function () { hand = null; });
    input.addEventListener('input', function () { follow(input.value / 100); });
    draw(0);
    if (!reduced) onView([box], function () { if (!at && !raf && !hand) wait = setTimeout(play, 500); }, .6);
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
