// The floating button on the case study pages. It is a normal link, and also a toy: grab it, throw it, let it bounce.
// new roots: a hexagon that spins. reloTrack: the logo's circle, triangle and square; it becomes the next one at every wall.
(function () {
  var el = document.querySelector('.toy');
  if (!el) return;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var body = el.querySelector('.toy__body'), shape = el.querySelector('.toy__shape'), label = el.querySelector('.toy__label');
  var kind = el.getAttribute('data-toy');
  var x = 0, y = 0, vx = 0, vy = 0, turn = 0, spin = 0;       // where it is, how fast, how far it is turned
  var sq = 0, sqv = 0, sqAxis = 0;                             // how squashed it is, and along which axis (0 = side wall, 1 = floor or ceiling)
  var toRight = false;                                          // the entrance always ends on the right: texts start on the left
  var mode = 'rest', last = 0, raf = 0, W = 0, H = 0, R = 0, T = 0;
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  // ---- The three shapes of reloTrack, as a distance from the middle for every direction, so any of them can melt into the next ----
  var N = 90, morph = 1, morphV = 0, from = 0, to = 0, SHAPES = null;
  if (kind === 'relotrack') {
    var poly = function (pts, round) {           // a rounded polygon: walk out from the middle until we leave it
      var inside = function (px, py) {
        var d = Infinity, s = 1;
        for (var i = 0, j = pts.length - 1; i < pts.length; j = i++) {
          var a = pts[i], b = pts[j], ex = b[0] - a[0], ey = b[1] - a[1], wx = px - a[0], wy = py - a[1];
          var k = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey), 0, 1), dx = wx - ex * k, dy = wy - ey * k;
          d = Math.min(d, dx * dx + dy * dy);
          var c1 = py >= a[1], c2 = py < b[1], c3 = ex * wy > ey * wx;
          if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
        }
        return s * Math.sqrt(d) < round;
      };
      var out = [];
      for (var n = 0; n < N; n++) {
        var t = n / N * Math.PI * 2, lo = 0, hi = 120;
        for (var q = 0; q < 24; q++) { var m = (lo + hi) / 2; if (inside(Math.cos(t) * m, Math.sin(t) * m)) lo = m; else hi = m; }
        out.push(lo);
      }
      return out;
    };
    var circle = []; for (var c = 0; c < N; c++) circle.push(50);
    SHAPES = [
      { r: circle, c: [150, 7, 150], ty: 0 },
      { r: poly([[-41, -28], [41, -28], [0, 43]], 14), c: [0, 100, 215], ty: -9 },
      { r: poly([[-31, -31], [31, -31], [31, 31], [-31, 31]].map(function (p) { var a = .70; return [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)]; }), 14), c: [0, 146, 110], ty: 0 }
    ];
  }
  function drawShape() {
    if (!SHAPES) return;
    var a = SHAPES[from], b = SHAPES[to], d = '', k = morph, kc = clamp(k, 0, 1);
    for (var n = 0; n < N; n++) {
      var t = n / N * Math.PI * 2, r = a.r[n] + (b.r[n] - a.r[n]) * k;
      d += (n ? 'L' : 'M') + (Math.cos(t) * r).toFixed(2) + ' ' + (Math.sin(t) * r).toFixed(2);
    }
    shape.setAttribute('d', d + 'Z');
    shape.setAttribute('fill', 'rgb(' + a.c.map(function (v, i) { return Math.round(v + (b.c[i] - v) * kc); }).join(',') + ')');
    label.style.transform = 'translateY(' + ((a.ty + (b.ty - a.ty) * kc) * R / 50).toFixed(1) + 'px)';
  }
  function nextShape() { if (!SHAPES) return; from = to; to = (to + 1) % 3; morph = 0; morphV = 0; }

  // ---- The room: the window, below the header ----
  function measure() {
    W = document.documentElement.clientWidth; H = window.innerHeight; R = el.offsetWidth / 2;
    var nav = document.querySelector('.nav');
    T = (nav && !nav.classList.contains('is-open') ? nav.getBoundingClientRect().bottom : 80) + 4;
  }
  var EDGE = 10;
  function place() {
    el.style.transform = 'translate(' + (x - R).toFixed(1) + 'px,' + (y - R).toFixed(1) + 'px)';
    var a = 1 - sq, b = 1 + sq * .7;
    body.style.transform = 'scale(' + (sqAxis ? b : a).toFixed(3) + ',' + (sqAxis ? a : b).toFixed(3) + ') rotate(' + turn.toFixed(1) + 'deg)';
  }
  function hit(axis, speed) {
    if (speed < 90) return;
    sqAxis = axis; sq = Math.max(sq, clamp(speed / 6000, .05, .28)); sqv = 0;
    nextShape();
  }
  function step(now) {
    var dt = Math.min(.032, (now - last) / 1000 || .016); last = now;
    if (mode === 'free') {
      x += vx * dt; y += vy * dt;
      var f = Math.exp(-1.1 * dt); vx *= f; vy *= f;
      var l = R + 2, r = W - R - 2, t = T + R, b = H - R - 2;
      if (x < l && vx < 0) { hit(0, -vx); x = l; vx = -vx * .78; spin += vy * .12; }
      if (x > r && vx > 0) { hit(0, vx); x = r; vx = -vx * .78; spin -= vy * .12; }
      if (y < t && vy < 0) { hit(1, -vy); y = t; vy = -vy * .78; spin -= vx * .12; }
      if (y > b && vy > 0) { hit(1, vy); y = b; vy = -vy * .78; spin += vx * .12; }
      spin = clamp(spin, -900, 900) * Math.exp(-.9 * dt);
      turn += spin * dt;
      if (Math.hypot(vx, vy) < 130) mode = 'home';
    } else if (mode === 'home') {
      // Out of the way: a soft pull to the nearest side, and upright again so the words can be read
      var tx = x < W / 2 && !toRight ? R + EDGE : W - R - EDGE, ty = clamp(y, T + R + EDGE, H - R - EDGE), up = Math.round(turn / 360) * 360;
      vx += ((tx - x) * 42 - vx * 11) * dt; vy += ((ty - y) * 42 - vy * 11) * dt; spin += ((up - turn) * 50 - spin * 11) * dt;
      x += vx * dt; y += vy * dt; turn += spin * dt;
      if (Math.abs(tx - x) + Math.abs(ty - y) < .4 && Math.hypot(vx, vy) < 4 && Math.abs(up - turn) < .3 && Math.abs(spin) < 3) { x = tx; y = ty; turn = 0; vx = vy = spin = 0; mode = 'rest'; }
    } else if (mode === 'held') {
      // It leans into the movement while it is carried
      var lean = clamp(vx * .02, -22, 22); spin = 0; turn += (lean - turn) * Math.min(1, dt * 12);
      vx *= Math.exp(-9 * dt); vy *= Math.exp(-9 * dt);
    }
    sqv += (-sq * 420 - sqv * 16) * dt; sq += sqv * dt;
    if (morph !== 1 || morphV) { morphV += ((1 - morph) * 260 - morphV * 20) * dt; morph += morphV * dt; if (Math.abs(1 - morph) < .002 && Math.abs(morphV) < .02) { morph = 1; morphV = 0; } drawShape(); }
    place();
    if (mode === 'rest' && Math.abs(sq) < .002 && Math.abs(sqv) < .02 && morph === 1) { sq = 0; place(); raf = 0; return; }
    raf = requestAnimationFrame(step);
  }
  function run() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } }

  // ---- Hands ----
  var grab = null, trail = [], moved = false;
  el.addEventListener('dragstart', function (e) { e.preventDefault(); });
  el.addEventListener('contextmenu', function (e) { if (grab) e.preventDefault(); });
  el.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    measure(); grab = { dx: x - e.clientX, dy: y - e.clientY, x: e.clientX, y: e.clientY, id: e.pointerId }; moved = false;
    trail = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }];
    toRight = false; mode = 'held'; vx = vy = 0; el.classList.add('is-held');
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    run();
  });
  el.addEventListener('pointermove', function (e) {
    if (!grab || e.pointerId !== grab.id) return;
    if (!moved && Math.hypot(e.clientX - grab.x, e.clientY - grab.y) > 6) moved = true;
    if (!moved) return;
    x = clamp(e.clientX + grab.dx, R, W - R); y = clamp(e.clientY + grab.dy, R, H - R);
    trail.push({ x: e.clientX, y: e.clientY, t: e.timeStamp });
    while (trail.length > 2 && e.timeStamp - trail[0].t > 90) trail.shift();
    var a = trail[0], dt = Math.max(8, e.timeStamp - a.t) / 1000;
    vx = (e.clientX - a.x) / dt; vy = (e.clientY - a.y) / dt;
    run();
  });
  function letGo(e) {
    if (!grab || (e && e.pointerId !== grab.id)) return;
    var stale = !e || e.timeStamp - trail[trail.length - 1].t > 80;     // held still before letting go: no throw
    grab = null; el.classList.remove('is-held');
    if (!moved || stale) { vx = vy = 0; } else {
      var s = Math.hypot(vx, vy), m = 3400; if (s > m) { vx *= m / s; vy *= m / s; }
      spin = clamp(vx * .35, -700, 700);
    }
    mode = reduced || Math.hypot(vx, vy) < 130 ? 'home' : 'free'; run();
  }
  el.addEventListener('pointerup', letGo);
  el.addEventListener('pointercancel', letGo);
  el.addEventListener('click', function (e) { if (moved) { e.preventDefault(); moved = false; } });   // a throw is not a click

  window.addEventListener('resize', function () {
    var right = x > W / 2, oldH = H; measure();
    if (mode === 'rest') { x = right ? W - R - EDGE : R + EDGE; y = clamp(y + (H - oldH), T + R + EDGE, H - R - EDGE); place(); } else run();
  });

  // ---- The entrance: tossed in from the left, it bounces off the walls and finds its place. That also shows it can be thrown ----
  measure(); drawShape();
  x = W - R - EDGE; y = H - R - EDGE - 12; place();
  if (reduced) { el.classList.add('is-in'); return; }
  setTimeout(function () {
    measure();
    x = -R; y = H * .45; el.classList.add('is-in');
    vx = clamp(W * 1.7, 800, 2100); vy = 620; spin = 260; mode = 'free'; toRight = true;
    run();
  }, 1200);
})();
