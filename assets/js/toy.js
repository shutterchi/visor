// The floating button on the case study pages. It is a normal link, and also a toy: grab it, throw it, let it bounce.
// There is no gravity: it floats until it runs out of speed and stays there, in whatever position and form.
// It is soft: a wall squeezes it, and it wobbles when it lets go.
// When the page scrolls it leans and stretches towards the nearest side, left or right, and then shoots there, out of the way.
// new roots: a hexagon that spins. reloTrack: the logo's circle, triangle and square; it becomes the next one at every wall.
(function () {
  var el = document.querySelector('.toy');
  if (!el) return;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var body = el.querySelector('.toy__body'), shape = el.querySelector('.toy__shape'), label = el.querySelector('.toy__label');
  var kind = el.getAttribute('data-toy');
  var x = 0, y = 0, vx = 0, vy = 0, turn = 0, spin = 0;       // where it is, how fast, how far it is turned
  var sq = [0, 0], sqv = [0, 0], pull = [0, 0];                // how squeezed it is sideways and up-down (below 0: stretched), and where that wants to go
  var lean = 0, leanV = 0, leanTo = 0, off = [0, 0];           // how far it leans over (degrees), and how far the leaning moves its middle
  var press = null, home = null;                               // while it is pressed against a wall; the way back to the side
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
      { r: poly([[-41, 28], [41, 28], [0, -43]], 14), c: [0, 100, 215], ty: 9 },
      { r: poly([[-32, -32], [32, -32], [32, 32], [-32, 32]], 13), c: [0, 146, 110], ty: 0 }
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
  // How far the shape reaches from its middle, in the direction of a wall: that is the part that touches it
  function reach(ax, dir) {
    var phi = (ax ? (dir > 0 ? 90 : -90) : (dir > 0 ? 0 : 180)) - turn, m = 0, k = clamp(morph, 0, 1);
    if (SHAPES) {
      for (var n = 0; n < N; n++) m = Math.max(m, (SHAPES[from].r[n] + (SHAPES[to].r[n] - SHAPES[from].r[n]) * k) / 60 * Math.cos(n / N * Math.PI * 2 - phi * Math.PI / 180));
      return m * R;
    }
    for (var c = 0; c < 6; c++) m = Math.max(m, Math.cos((c * 60 + 30 - phi) * Math.PI / 180));      // the hexagon: six corners, two of them straight up and down
    return (.4 + .6925 * m) * R;                                 // its corners are rounded
  }
  function place() {
    el.style.transform = 'translate(' + (x + off[0] - R).toFixed(1) + 'px,' + (y + off[1] - R).toFixed(1) + 'px)';
    // What it loses in one direction, it gains in the other
    var a = (1 - sq[0]) * (1 + sq[1] * .6), b = (1 - sq[1]) * (1 + sq[0] * .6);
    body.style.transform = 'skewX(' + lean.toFixed(1) + 'deg) scale(' + a.toFixed(3) + ',' + b.toFixed(3) + ') rotate(' + turn.toFixed(1) + 'deg)';
  }
  // Against a wall: squeezed flat, and straight off again. The harder the hit, the flatter and the quicker
  function hit(ax, dir, speed) {
    var soft = clamp(speed / 3400, .06, .42);
    press = { ax: ax, dir: dir, t: 0, T: .1 - soft * .12, soft: soft };
    pull[ax] = 0; nextShape();
  }
  // The wall has grip, like rubber. What counts is how fast the side that touches it slides along it, from flying and spinning together:
  // the wall holds that back, which changes the direction and the spin at the same time. So a spinning one kicks off sideways, and a slanting hit makes it spin
  var FAST = 1300;                                             // the fastest it may spin, degrees per second
  function grip(ax, dir, speed, h) {
    var s = ax ? -dir : dir, w = clamp(spin, -FAST, FAST) * Math.PI / 180;
    var slide = (ax ? vx : vy) + s * w * h, most = speed * 1.1;  // a harder hit has more grip
    var kick = clamp(-slide * .55, -most, most);
    if (ax) vx += kick; else vy += kick;
    spin = clamp((w + s * kick / (.5 * h)) * 180 / Math.PI, -FAST, FAST);
  }
  function pressed(dt) {
    var p = press, ax = p.ax; p.t += dt;
    var u = Math.min(1, p.t / p.T), q = p.soft * Math.sin(Math.PI * Math.pow(u, .8)), h = reach(ax, p.dir) * (1 - q);
    sq[ax] = q; sqv[ax] = 0;
    if (ax) { y = p.dir > 0 ? H - 2 - h : T + h; x += vx * dt * .5; } else { x = p.dir > 0 ? W - 2 - h : 2 + h; y += vy * dt * .5; }
    if (ax) x = clamp(x, 2 + reach(0, -1), W - 2 - reach(0, 1)); else y = clamp(y, T + reach(1, -1), H - 2 - reach(1, 1));   // also in a corner
    turn += spin * dt * .3;
    if (u === 1) { sqv[ax] = -p.soft * 15; press = null; }                    // it lets go, and wobbles
  }
  function step(now) {
    var dt = Math.min(.032, (now - last) / 1000 || .016); last = now;
    if (press) { pressed(dt); } else if (mode === 'free') {
      x += vx * dt; y += vy * dt;
      // Air: strong at speed, and a little constant drag so it really comes to a stop
      var v = Math.hypot(vx, vy), nv = Math.max(0, v * Math.exp(-.5 * dt) - 22 * dt), f = v ? nv / v : 0; vx *= f; vy *= f;
      for (var ax = 0; ax < 2; ax++) {
        var vel = ax ? vy : vx, dir = vel < 0 ? -1 : 1, far = reach(ax, dir), at = ax ? y : x;
        var end = dir < 0 ? (ax ? T : 2) + far : (ax ? H : W) - 2 - far;
        if (!vel || (dir < 0 ? at >= end : at <= end)) continue;
        if (ax) { y = end; vy = -vy * .86; } else { x = end; vx = -vx * .86; }
        grip(ax, dir, Math.abs(vel), far);
        if (Math.abs(vel) >= 90 && !press) hit(ax, dir, Math.abs(vel));
      }
      var w = Math.abs(clamp(spin, -FAST, FAST)); w = Math.max(0, w * Math.exp(-.5 * dt) - 14 * dt); spin = spin < 0 ? -w : w;
      turn += spin * dt;
      if (nv < 3 && w < 3) { vx = vy = spin = 0; mode = 'rest'; }          // done: it stays right here
    } else if (mode === 'home') {
      var side = home.dir;
      home.t += dt;
      if (home.step === 'lean') {
        // Its bottom is rooted: only the top leans over to the side, further and further, until it comes loose.
        // Meanwhile it turns upright, so the words can be read
        var u = Math.min(1, home.t / .17), e = u * u * home.room, low = reach(1, 1);
        pull[0] = sq[0] = -.16 * e; sqv[0] = 0; lean = leanTo = -side * 28 * e; leanV = 0;
        turn = home.turn + (home.up - home.turn) * (1 - (1 - u) * (1 - u));
        off = [side * (.16 * e * reach(0, -side) + Math.tan(28 * e * Math.PI / 180) * low), .096 * e * low];
        if (u === 1) { x += off[0]; y += off[1]; off = [0, 0]; home.step = 'shoot'; vx = side * 420; vy = 0; }
      } else if (home.step === 'shoot') {
        // And off it goes, faster and faster, all the way into the wall
        vx = side * Math.min(3200, Math.abs(vx) + 13000 * dt); x += vx * dt;
        y += (goal.y - y) * Math.min(1, dt * 9); leanTo = -side * 8; pull[0] = -.22;
        var stop = side < 0 ? 2 + reach(0, -1) : W - 2 - reach(0, 1);
        if (side < 0 ? x <= stop : x >= stop) { x = stop; home.step = 'settle'; leanTo = 0; hit(0, side, Math.abs(vx) * .8); vx = -side * 120; }
      } else {
        // Then it settles a little way from the wall
        leanTo = 0; pull[0] = 0;
        vx += ((goal.x - x) * 190 - vx * 20) * dt; vy += ((goal.y - y) * 190 - vy * 20) * dt; spin += ((home.up - turn) * 190 - spin * 20) * dt;
        x += vx * dt; y += vy * dt; turn += spin * dt;
        if (Math.abs(goal.x - x) + Math.abs(goal.y - y) < .4 && Math.hypot(vx, vy) < 4 && Math.abs(home.up - turn) < .3 && Math.abs(spin) < 3) { x = goal.x; y = goal.y; turn = 0; vx = vy = spin = 0; mode = 'rest'; }
      }
    } else if (mode === 'held') {
      // It leans into the movement while it is carried
      var tilt = clamp(vx * .02, -22, 22); spin = 0; turn += (tilt - turn) * Math.min(1, dt * 12);
      vx *= Math.exp(-9 * dt); vy *= Math.exp(-9 * dt);
    }
    for (var i = 0; i < 2; i++) if (!press || press.ax !== i) { sqv[i] += ((pull[i] - sq[i]) * 520 - sqv[i] * 9.5) * dt; sq[i] = clamp(sq[i] + sqv[i] * dt, -.34, .42); }
    leanV += ((leanTo - lean) * 420 - leanV * 22) * dt; lean += leanV * dt;
    if (morph !== 1 || morphV) { morphV += ((1 - morph) * 260 - morphV * 20) * dt; morph += morphV * dt; if (Math.abs(1 - morph) < .002 && Math.abs(morphV) < .02) { morph = 1; morphV = 0; } drawShape(); }
    place();
    if (mode === 'rest' && !press && Math.abs(sq[0]) + Math.abs(sq[1]) < .003 && Math.abs(sqv[0]) + Math.abs(sqv[1]) < .03 && Math.abs(lean) < .05 && morph === 1) { sq = [0, 0]; sqv = [0, 0]; lean = leanV = 0; place(); raf = 0; return; }
    raf = requestAnimationFrame(step);
  }
  // ---- Scrolling wakes it up ----
  var goal = { x: 0, y: 0 };
  function edge() {
    var l = R + EDGE, r = W - R - EDGE, t = T + R + EDGE, b = H - R - EDGE;
    return { x: x < W / 2 ? l : r, y: clamp(y, t, b) };           // left or right, at the height where it is; never the top or bottom
  }
  window.addEventListener('scroll', function () {
    if (mode !== 'rest') return;
    var g = edge();
    if (Math.abs(g.x - x) + Math.abs(g.y - y) < 1 && Math.abs(turn - Math.round(turn / 360) * 360) < .5) return;
    goal = g; mode = 'home'; vx = vy = spin = 0;
    // Already at the side, only not upright: no need to shoot
    home = { dir: g.x < x ? -1 : 1, t: 0, step: Math.abs(g.x - x) < 24 ? 'settle' : 'lean', turn: turn, up: Math.round(turn / 360) * 360, room: Math.min(1, Math.abs(g.x - x) / 90) };
    if (reduced) { x = g.x; y = g.y; turn = 0; mode = 'rest'; place(); return; }
    run();
  }, { passive: true });

  function run() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } }

  // ---- Hands ----
  var grab = null, trail = [], moved = false, caught = false;
  el.addEventListener('dragstart', function (e) { e.preventDefault(); });
  el.addEventListener('contextmenu', function (e) { if (grab) e.preventDefault(); });
  el.addEventListener('pointerdown', function (e) {
    if (e.button) return;
    measure(); caught = mode === 'free' && Math.hypot(vx, vy) > 60;          // catching it in flight is not a click
    grab = { dx: x - e.clientX, dy: y - e.clientY, x: e.clientX, y: e.clientY, id: e.pointerId }; moved = false;
    trail = [{ x: e.clientX, y: e.clientY, t: e.timeStamp }];
    x += off[0]; y += off[1]; off = [0, 0]; press = null; pull = [0, 0]; leanTo = 0;
    mode = 'held'; vx = vy = 0; el.classList.add('is-held');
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
    var stale = !e || e.timeStamp - trail[trail.length - 1].t > 110;     // held still before letting go: no throw
    grab = null; el.classList.remove('is-held');
    if (!moved || stale) { vx = vy = 0; } else {
      var s = Math.hypot(vx, vy), m = 3400; if (s > m) { vx *= m / s; vy *= m / s; }
      spin = clamp(vx * .35, -700, 700);
    }
    if (reduced) { vx = vy = spin = 0; }
    mode = 'free'; run();
  }
  el.addEventListener('pointerup', letGo);
  el.addEventListener('pointercancel', letGo);
  el.addEventListener('click', function (e) { if (moved || caught) { e.preventDefault(); moved = caught = false; } });   // a throw is not a click

  // The window changes size (also when Safari's bar slides in or out): only make sure it is still inside
  window.addEventListener('resize', function () {
    measure();
    x = clamp(x, R + 2, W - R - 2); y = clamp(y, T + R, H - R - 2);
    if (mode === 'home') goal = edge();
    if (mode === 'rest') place();
  });

  // ---- It is simply there, bottom right. That it can move is for people to find out ----
  measure(); drawShape();
  x = W - R - EDGE; y = H - R - EDGE - 12;
  // On low screens that spot can be on top of the name: then it starts just above it
  var name = document.querySelector('.page-title');
  if (name && window.scrollY < 10) {
    var n = name.getBoundingClientRect();
    if (y + R > n.top && y - R < n.bottom && x + R > n.left && x - R < n.right) y = Math.max(T + R, n.top - R - 12);
  }
  place(); el.classList.add('is-in');
})();
