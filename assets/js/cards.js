// Home page cards: each collage starts as one picture filling the space, and makes room for the next one,
// and the next, until the grid is complete. When it is done, the normal collage picture takes over.
// To go back to the old version: undo commit 1ddee19 (the version before it is 9a3f4ff).
(function () {
  var cards = document.querySelectorAll('.card[data-build]');
  if (!cards.length || !('IntersectionObserver' in window)) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!CanvasRenderingContext2D.prototype.roundRect) return;

  // Sizes from the card in Figma: the card is 510 wide, the pictures sit in a 478 x 361 area with 16 around it
  var W = 510, H = 393, PAD = 16, AW = 478, AH = 361, GAP = 8, R = 8, R_OUT = 16, SCALE = 3;
  var HOLD = 350, STEP = 310, GROW = 500;   // ms: first picture alone, between two pictures, one picture arriving

  // Every collage is a tree of splits: row = side by side, col = on top of each other.
  // A picture is [order, x, y, width, height, focus across, focus down]: where it ends up, and what stays in view while it is cropped.
  function pic(order, x, y, w, h, fx, fy) { return { order: order, x: x, y: y, w: w, h: h, fx: fx === undefined ? .5 : fx, fy: fy === undefined ? .5 : fy, v: 0 }; }
  function row(a, b) { return { dir: 'row', a: a, b: b, w: a.w + GAP + b.w, h: a.h }; }
  function col(a, b) { return { dir: 'col', a: a, b: b, w: a.w, h: a.h + GAP + b.h }; }
  var six = function (p) { // Visual Design and Video share one grid
    return col(
      row(col(row(pic(p[0], 0, 0, 89.2, 65.8), pic(p[1], 97.2, 0, 89.2, 65.8)), pic(p[2], 0, 73.8, 186.4, 139.6)), pic(p[3], 194.4, 0, 283.6, 213.4)),
      row(pic(p[4], 0, 221.4, 186.4, 139.6), row(pic(p[5], 194.4, 221.4, 89.2, 139.6), pic(p[6], 291.6, 221.4, 186.4, 139.6))));
  };
  var layouts = {
    1: function () { return row(
      col(row(pic(2, 0, 0, 154, 115), pic(4, 162, 0, 154, 115)), pic(0, 0, 123, 316, 238)),
      col(pic(1, 324, 0, 154, 115, .8), col(pic(5, 324, 123, 154, 115, .3), pic(3, 324, 246, 154, 115, .6)))); },
    2: function () { return col(
      row(pic(0, 0, 0, 300, 190, 0), row(pic(2, 308, 0, 81, 190, .5, 0), pic(5, 397, 0, 81, 190, .5, 0))),
      row(col(pic(6, 0, 198, 140, 77.5), pic(3, 0, 283.5, 140, 77.5, 0)), row(pic(1, 148, 198, 216, 163, .1), pic(4, 372, 198, 106, 163, .5, 0)))); },
    3: function () { return six([4, 6, 2, 0, 3, 5, 1]); },
    4: function () { return six([4, 6, 2, 0, 3, 5, 1]); }
  };

  function leaves(n, out) { if (n.dir) { leaves(n.a, out); leaves(n.b, out); } else out.push(n); return out; }
  function seen(n) { return n.dir ? Math.max(seen(n.a), seen(n.b)) : n.v; }
  // Share the space between both sides, by their final size and by how far each has arrived
  function place(n, x, y, w, h, put) {
    if (!n.dir) { put(n, x, y, w, h); return; }
    var va = seen(n.a), vb = seen(n.b), g = GAP * Math.min(va, vb, 1), across = n.dir === 'row';
    var sa = (across ? n.a.w : n.a.h) * va, sb = (across ? n.b.w : n.b.h) * vb;
    if (!sa && !sb) return;
    var room = (across ? w : h) - g, size = room * sa / (sa + sb);
    if (va) { if (across) place(n.a, x, y, size, h, put); else place(n.a, x, y, w, size, put); }
    if (vb) { if (across) place(n.b, x + size + g, y, room - size, h, put); else place(n.b, x, y + size + g, w, room - size, put); }
  }
  // Quick start, long soft landing. It never goes past its place (no bounce).
  function settle(t) { return 1 - Math.exp(-9 * t) * (1 + 9 * t); }
  function ease(t) { return t <= 0 ? 0 : t >= 1 ? 1 : settle(t) / settle(1); }

  function setUp(card) {
    var still = card.querySelector('.card__collage'), tree = layouts[card.getAttribute('data-build')]();
    var pics = leaves(tree, []), canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    var sheet = new Image(), k = 1, clock = 0, last = 0, state = 'wait', total = HOLD + STEP * (pics.length - 2) + GROW;
    if (!ctx) return;
    canvas.className = 'card__build';
    canvas.setAttribute('aria-hidden', 'true');
    card.insertBefore(canvas, still);
    card.classList.add('is-building');

    function size() {
      var w = still.clientWidth || card.clientWidth, d = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = Math.round(w * d); canvas.height = Math.round(w * d * H / W); k = canvas.width / W;
    }
    function corner(dx, dy, max) { // the four outer corners are rounder, like the finished grid
      return Math.min(max, R + (R_OUT - R) * Math.max(0, 1 - (dx + dy) / 24));
    }
    function draw() {
      pics.forEach(function (p) { p.v = p.order === 0 ? 1 : ease((clock - HOLD - (p.order - 1) * STEP) / GROW); });
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.imageSmoothingQuality = 'high';
      ctx.translate(PAD, PAD);
      place(tree, 0, 0, AW, AH, function (p, x, y, w, h) {
        if (w < .5 || h < .5) return;
        var m = Math.min(w, h) / 2, r = AW - x - w, b = AH - y - h, radii = [corner(x, y, m), corner(r, y, m), corner(r, b, m), corner(x, b, m)];
        ctx.save();
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, radii);
        ctx.clip();
        // Fill the frame with the picture, without stretching it
        var z = Math.max(w / p.w, h / p.h), sw = w / z, sh = h / z;
        ctx.drawImage(sheet, (p.x + (p.w - sw) * p.fx) * SCALE, (p.y + (p.h - sh) * p.fy) * SCALE, sw * SCALE, sh * SCALE, x, y, w, h);
        // The same inner shadow as the photo grids: a frame around the picture casts its shadow inwards.
        // The frame itself is drawn far outside the canvas, so only its shadow can be seen.
        var far = 2000;
        ctx.beginPath();
        ctx.rect(x - 60 - far, y - 60, w + 120, h + 120);
        ctx.roundRect(x - far, y, w, h, radii);
        ctx.fillStyle = '#000';
        ctx.shadowOffsetX = far * k;
        [[4, .24], [14, .16]].forEach(function (s) { ctx.shadowBlur = s[0] * k; ctx.shadowColor = 'rgba(0,0,0,' + s[1] + ')'; ctx.fill('evenodd'); });
        ctx.restore();
      });
    }
    function finish() {
      state = 'done';
      var swap = function () {
        card.classList.remove('is-building');
        canvas.classList.add('is-gone');
        setTimeout(function () { canvas.remove(); window.removeEventListener('resize', onResize); }, 400);
      };
      if (still.complete && still.naturalWidth) swap(); else still.addEventListener('load', swap, { once: true });
    }
    function tick(now) {
      clock += Math.min(50, now - (last || now)); last = now;
      draw();
      if (clock < total) requestAnimationFrame(tick); else finish();
    }
    function onResize() { size(); if (sheet.complete && sheet.naturalWidth) draw(); }
    window.addEventListener('resize', onResize);

    var visible = false;
    function start() { if (visible && state === 'ready') { state = 'play'; requestAnimationFrame(tick); } }
    sheet.onload = function () { size(); draw(); state = 'ready'; start(); };
    sheet.onerror = function () { card.classList.remove('is-building'); canvas.remove(); };

    // Fetch the pictures a bit before the card is reached, and start once half of the collage can be seen
    var load = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { load.disconnect(); sheet.src = card.getAttribute('data-parts'); } }, { rootMargin: '900px 0px' });
    var play = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { play.disconnect(); visible = true; start(); } }, { threshold: .5 });
    size(); load.observe(canvas); play.observe(canvas);
  }
  cards.forEach(setUp);
})();
