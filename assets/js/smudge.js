// A greasy smudge on the screen, on top of the photo in the lightbox. Phones only: lightbox.js loads this file there and nowhere else.
// A finger pushes the grease along, leaves streaks, piles some up at its sides and takes a little away, until the screen is clean.
// The grease is calculated on a rough grid, and only where the finger is. The photo is blurred once. Nothing runs while nobody touches it.
(function () {
  var CELL = 2;                       // one square of the grid, in pixels on the page
  var DRAGS = 13, DRAG = 270;         // clean after this many drags of about this length (in pixels)
  var FINGER = 21;                    // half the width of a fingertip, in pixels
  var cv = null, gl, prog, U = {}, grease, photo, lost = false;
  var G, px, GW, GH, W, H, D, img, host, raf = 0, dirty = null, used = 0, shown = 0, fade = 0, seed = 0, finger = null, active = false, last = 0;
  var rnd = Math.random, clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  var VERT = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x,-p.y)*.5+.5;gl_Position=vec4(p,0.,1.);}';
  var FRAG = [
    'precision highp float;varying vec2 v;uniform sampler2D g,f;uniform vec2 size;uniform vec4 box;uniform float left,seed,round;',
    'float h(vec2 p){p=fract(p*vec2(.1031,.1030)+seed);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}',
    'float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(h(i),h(i+vec2(1.,0.)),u.x),mix(h(i+vec2(0.,1.)),h(i+1.),u.x),u.y);}',
    'void main(){',
    ' vec4 t=texture2D(g,v);vec2 q=v*size;',
    ' vec2 s=(t.gb-.502)*2.*left;',                                            // which way the surface slopes
    ' float a=t.r*2.4*left;',
    ' a*=.8+.28*n(q*.55)+.22*n(q*1.7);',                                      // tiny drops
    ' float c=1.-exp(-1.9*a);',
    // The photo behind it: soft, and a little displaced by the slopes
    ' vec2 m=(q-box.xy)/box.zw;vec2 e=abs(q-box.xy-box.zw*.5)-box.zw*.5+round;',
    ' float on=1.-smoothstep(-1.,1.,length(max(e,0.))+min(max(e.x,e.y),0.)-round);',
    ' vec3 b=texture2D(f,clamp(m+s*.05,.004,.996)).rgb;',
    ' float ba=on*smoothstep(.04,.85,c)*.93;',
    // Haze: it lights up the dark parts and dulls the bright ones
    ' float lum=dot(b,vec3(.3,.59,.11))*on;',
    ' vec3 hz=mix(vec3(.70,.73,.76),vec3(.80,.80,.79),lum);float ha=c*mix(.36,.4,lum);',
    // Light falling on it from the top left, and a faint rainbow where it is thin
    ' float li=dot(s,vec2(-.62,-.78));float sp=smoothstep(.05,.9,li)*.42*smoothstep(0.,.3,c),sh=smoothstep(.05,.9,-li)*.2*smoothstep(0.,.3,c);',
    ' vec3 rb=.5+.5*cos(6.283*(a*1.5+n(q*.012)*1.6+vec3(0.,.33,.67)));',
    ' hz=mix(hz,rb,.17*c);',
    ' vec4 o=vec4(b*ba,ba);',
    ' o=o*(1.-ha)+vec4(hz*ha,ha);o=o*(1.-sh)+vec4(0.,0.,0.,sh);o=o*(1.-sp)+vec4(vec3(1.)*sp,sp);',
    ' gl_FragColor=o+(h(q*3.1)-.5)/255.*o.a;',
    '}'].join('\n');

  function setup() {
    if (cv) return !lost;
    cv = document.createElement('canvas'); cv.className = 'lb__smudge'; cv.setAttribute('aria-hidden', 'true');
    gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false });
    if (!gl) { lost = true; return false; }
    cv.addEventListener('webglcontextlost', function () { lost = true; stop(); });
    prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (s) { var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o); gl.attachShader(prog, o); });
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { lost = true; return false; }
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'p');
    var at = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    ['g', 'f', 'size', 'box', 'left', 'seed', 'round'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    gl.uniform1i(U.g, 0); gl.uniform1i(U.f, 1);
    grease = texture(0); photo = texture(1);
    hands();
    return true;
  }
  function texture(unit) {
    var t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]); });
    return t;
  }

  // ---- The photo, blurred once and very small ----
  function blurPhoto() {
    var k = 112 / Math.max(img.naturalWidth, img.naturalHeight), w = Math.max(8, Math.round(img.naturalWidth * k)), h = Math.max(8, Math.round(img.naturalHeight * k));
    // In two steps, so the small one is made of all of the photo and not of a few loose pixels
    var c1 = document.createElement('canvas'); c1.width = w * 4; c1.height = h * 4; c1.getContext('2d').drawImage(img, 0, 0, w * 4, h * 4);
    var c2 = document.createElement('canvas'); c2.width = w; c2.height = h; var x = c2.getContext('2d'); x.drawImage(c1, 0, 0, w, h);
    var d = x.getImageData(0, 0, w, h), a = d.data, r = 2, line = new Float32Array(Math.max(w, h));
    var pass = function (len, count, step, jump) {
      for (var j = 0; j < count; j++) for (var ch = 0; ch < 3; ch++) {
        var o = j * jump + ch, i, s = 0;
        for (i = 0; i < len; i++) line[i] = a[o + i * step];
        for (i = -r; i <= r; i++) s += line[clamp(i, 0, len - 1)];
        for (i = 0; i < len; i++) { a[o + i * step] = s / (2 * r + 1); s += line[Math.min(len - 1, i + r + 1)] - line[Math.max(0, i - r)]; }
      }
    };
    for (var n = 0; n < 3; n++) { pass(w, h, 4, w * 4); pass(h, w, w * 4, 4); }
    gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, d);
  }

  // ---- The finger ----
  function newFinger(x, y, r) {
    var m = Math.round(r * 4) + 1, f = { x: x, y: y, dx: 0, dy: 0, r: r, m: m, load: new Float32Array(m), ridge: new Float32Array(m), t: 0, end: 0, wave: rnd() * 9 };
    // The skin is not even: some lines leave more behind, others less. Those become the streaks
    var a = rnd() * 9, b = rnd() * 9, c = rnd() * 9;
    for (var i = 0; i < m; i++) f.ridge[i] = clamp(1 + .3 * Math.sin(i * .42 + a) + .32 * Math.sin(i * 1.13 + b) + .22 * Math.sin(i * .19 + c) + (rnd() - .5) * .9, .15, 2.2);
    return f;
  }
  function spot(x, y, r) {
    var a = Math.max(0, Math.floor(x - r)), b = Math.max(0, Math.floor(y - r)), c = Math.min(GW - 1, Math.ceil(x + r)), d = Math.min(GH - 1, Math.ceil(y + r));
    if (c < a || d < b) return;
    if (!dirty) dirty = [a, b, c, d]; else { dirty[0] = Math.min(dirty[0], a); dirty[1] = Math.min(dirty[1], b); dirty[2] = Math.max(dirty[2], c); dirty[3] = Math.max(dirty[3], d); }
  }
  function add(x, y, v) {
    var i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i > GW - 2 || j > GH - 2) return;
    var u = x - i, w = y - j, o = j * GW + i;
    G[o] = clamp(G[o] + v * (1 - u) * (1 - w), 0, 2.4); G[o + 1] = clamp(G[o + 1] + v * u * (1 - w), 0, 2.4);
    G[o + GW] = clamp(G[o + GW] + v * (1 - u) * w, 0, 2.4); G[o + GW + 1] = clamp(G[o + GW + 1] + v * u * w, 0, 2.4);
  }
  function read(x, y) {
    var i = Math.floor(x), j = Math.floor(y); if (i < 0 || j < 0 || i > GW - 2 || j > GH - 2) return 0;
    var u = x - i, w = y - j, o = j * GW + i;
    return (G[o] * (1 - u) + G[o + 1] * u) * (1 - w) + (G[o + GW] * (1 - u) + G[o + GW + 1] * u) * w;
  }
  function drag(f, x, y) {
    var ex = x - f.x, ey = y - f.y, len = Math.hypot(ex, ey); if (len < .5) return;
    ex /= len; ey /= len; if (!f.dx && !f.dy) { f.dx = ex; f.dy = ey; }
    spot(f.x, f.y, f.r + 4); spot(x, y, f.r + 4);
    var steps = Math.max(1, Math.round(len)), st = len / steps, m = f.m, L = f.load;
    for (var n = 0; n < steps; n++) {
      f.x += ex * st; f.y += ey * st; f.t += st;
      f.dx += (ex - f.dx) * .18; f.dy += (ey - f.dy) * .18; var dl = Math.hypot(f.dx, f.dy) || 1, dx = f.dx / dl, dy = f.dy / dl;
      var grip = 1 + .25 * Math.sin(f.t * .11 + f.wave) + .15 * Math.sin(f.t * .37 + f.wave * 2);        // it slips and sticks a little
      var on = Math.min(1, f.t / 14) * (f.end ? clamp((f.end - f.t) / 22, 0, 1) : 1);      // it lands softly
      for (var k = 0; k < m; k++) {
        var s = k / (m - 1) * 2 - 1, up = Math.sqrt(Math.max(0, 1 - s * s)), a = s * f.r, b = up * f.r * .7;
        var qx = f.x - dy * a + dx * b, qy = f.y + dx * a + dy * b;
        var take = read(qx, qy) * .24 * on * Math.min(1, up * 1.6) * (1.25 - .35 * f.ridge[k]), give = L[k] * .024 * f.ridge[k] * grip;
        add(qx, qy, give - take);
        L[k] = (L[k] + take - give) * .995;                                       // a little stays on the finger for good
      }
      // What it carries is pushed to the sides, and piles up there
      var mid = (m - 1) / 2;
      for (var i = 0; i < mid; i++) { var o1 = L[i + 1] * .035, o2 = L[m - 2 - i] * .035; L[i] += o1; L[i + 1] -= o1; L[m - 1 - i] += o2; L[m - 2 - i] -= o2; }
      var e1 = L[0] * .22, e2 = L[m - 1] * .22, w = f.r + .5 + rnd() * 1.4; L[0] -= e1; L[m - 1] -= e2;
      add(f.x + dy * w, f.y - dx * w, e1); add(f.x - dy * w, f.y + dx * w, e2);
    }
  }

  // ---- A new smudge: a few greasy spots, already smeared around a bit. Different every time ----
  function fresh() {
    G = new Float32Array(GW * GH); px = new Uint8Array(GW * GH * 4); dirty = null; finger = null;
    var b = box(), cx = (b.x + b.w / 2) / CELL, cy = (b.y + b.h / 2) / CELL, sx = Math.min(b.w, W) / CELL, sy = Math.min(Math.max(b.h, W * .8), H * .75) / CELL;
    var spots = [], i, j, k, q = [rnd() * 99, rnd() * 99, rnd() * 99, rnd() * 99];
    for (i = 0; i < 7; i++) spots.push([cx + (rnd() - .5) * sx * .72, cy + (rnd() - .5) * sy * .7, sx * (.13 + rnd() * .13), rnd() * 3.14, .45 + rnd() * .5]);
    spots.push([cx, cy, sx * .34, rnd() * 3.14, .8]);
    for (j = 0; j < GH; j++) for (i = 0; i < GW; i++) {
      var v = 0;
      for (k = 0; k < spots.length; k++) {
        var s = spots[k], ux = i - s[0], uy = j - s[1], co = Math.cos(s[3]), si = Math.sin(s[3]), A = (ux * co + uy * si) / s[2], B = (uy * co - ux * si) / (s[2] * .68);
        var d = A * A + B * B; if (d < 5) v += s[4] * Math.exp(-d * 1.1);
      }
      if (v < .02) continue;
      var no = .5 + .22 * Math.sin(i * .061 + q[0] + 2 * Math.sin(j * .043 + q[1])) + .2 * Math.sin(j * .083 + q[2] + 1.7 * Math.sin(i * .071 + q[3])) + .1 * Math.sin((i + j) * .21 + q[1]);
      G[j * GW + i] = clamp((v - .16) * (.6 + no) * 1.35, 0, 2);
    }
    for (i = 0; i < 9; i++) {
      var an = rnd() * 6.28, ln = sx * (.3 + rnd() * .4), x0 = cx + (rnd() - .5) * sx * .6, y0 = cy + (rnd() - .5) * sy * .6, bend = (rnd() - .5) * 1.6, f = newFinger(x0, y0, FINGER / CELL * (.75 + rnd() * .5));
      f.end = ln;
      for (k = 1; k <= 14; k++) { an += bend / 14; drag(f, f.x + Math.cos(an) * ln / 14, f.y + Math.sin(an) * ln / 14); }
    }
    dirty = [0, 0, GW - 1, GH - 1];
  }

  // ---- Drawing ----
  function box() { var r = img.getBoundingClientRect(), c = host.getBoundingClientRect(); return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }; }
  function size() {
    W = host.clientWidth; H = host.clientHeight; D = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * D); cv.height = Math.round(H * D); gl.viewport(0, 0, cv.width, cv.height);
    var b = box(); gl.uniform2f(U.size, W, H); gl.uniform4f(U.box, b.x, b.y, b.w, b.h); gl.uniform1f(U.round, parseFloat(getComputedStyle(img).borderTopLeftRadius) || 0);
  }
  function upload() {
    if (!dirty) return;
    var y0 = Math.max(0, dirty[1] - 1), y1 = Math.min(GH - 1, dirty[3] + 1), x0 = Math.max(0, dirty[0] - 1), x1 = Math.min(GW - 1, dirty[2] + 1); dirty = null;
    for (var j = y0; j <= y1; j++) for (var i = x0; i <= x1; i++) {
      var o = j * GW + i, q = o * 4, gx = G[i < GW - 1 ? o + 1 : o] - G[i ? o - 1 : o], gy = G[j < GH - 1 ? o + GW : o] - G[j ? o - GW : o];
      px[q] = Math.min(255, G[o] * 106.25); px[q + 1] = clamp(128 + gx * 190, 0, 255); px[q + 2] = clamp(128 + gy * 190, 0, 255); px[q + 3] = 255;
    }
    gl.activeTexture(gl.TEXTURE0); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y0, GW, y1 - y0 + 1, gl.RGBA, gl.UNSIGNED_BYTE, px.subarray(y0 * GW * 4, (y1 + 1) * GW * 4));
  }
  // The first drags clear up the most; the last traces take the longest
  function left() { return Math.pow(Math.max(0, 1 - used / DRAGS), 1.25); }
  function frame(now) {
    raf = 0; if (!active) return;
    var dt = Math.min(.05, (now - last) / 1000 || .016), to = left(); last = now;
    shown += (to - shown) * Math.min(1, dt * 14); if (Math.abs(to - shown) < .002) shown = to;
    upload();
    gl.uniform1f(U.left, shown); gl.uniform1f(U.seed, seed); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (used >= DRAGS && shown < .004) { stop(); return; }
    if (shown !== to) draw();
  }
  function draw() { if (!raf && active) { raf = requestAnimationFrame(frame); } }

  // ---- Hands: while there is grease, every touch in the lightbox is for the grease ----
  function hands() {
    cv.addEventListener('pointerdown', function (e) {
      e.stopPropagation(); if (finger) return;
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      finger = newFinger(e.clientX / CELL, e.clientY / CELL, FINGER / CELL); finger.id = e.pointerId;
    });
    cv.addEventListener('pointermove', function (e) {
      e.stopPropagation(); if (!finger || e.pointerId !== finger.id || !active) return;
      var all = e.getCoalescedEvents ? e.getCoalescedEvents() : []; if (!all.length) all = [e];
      all.forEach(function (p) {
        var x = p.clientX / CELL, y = p.clientY / CELL, d = Math.hypot(x - finger.x, y - finger.y); if (d < .5) return;
        drag(finger, x, y); used += d * CELL / DRAG;
      });
      draw();
    });
    ['pointerup', 'pointercancel'].forEach(function (t) { cv.addEventListener(t, function (e) { e.stopPropagation(); if (finger && e.pointerId === finger.id) finger = null; }); });
    ['click', 'dblclick'].forEach(function (t) { cv.addEventListener(t, function (e) { e.stopPropagation(); }); });
    window.addEventListener('resize', function () { if (active) { size(); draw(); } });
  }

  function start(lightbox, picture) {
    host = lightbox; img = picture; stop();
    if (!setup()) return;
    host.appendChild(cv); cv.style.display = 'block';
    active = true; used = 0; shown = 1; seed = rnd(); size();
    GW = Math.ceil(W / CELL) + 1; GH = Math.ceil(H / CELL) + 1;
    fresh(); blurPhoto();
    gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GW, GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    if (raf) cancelAnimationFrame(raf); raf = 0; draw();
  }
  function stop() { active = false; finger = null; if (cv) cv.style.display = 'none'; }
  window.Smudge = { start: start, stop: stop };
})();
