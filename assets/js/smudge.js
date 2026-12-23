// A tiny greasy crumb on the screen, on top of the photo in the lightbox. Phones only: lightbox.js loads this file there and nowhere else.
// A finger rubs it out: it melts, goes along with the finger, leaves streaks and piles up a little at the sides. First it spreads, then it slowly comes off.
// The grease is calculated on a rough grid, and only where the finger is. The photo is blurred once. Nothing runs while nobody touches it.
(function () {
  var CELL = .75;                       // one square of the grid, in pixels on the page
  var DRAGS = 13;                     // clean after about this many drags, short or long: the first bit of every drag counts the most
  var SPREAD = .45;                   // the first part of those drags only makes it worse
  var CRUMB = 8;                      // the size of the crumb, in pixels
  var GREASE = 4200;                  // how much grease is in it
  var LASTS = 115;                    // it has fallen apart after being dragged this far, in pixels
  var SLOPE = 120;                    // how strongly light falls on it
  var SMEAR = 6.5;                    // half the width of the smear: about as wide as the crumb, not as the finger
  var FINGER = 21;                    // half the width of a fingertip, in pixels: this is what can touch the crumb, and what wipes
  var cv = null, gl, prog, U = {}, grease, photo, lost = false;
  var S, bits = [], drawn = [], moved = false, dirt = null, calm = [.5, .5];      // the solid bits (the crumb first), and where they were drawn last
  var G, px, GW, GH, W, H, D, img, host, raf = 0, dirty = null, all = null, used = 0, shown = 0, fade = 0, seed = 0, finger = null, active = false, last = 0;
  var rnd = Math.random, clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  var VERT = 'attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x,-p.y)*.5+.5;gl_Position=vec4(p,0.,1.);}';
  var FRAG = [
    'precision highp float;varying vec2 v;uniform sampler2D g,f;uniform vec2 size,at;uniform vec4 box;uniform float left,seed,round;',
    'float h(vec2 p){p=fract(p*vec2(.1031,.1030)+seed);p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}',
    'float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(h(i),h(i+vec2(1.,0.)),u.x),mix(h(i+vec2(0.,1.)),h(i+1.),u.x),u.y);}',
    'void main(){',
    ' vec4 t=texture2D(g,v);vec2 q=v*size;float rest=1.-left;if(t.r+t.a+texture2D(g,v-vec2(2.,3.)/size).a<.004){gl_FragColor=vec4(0.);return;}',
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
    // The crumb: uneven edges, a bit of light from the top left, and a small shadow
    ' vec2 px=1./size,w=(vec2(n((q-at)*.9+60.),n((q-at)*.9+99.))-.5)*2.2;float so=max(0.,texture2D(g,v+w*px).a-rest),sd=max(0.,texture2D(g,v+(w-vec2(1.,1.6))*px).a-rest);',
    ' float k=smoothstep(.22,.42,so);sd=smoothstep(.05,.6,sd)*.45;o=o*(1.-sd)+vec4(0.,0.,0.,sd);',
    ' vec3 pc=vec3(.74,.725,.69)*(.86+li*.35+.3*(n((q-at)*1.5+60.)-.5));',
    ' o=o*(1.-k)+vec4(max(pc,0.)*k,k);',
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
    ['g', 'f', 'size', 'box', 'left', 'seed', 'round', 'at'].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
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

  // ---- A place where such a small thing can be seen: a calm part of the photo, not as light as the crumb itself ----
  function calmSpot(c, w, h) {
    var best = [.5, .5], top = -1e9, r = Math.max(4, Math.round(Math.min(w, h) * .05));
    for (var n = 0; n < 26; n++) {
      var u = .2 + rnd() * .6, t = .2 + rnd() * .6, d = c.getImageData(Math.round(u * w) - r, Math.round(t * h) - r, r * 2, r * 2).data, s = 0, q = 0, k = d.length / 4;
      for (var i = 0; i < d.length; i += 4) { var l = d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; s += l; q += l * l; }
      var mean = s / k, score = Math.min(90, Math.abs(mean - 185)) * .5 - Math.sqrt(Math.max(0, q / k - mean * mean)) + rnd() * 8;
      if (score > top) { top = score; best = [u, t]; }
    }
    return best;
  }

  // ---- The photo, blurred once and very small ----
  function blurPhoto() {
    var k = 112 / Math.max(img.naturalWidth, img.naturalHeight), w = Math.max(8, Math.round(img.naturalWidth * k)), h = Math.max(8, Math.round(img.naturalHeight * k));
    // In two steps, so the small one is made of all of the photo and not of a few loose pixels
    var c1 = document.createElement('canvas'); c1.width = w * 4; c1.height = h * 4; var x1 = c1.getContext('2d', { willReadFrequently: true }); x1.drawImage(img, 0, 0, w * 4, h * 4);
    calm = calmSpot(x1, w * 4, h * 4);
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
    var m = Math.round(r * 4) + 1, f = { x: x, y: y, dx: 0, dy: 0, r: r, m: m, load: new Float32Array(m), ridge: new Float32Array(m), t: 0, ox: 0, oy: 0, tx: 0, ty: 0, has: false, any: false, wet: 0, far: 0, wave: rnd() * 9 };
    // The skin is not even: some lines leave more behind, others less. Those become the streaks
    var a = rnd() * 9, b = rnd() * 9, c = rnd() * 9;
    for (var i = 0; i < m; i++) f.ridge[i] = clamp(1 + .22 * Math.sin(i * .42 + a) + .3 * Math.sin(i * 1.13 + b) + .3 * Math.sin(i * .19 + c) + (rnd() - .5) * 1.1, .15, 2.2);
    return f;
  }
  function spot(x, y, r) {
    var a = Math.max(0, Math.floor(x - r)), b = Math.max(0, Math.floor(y - r)), c = Math.min(GW - 1, Math.ceil(x + r)), d = Math.min(GH - 1, Math.ceil(y + r));
    if (c < a || d < b) return;
    if (!dirty) dirty = [a, b, c, d]; else { dirty[0] = Math.min(dirty[0], a); dirty[1] = Math.min(dirty[1], b); dirty[2] = Math.max(dirty[2], c); dirty[3] = Math.max(dirty[3], d); }
  }
  function grow(b) { if (!all) all = b.slice(); else { all[0] = Math.min(all[0], b[0]); all[1] = Math.min(all[1], b[1]); all[2] = Math.max(all[2], b[2]); all[3] = Math.max(all[3], b[3]); } }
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
  // The rest of the fingertip wipes a little away wherever it goes
  function wipe(f, wide, st) {
    var a = Math.max(0, Math.ceil(f.x - wide)), b = Math.min(GW - 1, f.x + wide), c = Math.max(0, Math.ceil(f.y - wide)), d = Math.min(GH - 1, f.y + wide), some = 0;
    for (var j = c; j <= d; j++) for (var i = a; i <= b; i++) {
      var o = j * GW + i; if (G[o] < .003) continue;
      var k = 1 - ((i - f.x) * (i - f.x) + (j - f.y) * (j - f.y)) / (wide * wide); if (k <= 0) continue;
      G[o] *= 1 - .009 * st * Math.min(1, k * 2); some++;
    }
    bits.forEach(function (b) {                                  // and the specks
      if (b.crumb || b.v <= 0 || Math.hypot(b.x - f.x, b.y - f.y) > wide) return;
      b.v -= .014 * st; moved = true; some += 40; for (var k = 0; k < f.m; k++) f.load[k] += .014 * st * 30 / f.m;
    });
    if (some > 30) f.wet += st;
  }
  // The crumb goes along with the finger, gets smaller and smaller, and leaves its grease and a few tiny specks behind
  function crumble(f, c, X, Y, dx, dy, st) {
    var less = Math.min(c.v, st * CELL / LASTS), m = f.m, sum = 0, k;
    c.v -= less; c.x = X; c.y = Y; c.a += st * .035; moved = true; f.wet += st;
    for (k = 0; k < m; k++) sum += f.ridge[k];
    for (k = 0; k < m; k++) f.load[k] += less * GREASE * f.ridge[k] / sum;
    c.next -= st;
    if (c.next < 0 && c.v > .08) {
      c.next = 12 + rnd() * 20; var side = (rnd() - .5) * f.r * 1.5, back = c.r * c.v + 2;
      bits.push({ x: X - dx * back - dy * side, y: Y - dy * back + dx * side, r: 1.1 + rnd() * 1.3, q: .6 + rnd() * .4, a: rnd() * 3, v: 1 });
    }
  }
  // The solid bits, drawn onto the grid again when something changed
  function solid() {
    if (!moved) return; moved = false;
    drawn.forEach(function (b) { spot(b[0], b[1], b[2]); for (var j = Math.max(0, Math.floor(b[1] - b[2])); j <= Math.min(GH - 1, b[1] + b[2]); j++) for (var i = Math.max(0, Math.floor(b[0] - b[2])); i <= Math.min(GW - 1, b[0] + b[2]); i++) S[j * GW + i] = 0; });
    drawn = [];
    bits.forEach(function (b) {
      if (b.v <= 0) return;
      var h = b.r * (.3 + .7 * Math.sqrt(b.v)), R = Math.ceil(h * 1.5) + 2, co = Math.cos(b.a), si = Math.sin(b.a), hi = Math.min(1, b.v * 4);
      spot(b.x, b.y, R); drawn.push([b.x, b.y, R]);
      for (var j = Math.max(0, Math.floor(b.y - R)); j <= Math.min(GH - 1, b.y + R); j++) for (var i = Math.max(0, Math.floor(b.x - R)); i <= Math.min(GW - 1, b.x + R); i++) {
        var u = ((i - b.x) * co + (j - b.y) * si) / h, w = ((j - b.y) * co - (i - b.x) * si) / (h * b.q), o = j * GW + i;
        S[o] = Math.max(S[o], clamp(1.32 - Math.hypot(u, w) * .95, 0, 1) * hi);
      }
    });
  }
  function drag(f, x, y) {
    var ex = x - f.x, ey = y - f.y, len = Math.hypot(ex, ey); if (len < .5) return;
    ex /= len; ey /= len; if (!f.dx && !f.dy) { f.dx = ex; f.dy = ey; }
    var wide = FINGER / CELL; spot(f.x, f.y, wide + 3); spot(x, y, wide + 3);
    var steps = Math.max(1, Math.round(len)), st = len / steps, m = f.m, L = f.load;
    for (var n = 0; n < steps; n++) {
      f.x += ex * st; f.y += ey * st; f.t += st;
      f.dx += (ex - f.dx) * .18; f.dy += (ey - f.dy) * .18; var dl = Math.hypot(f.dx, f.dy) || 1, dx = f.dx / dl, dy = f.dy / dl;
      var grip = 1 + .25 * Math.sin(f.t * .045 + f.wave) + .12 * Math.sin(f.t * .16 + f.wave * 2);        // it slips and sticks a little
      var on = Math.min(1, f.t / 14);      // it lands softly
      // The crumb sticks to the bit of skin that touched it, wherever that is on the fingertip, and only that bit is greasy
      var c = bits[0], held = c && c.crumb && c.v > 0;
      if (held && !f.has && Math.hypot(c.x - f.x, c.y - f.y) < wide) { f.has = true; f.tx = c.x - f.x; f.ty = c.y - f.y; if (!f.any) { f.ox = f.tx; f.oy = f.ty; } }
      f.ox += (f.tx - f.ox) * .14; f.oy += (f.ty - f.oy) * .14;
      if (n % 4 === 0) wipe(f, wide, Math.min(4, steps - n) * st);
      var X = f.x + f.ox, Y = f.y + f.oy;
      if (held && f.has) crumble(f, c, X, Y, dx, dy, st);
      for (var k = 0; k < m; k++) {
        var s = k / (m - 1) * 2 - 1, up = Math.sqrt(Math.max(0, 1 - s * s)), a = s * f.r, b = up * f.r * .7;
        var qx = X - dy * a + dx * b, qy = Y + dx * a + dy * b;
        var take = read(qx, qy) * .2 * on * Math.min(1, up * 1.6) * (1.25 - .35 * f.ridge[k]), give = L[k] * .0085 * f.ridge[k] * grip * up * up * 1.5;
        add(qx, qy, give - take);
        if (L[k] > .02) f.wet += 1 / m;
        L[k] = (L[k] + take - give) * .9995;                                       // a little stays on the finger for good
      }
      // What it carries is pushed to the sides, and piles up there
      for (var z = 1; z < m; z++) { var fl = (L[z] - L[z - 1]) * .3; L[z] -= fl; L[z - 1] += fl; }      // and evens out over the fingertip
      var mid = (m - 1) / 2;
      for (var i = 0; i < mid; i++) { var o1 = L[i + 1] * .002, o2 = L[m - 2 - i] * .002; L[i] += o1; L[i + 1] -= o1; L[m - 1 - i] += o2; L[m - 2 - i] -= o2; }
      var e1 = L[0] * .22, e2 = L[m - 1] * .22, w = f.r - .4 + .7 * Math.sin(f.t * .13 + f.wave) + .4 * Math.sin(f.t * .31 + f.wave * 3); L[0] -= e1; L[m - 1] -= e2;
      for (var z = 0; z < 7; z++) { var wz = w + (z - 3) * .5, sh = [.06, .13, .2, .22, .2, .13, .06][z]; add(X + dy * wz, Y - dx * wz, e1 * sh); add(X - dy * wz, Y + dx * wz, e2 * sh); }
    }
  }

  // ---- A new crumb, on a calm part of the photo. Never quite the same shape ----
  function fresh() {
    G = new Float32Array(GW * GH); S = new Float32Array(GW * GH); px = new Uint8Array(GW * GH * 4); finger = null; dirt = null;
    var b = box(), x = (b.x + b.w * calm[0]) / CELL, y = (b.y + b.h * calm[1]) / CELL;
    bits = [{ x: x, y: y, r: CRUMB / CELL / 2, q: .7 + rnd() * .3, a: rnd() * 3.14, v: 1, next: 14, crumb: true }];
    drawn = []; all = null; dirty = null; moved = true;
  }

  // ---- Drawing ----
  function box() { var r = img.getBoundingClientRect(), c = host.getBoundingClientRect(); return { x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height }; }
  function size() {
    W = host.clientWidth; H = host.clientHeight; D = Math.min(3, window.devicePixelRatio || 1);
    cv.width = Math.round(W * D); cv.height = Math.round(H * D); gl.viewport(0, 0, cv.width, cv.height);
    var b = box(); gl.uniform2f(U.size, W, H); gl.uniform4f(U.box, b.x, b.y, b.w, b.h); gl.uniform1f(U.round, parseFloat(getComputedStyle(img).borderTopLeftRadius) || 0);
  }
  function upload() {
    solid(); if (!dirty) return;
    grow(dirty);
    var y0 = Math.max(0, dirty[1] - 1), y1 = Math.min(GH - 1, dirty[3] + 1), x0 = Math.max(0, dirty[0] - 1), x1 = Math.min(GW - 1, dirty[2] + 1), q = 0; dirty = null;
    for (var j = y0; j <= y1; j++) for (var i = x0; i <= x1; i++, q += 4) {
      var o = j * GW + i, r = i < GW - 1 ? o + 1 : o, l = i ? o - 1 : o, d = j < GH - 1 ? o + GW : o, u = j ? o - GW : o, gx = G[r] - G[l] + (S[r] - S[l]) * 1.1, gy = G[d] - G[u] + (S[d] - S[u]) * 1.1;
      px[q] = Math.min(255, G[o] * 106.25); px[q + 1] = clamp(128 + gx * SLOPE, 0, 255); px[q + 2] = clamp(128 + gy * SLOPE, 0, 255); px[q + 3] = S[o] * 255;
    }
    gl.activeTexture(gl.TEXTURE0); gl.texSubImage2D(gl.TEXTURE_2D, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1, gl.RGBA, gl.UNSIGNED_BYTE, px.subarray(0, q));
  }
  // The first drags only spread it; from then on every drag takes some away
  function left() { return Math.pow(clamp((1 - used / DRAGS) / (1 - SPREAD), 0, 1), 1.15); }
  function frame(now) {
    raf = 0; if (!active) return;
    var dt = Math.min(.05, (now - last) / 1000 || .016), to = left(); last = now;
    shown += (to - shown) * Math.min(1, dt * 14); if (Math.abs(to - shown) < .002) shown = to;
    upload();
    gl.uniform1f(U.left, shown); gl.uniform1f(U.seed, seed); gl.uniform2f(U.at, bits[0].x * CELL, bits[0].y * CELL); 
    // Only the part of the screen that has grease on it is drawn
    var k = CELL * D, m = 5 * D; gl.disable(gl.SCISSOR_TEST); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.SCISSOR_TEST);
    gl.scissor(Math.floor(all[0] * k - m), Math.floor(cv.height - all[3] * k - m), Math.ceil((all[2] - all[0]) * k + 2 * m), Math.ceil((all[3] - all[1]) * k + 2 * m));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (used >= DRAGS && shown < .004) { stop(); return; }
    if (shown !== to) draw();
  }
  function draw() { if (!raf && active) { raf = requestAnimationFrame(frame); } }

  // ---- Hands: while there is grease, every touch in the lightbox is for the grease ----
  function hands() {
    cv.addEventListener('pointerdown', function (e) {
      e.stopPropagation(); if (finger) return;
      try { cv.setPointerCapture(e.pointerId); } catch (err) {}
      finger = newFinger(e.clientX / CELL, e.clientY / CELL, SMEAR / CELL); finger.id = e.pointerId;
      if (dirt) { finger.load.set(dirt); finger.any = true; }                             // still dirty from the last time
    });
    cv.addEventListener('pointermove', function (e) {
      e.stopPropagation(); if (!finger || e.pointerId !== finger.id || !active) return;
      var all = e.getCoalescedEvents ? e.getCoalescedEvents() : []; if (!all.length) all = [e];
      all.forEach(function (p) {
        var x = p.clientX / CELL, y = p.clientY / CELL, d = Math.hypot(x - finger.x, y - finger.y); if (d < .5) return;
        var w = finger.wet; drag(finger, x, y); if (finger.wet - w > d * .15) { used += d * CELL / (finger.far < 120 ? 145 : 330); finger.far += d * CELL; }      // only rubbing grease counts
      });
      draw();
    });
    ['pointerup', 'pointercancel'].forEach(function (t) { cv.addEventListener(t, function (e) { e.stopPropagation(); if (finger && e.pointerId === finger.id) { dirt = finger.load.map(function (v) { return v * .75; }); finger = null; } }); });
    ['click', 'dblclick'].forEach(function (t) { cv.addEventListener(t, function (e) { e.stopPropagation(); }); });
    window.addEventListener('resize', function () { if (active) { size(); draw(); } });
  }

  function start(lightbox, picture) {
    host = lightbox; img = picture; stop();
    if (!setup()) return;
    host.appendChild(cv); cv.style.display = 'block';
    active = true; used = 0; shown = 1; seed = rnd(); size();
    GW = Math.ceil(W / CELL) + 1; GH = Math.ceil(H / CELL) + 1;
    blurPhoto(); fresh();
    gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, GW, GH, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(GW * GH * 4).fill(0).map(function (v, i) { return i % 4 === 1 || i % 4 === 2 ? 128 : 0; }));
    if (raf) cancelAnimationFrame(raf); raf = 0; draw();
  }
  function stop() { active = false; finger = null; if (cv) cv.style.display = 'none'; }
  window.Smudge = { start: start, stop: stop };
})();
