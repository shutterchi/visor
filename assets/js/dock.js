// Shutterchi — the avatar docking into the header
// As the page title (avatar + name) rises towards the header, the header stretches to the right and reaches down.
// The moment they kiss, the photo melts into the header on its own clock: the colours of the photo spill into the
// header, the avatar flies in along a ◜ path, lands with a small bounce and stays there as the page's label.
// Scrolling back up past the kiss pulls it cleanly back out onto the page.
(function () {
  var nav = document.querySelector('.nav');
  var title = document.querySelector('.page-title');
  if (!nav || !title || !window.requestAnimationFrame) return;
  var avatar = title.querySelector('.page-title__avatar');
  var text = title.querySelector('.page-title__text');
  if (!avatar || !text) return;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  var NAV_BP = 780;                       // below this the header is the hamburger version (matches site.css)
  var BLUE = [90, 118, 182];              // the blue-purple at the top of the avatar
  var clamp = function (v, a, b) { a = a === undefined ? 0 : a; b = b === undefined ? 1 : b; return Math.min(b, Math.max(a, v)); };
  var lerp = function (a, b, k) { return a + (b - a) * k; };
  var easeInOut = function (k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };

  // ---- Layers: frosted glass and the melting shapes behind the header, a copy of the photo for the melt ----
  var svgNS = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true');
  svg.style.position = 'absolute';
  // Blur, then sharpen the edges: shapes that touch melt into one. White stays see-through like the header (50%),
  // the photo's colours stay solid.
  svg.innerHTML = '<filter id="dock-goo" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="9" result="b"/>' +
    '<feColorMatrix in="b" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" result="g"/>' +
    '<feColorMatrix in="g" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 -2 2 1 -.5"/></filter>';
  document.body.appendChild(svg);

  var mk = function (cls, parent) { var d = document.createElement('div'); d.className = cls; (parent || document.body).appendChild(d); return d; };
  var frost = mk('dock-frost');
  var goo = mk('dock-goo');
  var pill = mk('dock-pill', goo), cloud = mk('dock-cloud', goo), cloudRed = mk('dock-cloud dock-cloud--red', goo);
  var bulge = mk('dock-bulge', goo), bulge2 = mk('dock-bulge', goo), blob = mk('dock-blob', goo);
  var drops = [mk('dock-drop', goo), mk('dock-drop', goo), mk('dock-drop', goo)];
  var ghostLayer = mk('dock-ghost-layer');
  var ghost = document.createElement('img');
  ghost.className = 'dock-ghost'; ghost.alt = ''; ghost.src = avatar.currentSrc || avatar.src;
  ghostLayer.appendChild(ghost);
  document.documentElement.classList.add('has-dock');

  // ---- The melt is drawn on the graphics chip (WebGL): the same blur-and-sharpen as the SVG filter, worked out per
  // pixel, so Safari doesn't have to redraw a blurred filter in software on every frame. Falls back to the filter. ----
  var GL = null, canvas = null, N = 9;
  var SA = new Float32Array(N * 4), SB = new Float32Array(N * 4), SC = new Float32Array(N * 3);
  (function () {
    if (reduced) return;
    canvas = document.createElement('canvas');
    canvas.className = 'dock-canvas';
    var g;
    try { g = canvas.getContext('webgl', { premultipliedAlpha: true, antialias: false, alpha: true }); } catch (e) {}
    if (!g) { canvas = null; return; }
    var vs = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
    var fs = [
      'precision highp float;',
      'uniform float uH,uDpr,uClip;uniform vec4 uA[9];uniform vec4 uB[9];uniform vec3 uC[9];',
      'float phi(float x){return 1./(1.+exp(-1.702*x));}',
      'float shapeA(vec4 A,vec4 B,vec2 p){',
      '  if(B.z<=0.)return 0.;',
      '  vec2 q=abs(p-A.xy),h=max(A.zw,vec2(.5));float s=B.y,d;',
      '  if(B.w<.5){float r=min(B.x,min(h.x,h.y));vec2 k=q-h+r;d=length(max(k,0.))+min(max(k.x,k.y),0.)-r;}',
      '  else{vec2 u=q/h;float k=length(u);d=(k-1.)*k/max(length(u/h),1e-4);}',
      '  vec2 e=B.w<.5?h:h*.886;',
      '  float pk=(2.*phi(e.x/s)-1.)*(2.*phi(e.y/s)-1.);',
      '  return B.z*pk*phi(-d/s);}',
      'vec4 field(vec2 p){vec3 c=vec3(0.);float a=0.;',
      '  for(int i=0;i<9;i++){float ai=shapeA(uA[i],uB[i],p);c=c*(1.-ai)+uC[i]*ai;a=a*(1.-ai)+ai;}',
      '  return vec4(c,a);}',
      'float lay(vec2 p,float y,float s){float a=clamp(field(p-vec2(0.,y)).a,1e-6,1.-1e-6);return phi((9.*log(a/(1.-a))/1.702+.5)/s);}',
      'float goo(vec4 f,float lo,float k){vec3 c=f.rgb/max(f.a,1e-4);return clamp(clamp(k*f.a-lo,0.,1.)-2.*c.g+2.*c.b-.5,0.,1.);}',
      'void main(){',
      '  vec2 p=vec2(gl_FragCoord.x,uH-gl_FragCoord.y)/uDpr;',
      '  if(p.y>uClip){gl_FragColor=vec4(0.);return;}',
      '  vec4 f=field(p);float a=goo(f,10.,22.);float solid=clamp(22.*f.a-10.,0.,1.);',
      // The shadow: the seven soft layers of the toolbox icons. The field tells how far a point is from the edge of the
      // melted shape, so every layer gets its real blur.
      '  float sa=0.;',
      '  if(solid<1.){float far=lay(p,19.125,6.19);',
      '    if(far+f.a>1e-4){float t=1.-.03*far;',
      '      t*=1.-.03*lay(p,8.842,2.8);t*=1.-.03*lay(p,5.059,1.46);t*=1.-.04*lay(p,3.071,.76);',
      '      t*=1.-.04*lay(p,1.85,.5);t*=1.-.03*lay(p,1.03,.5);t*=1.-.03*lay(p,.443,.5);sa=1.-t;}}',
      '  vec3 c=f.rgb/max(f.a,1e-4);',
      '  gl_FragColor=vec4(c*a,a+sa*(1.-solid));}'
    ].join('\n');
    function sh(type, src) { var o = g.createShader(type); g.shaderSource(o, src); g.compileShader(o); return g.getShaderParameter(o, g.COMPILE_STATUS) ? o : null; }
    var v = sh(g.VERTEX_SHADER, vs), f = sh(g.FRAGMENT_SHADER, fs);
    if (!v || !f) { canvas = null; return; }
    var pr = g.createProgram(); g.attachShader(pr, v); g.attachShader(pr, f); g.linkProgram(pr);
    if (!g.getProgramParameter(pr, g.LINK_STATUS)) { canvas = null; return; }
    g.useProgram(pr);
    var buf = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, buf);
    g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
    var loc = g.getAttribLocation(pr, 'a'); g.enableVertexAttribArray(loc); g.vertexAttribPointer(loc, 2, g.FLOAT, false, 0, 0);
    GL = { g: g, H: g.getUniformLocation(pr, 'uH'), dpr: g.getUniformLocation(pr, 'uDpr'), clip: g.getUniformLocation(pr, 'uClip'),
           A: g.getUniformLocation(pr, 'uA'), B: g.getUniformLocation(pr, 'uB'), C: g.getUniformLocation(pr, 'uC'), w: 0, h: 0, d: 1 };
    goo.parentNode.insertBefore(canvas, goo.nextSibling);
    goo.classList.add('is-gl');
  })();
  // One shape for the melt: a box (left, top, width, height), rounded (radius in px) or an ellipse, its blur, opacity, colour
  function shape(i, el, x, y, w, h, r, ell, sigma, op, rgb) {
    if (GL) {
      SA[i * 4] = x + w / 2; SA[i * 4 + 1] = y + h / 2; SA[i * 4 + 2] = w / 2; SA[i * 4 + 3] = h / 2;
      SB[i * 4] = r; SB[i * 4 + 1] = sigma; SB[i * 4 + 2] = op; SB[i * 4 + 3] = ell ? 1 : 0;
      SC[i * 3] = rgb[0] / 255; SC[i * 3 + 1] = rgb[1] / 255; SC[i * 3 + 2] = rgb[2] / 255;
      return;
    }
    if (!el) return;
    el.style.width = w + 'px'; el.style.height = h + 'px';
    el.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    el.style.opacity = op;
    if (el === blob) el.style.borderRadius = r / Math.min(w, h) * 100 + '%';
    if (el.className === 'dock-bulge') el.style.background = 'rgb(' + rgb.join(',') + ')';
  }
  var glOn = false;
  function glDraw(on, clipH) {
    if (!GL) return;
    if (!glOn) { glOn = true; canvas.style.visibility = 'visible'; goo.classList.add('is-hidden'); }
    var g = GL.g;
    g.viewport(0, 0, GL.w, GL.h);
    g.uniform1f(GL.H, GL.h); g.uniform1f(GL.dpr, GL.d); g.uniform1f(GL.clip, clipH);
    g.uniform4fv(GL.A, SA); g.uniform4fv(GL.B, SB); g.uniform3fv(GL.C, SC);
    g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
  }
  function glSize() {
    if (!GL) return;
    var d = Math.min(2, window.devicePixelRatio || 1);
    var cw = M.vw, ch = Math.min(window.innerHeight, Math.ceil(M.navBottom + 90 + M.A * 1.3));
    canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px';
    GL.w = Math.round(cw * d); GL.h = Math.round(ch * d); GL.d = d;
    canvas.width = GL.w; canvas.height = GL.h;
  }

  // The page's scroll position. While the lightbox is open the page is pinned in place (scrollY reads 0),
  // so read where it really is from the pinned offset instead.
  function scrollPos() {
    if (document.documentElement.classList.contains('lb-locked')) return -parseFloat(document.body.style.top) || 0;
    return window.scrollY;
  }

  // An element's top on the page, from the layout itself (unaffected by scrolling or the iPhone's bounce)
  function pageTop(el) { var y = 0; while (el && el !== document.body) { y += el.offsetTop; el = el.offsetParent; } return y; }

  // ---- Measuring: once, and again on resize, never while scrolling ----
  var M = {};
  // The page's own width. iPadOS can keep the width from before a turn for everything that is pinned to the screen
  // (until its toolbar comes back), but the page itself is right, so the header is placed from this.
  function pageWidth() { return document.documentElement.getBoundingClientRect().width; }
  function setPageWidth() { document.documentElement.style.setProperty('--page-w', pageWidth() + 'px'); }
  function measure() {
    setPageWidth();
    var vw = window.innerWidth, mobile = vw <= 640, compact = vw < NAV_BP;
    title.classList.remove('is-pinned', 'is-docked', 'is-melting');
    title.style.transform = ''; text.style.transform = '';
    var a = avatar.getBoundingClientRect(), tx = text.getBoundingClientRect(), n = nav.getBoundingClientRect();
    var sy = scrollPos();
    var name = nav.querySelector('.nav__name').getBoundingClientRect();
    var menu = nav.querySelector('.nav__menu-btn').getBoundingClientRect();
    M = {
      vw: vw, mobile: mobile, compact: compact,
      A: a.width,
      avTop0: pageTop(avatar),                  // the avatar's top on the page
      gL: a.left, gW: tx.right - a.left,        // avatar + name, as they sit on the page
      textOff: tx.left - a.left, textW: tx.width,
      fontSize: parseFloat(getComputedStyle(text).fontSize),
      // From the CSS, not from where the header sits on screen: on iPhone a fast flick back up can bounce the
      // page (and Safari's toolbar resizes at that moment), which would measure the header a notch too low.
      navTop: parseFloat(getComputedStyle(nav).top) || 20, navH: nav.classList.contains('is-open') || nav.classList.contains('is-closing') ? (M.navH || 60) : nav.offsetHeight,
      baseL: n.left, baseR: n.right,
      nameRight: name.right, menuLeft: menu.left,
      pad: parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--title-pad')) || 64
    };
    M.navBottom = M.navTop + M.navH;
    M.S1 = M.avTop0 - M.navBottom;              // scroll at which the avatar's top would reach the header
    M.kissY = M.S1;                              // scroll at which they kiss (found below)
    for (var yy = 0; yy <= M.S1; yy += 2) { if (gapAt(yy) <= 30) { M.kissY = Math.max(1, yy); break; } }
    ghost.style.width = ghost.style.height = M.A + 'px';
    title.style.transformOrigin = '0 0';
    glSize();
    // Arriving on a page that's already scrolled past the kiss: dock straight away, no show
    if (!started) { started = true; if (sy > M.S1 - 30) { target = 1; clock = 1; } }
    update();
  }

  // ---- The drop-in runs on its own clock once they kiss ----
  var lastY = null;
  var menuWasOpen = false, held = false;   // held: kept in the header after the menu closed above the line
  // How fast the page is being scrolled up (px per ms, smoothed). A faster flick lets the photo go sooner and
  // makes it fly back quicker, so it keeps up with the page.
  var lastT = 0, vUp = 0, outDur = 1500;
  var LEAD_MS = 90;          // how far ahead to look: at speed v it lets go when it'd be clear v*90ms from now
  var clock = 0, target = 0, last = 0, running = false, started = false;
  var DUR_IN = reduced ? 300 : 1500, DUR_OUT_BASE = reduced ? 200 : 1500, AVATAR_PART = .63;
  function setTarget(v) {
    if (v === target) return;
    target = v;
    document.documentElement.setAttribute('data-dock', v ? 'in' : 'out');   // handy for testing
    if (v === 1) title.style.setProperty('--dock-fade', '250ms');
    if (v === 0) clock = Math.min(clock, AVATAR_PART * .65);   // leaving skips the bounce and the colour tail
    if (!running) { running = true; last = performance.now(); requestAnimationFrame(tick); }
  }
  function tick(now) {
    var dt = Math.min(50, now - last); last = now;
    clock = target > clock ? Math.min(target, clock + dt / DUR_IN) : Math.max(target, clock - dt / outDur);
    update();
    if (clock !== target) requestAnimationFrame(tick); else running = false;
  }

  function gapAt(y) {
    var A = M.A, mobile = M.mobile, navBottom = M.navBottom;
    var p = clamp(y / Math.max(1, M.S1)), yR = Math.max(navBottom, M.avTop0 - y);
    var reach0 = easeInOut(clamp((p - .55) / .45));
    var head0 = navBottom + reach0 * (mobile ? 12 : 20);
    var rest0 = yR + A * .1 - head0;
    var eager0 = easeInOut(clamp(((mobile ? 34 : 50) - rest0) / (mobile ? 34 : 50)));
    return yR + A * .1 - eager0 * reach0 * (mobile ? 22 : 34) - head0;
  }

  function update() {
    var vw = M.vw, mobile = M.mobile, compact = M.compact, A = M.A;
    var navTop = M.navTop, navH = M.navH, navBottom = M.navBottom, S1 = M.S1;
    var y = scrollPos();
    var p = clamp(y / Math.max(1, S1));           // rising towards the header
    var natTop = M.avTop0 - y;                     // where the avatar is on screen while it's part of the page
    var yReal = Math.max(navBottom, natTop);

    // Has the kiss happened? Worked out from the scroll position alone.
    // Going down, they kiss when the photo nearly touches the header. Going back up, it lets go the moment the
    // photo's place on the page is just clear of the header (they no longer touch), then it flies back on its own.
    var gap0 = gapAt(y);
    var edge = natTop + A / 2, dockMid = navTop + navH / 2;   // the photo's middle sits on the page's edge
    var down = lastY !== null && y > lastY, up = lastY !== null && y < lastY;
    var now = performance.now(), dtS = now - lastT;
    if (lastY !== null && dtS > 0 && dtS < 120) vUp = vUp * .5 + clamp((lastY - y) / dtS, 0, 6) * .5;
    else vUp = 0;
    lastY = y; lastT = now;
    // While the menu is open the photo stays where it is (it would fly out underneath the menu);
    // closing the menu re-checks, so it still lets go if the page was scrolled up meanwhile.
    var menuOpen = nav.classList.contains('is-open');
    var thr = mobile ? 38 : 44, clear = natTop - navBottom >= thr;   // "the line": the photo's place is clear of the header
    // Menu closed while the photo is up in the header and the page is above the line: keep it there. It only goes
    // back after the page has been scrolled down past the line again (then the usual rules take over).
    if (menuWasOpen && !menuOpen && target === 1 && clear) held = true;
    menuWasOpen = menuOpen;
    if (held && !clear) held = false;
    if (menuOpen || held) {}
    else if (gap0 > 45) { if (target === 1) { outDur = DUR_OUT_BASE; title.style.setProperty('--dock-fade', '200ms'); } setTarget(0); }                        // well clear of the header: always on the page
    else if (gap0 <= 30 && (down || edge < dockMid)) setTarget(1);   // (or the edge is already above the photo's place)
    else if (up && natTop - navBottom + vUp * LEAD_MS >= thr) {   // photo's place (soon) clear of the header
      outDur = reduced ? DUR_OUT_BASE : clamp(DUR_OUT_BASE * Math.exp(-vUp * 1.8), 110, DUR_OUT_BASE);   // faster flick, quicker flight
      title.style.setProperty('--dock-fade', Math.round(outDur * AVATAR_PART * .65 / 3) + 'ms');
      setTarget(0);
    }

    // Header: grows to the right only, done by the time they kiss
    // Header: grows to the right only, just past the avatar's right edge, done by the time they kiss
    var R = M.baseR;
    if (!compact) R = lerp(M.baseR, Math.max(M.baseR, M.gL + A + 24), clamp(y / M.kissY));   // steady, arrives at the kiss

    // Where the avatar and name end up inside the header
    var dA = mobile ? 36 : 40, s = dA / A;
    var ts = (mobile ? 11 : 14) / M.fontSize;      // the name ends up 14px (11px on phones), bigger than a plain shrink
    var dGap = 10, gap1 = M.textOff - A;           // between the photo and the name: in the header, and on the page
    var dW = dA + dGap + M.textW * ts;
    var dockedRight = compact ? vw - 8 : vw - M.pad + 16;   // the name ends where it ends on the page
    var dockL = compact ? (function () { var a = M.nameRight + 10, z = M.menuLeft - 6; return a + Math.max(0, (z - a - dW) / 2); })()
                        : dockedRight - 16 - dW;
    var dockT = navTop + (navH - dA) / 2;

    // Travel and shrink (first 65%), then a bounce in place that starts with a shrink
    var t = clamp(clock / AVATAR_PART);
    var u1 = clamp(t / .65), m = easeInOut(u1);
    var shrink = 1 - Math.cos(u1 * Math.PI / 2);
    var u2 = clamp((t - .65) / .35);
    var leaving = target === 0;
    var bounce = !leaving && u2 > 0 && u2 < 1 ? -Math.sin(2 * Math.PI * u2) * Math.exp(-2 * u2) * .2 : 0;
    var sc = lerp(1, s, shrink) * (1 + bounce);
    var mY = 1 - Math.pow(1 - u1, 4), vX = clamp((u1 - .2) / .8), mX = vX * vX * (3 - 2 * vX);   // ◜ path
    if (leaving) {                                 // going back out: drop out of the header first, then slide back
      mY = u1 * u1 * u1; vX = clamp(u1 / .7); mX = vX * vX * (3 - 2 * vX);
    }
    var x = lerp(M.gL, dockL, mX), top = lerp(yReal, dockT, mY);
    var off = (lerp(1, s, m) - sc) * A / 2;

    // Docking or docked: pinned to the screen, so scrolling can't nudge it
    title.classList.toggle('is-pinned', t > 0);
    title.style.transform = t > 0 ? 'translate(' + (x + off) + 'px,' + (top + off) + 'px) scale(' + sc + ')' : '';
    // Text colour: grey in the header. Going back out it fades back during the first third of the flight.
    title.classList.toggle('is-docked', !leaving && t > .05);
    text.style.transformOrigin = '0 50%';
    text.style.transform = t > 0 ? 'translateX(' + lerp(0, dGap / s - gap1, m) + 'px) scale(' + lerp(1, ts / s, m) + ')' : '';

    // Header background (drawn here so it can stretch and melt); the open mobile menu draws its own
    var open = nav.classList.contains('is-open') || nav.classList.contains('is-closing');
    var Rd = lerp(R, dockedRight, m);
    frost.style.display = pill.style.display = open ? 'none' : '';
    pill.style.transform = frost.style.transform = 'translate(' + M.baseL + 'px,' + navTop + 'px)';
    pill.style.width = frost.style.width = (Rd - M.baseL) + 'px';
    pill.style.height = frost.style.height = navH + 'px';

    if (reduced) { goo.classList.remove('is-on'); title.classList.remove('is-melting'); ghost.style.opacity = 0; return; }

    // ---- The melt ----
    var near60 = mobile ? 40 : 60;
    var pull = easeInOut(clamp((near60 - (yReal - navBottom)) / near60)) * (1 - m);
    var near = pull > 0 || t > 0;                 // only the last ~60px before the kiss, and the drop-in itself
    var out = leaving && clock > 0;               // going back out: no melt, the photo just flies back
    var melting = near && t < 1 && !out;
    goo.classList.toggle('is-on', melting || (clock > 0 && clock < 1 && target === 1));
    var avX = x + off, avY = top + off, avS = A * sc;
    goo.style.height = (melting ? Math.min(window.innerHeight, Math.max(navBottom + 70, avY + avS + 50)) : navBottom + 70) + 'px';
    var reach = easeInOut(clamp((p - .55) / .45)) * easeInOut(clamp((near60 - (yReal - navBottom)) / near60 * 2));   // the header's bell eases down with the pull
    var merge = Math.sin(Math.PI * clamp(t * 1.25));
    var cx = avX + avS / 2;
    var show = melting ? 1 : 0;
    var settle = 1 - easeInOut(clamp((t - .6) / .4));
    var k2 = lerp(1, s, m);

    // Header side: a soft bell that hangs down once the header is over the avatar
    var covered = Rd >= cx + A * .55;
    var ready = easeInOut(clamp((Rd - (cx + A * .55)) / 40));
    var tipExtra = ready * (reach * (mobile ? 12 : 20) + merge * (mobile ? 12 : 18)) * (1 - m);
    var headerTip = navBottom + tipExtra;
    // Avatar side: tucked inside the photo until the header's bell comes close, then it reaches up
    var inset = avS * .1;
    var restGap = avY + inset - headerTip;
    var eager = easeInOut(clamp(((mobile ? 34 : 50) - restGap) / (mobile ? 34 : 50)));
    var stretch = eager * (mobile ? 22 : 34) * (1 - m) + merge * 6;
    var gap = avY + inset - stretch - headerTip;
    var spread = clamp((30 - gap) / 55);

    var WHITE = [255, 255, 255], RED = [163, 49, 74], S9 = 9, S_CLOUD = Math.sqrt(9 * 9 + 14 * 14);
    shape(0, null, M.baseL, navTop, Rd - M.baseL, navH, 24, false, S9, open ? 0 : 1, WHITE);   // the header itself
    var cs = easeInOut(spread);
    var grow = 1 - Math.pow(1 - clock, 2);
    var cw = lerp(14, A * (.7 + 2.1 * grow), cs), ch = lerp(14, navH * .9, cs);
    var cy = lerp(headerTip, navTop + navH * .55, cs);
    var linger = 1 - easeInOut(clamp((clock - .45) / .55));
    var spill = near && !leaving && spread > 0 && clock < 1;
    // Colour spill: blue from the point of contact, the sweater red seeping in below it, fading together
    shape(1, cloud, cx - cw / 2, cy - ch / 2, cw, ch, 0, true, S_CLOUD, spill ? .9 * Math.min(1, spread * 3) * linger : 0, BLUE);
    var rg = easeInOut(clamp((clock - .08) / .42));
    var rw = cw * lerp(.2, .9, rg), rh = ch * lerp(.25, .5, rg);
    shape(2, cloudRed, cx - rw / 2, navTop + navH - rh * .6, rw, rh, 0, true, S_CLOUD, spill ? Math.min(1, rg * 1.6) * linger : 0, RED);
    var bc = clamp(spread * 2.5), bcol = [lerp(255, BLUE[0], bc), lerp(255, BLUE[1], bc), lerp(255, BLUE[2], bc)];
    [[bulge, A * 1.1, .35], [bulge2, A * .55, 1]].forEach(function (b, i) {
      var w = b[1], hgt = 30 + tipExtra * b[2];
      shape(3 + i, b[0], cx - w / 2, navBottom - 30, w, hgt, 0, true, S9, show * settle * (covered ? 1 : 0), bcol);
    });
    var sxx = 1 - .1 * pull, syy = 1 + .16 * pull;
    var radius = lerp(.375, .5, clamp(pull * 1.4));
    var bw = A * sc * sxx * .96, bh = A * sc * syy * .97;
    shape(5, blob, cx - bw / 2, avY + avS - 2 - bh, bw, bh, radius * Math.min(bw, bh), false, S9, melting ? 1 : 0, BLUE);
    [[.72, .3], [.46, .65], [.26, 1]].forEach(function (d, i) {
      var w = A * d[0] * k2, h = w * .55;
      shape(6 + i, drops[i], cx - w / 2, avY + inset - stretch * d[1], w, h, 0, true, S9, melting ? settle : 0, BLUE);
    });
    var gooOn = melting || (clock > 0 && clock < 1 && target === 1);
    glDraw(gooOn, melting ? Math.min(window.innerHeight, Math.max(navBottom + 70, avY + avS + 50)) : navBottom + 70);

    // The photo itself stretches towards the header (a copy, so the page's own photo can hide meanwhile)
    title.classList.toggle('is-melting', melting);
    ghost.style.borderRadius = radius * 100 + '%';
    ghost.style.transform = 'translate(' + (cx - A / 2) + 'px,' + (avY + avS - A) + 'px) scale(' + sc * sxx + ',' + sc * syy + ')';
    ghost.style.opacity = melting ? 1 : 0;
  }

  var queued = false;
  window.addEventListener('scroll', function () {
    if (!queued) { queued = true; requestAnimationFrame(function () { queued = false; update(); }); }
  }, { passive: true });
  window.addEventListener('resize', measure);
  // Turning an iPad or phone tells us about the new size before the page has settled into it, so the header would be
  // measured where it used to be. Look again a few times afterwards, and measure once more if anything has moved.
  function moved() {
    var hero = document.querySelector('.hero');
    return [window.innerWidth, pageWidth(), Math.round(nav.getBoundingClientRect().left), hero ? hero.offsetHeight : 0].join();
  }
  var seen = '', checks = [];
  function check() { setPageWidth(); var now = moved(); if (now !== seen) { seen = now; measure(); } }
  function settle() {
    seen = moved();
    checks.forEach(clearTimeout);
    checks = [60, 200, 400, 700, 1100, 1800].map(function (ms) { return setTimeout(check, ms); });
  }
  window.addEventListener('resize', settle);
  window.addEventListener('orientationchange', settle);
  // And whenever the page's width really changes, however late that comes
  if ('ResizeObserver' in window) {
    var wide = pageWidth();
    new ResizeObserver(function () { var w = pageWidth(); if (w !== wide) { wide = w; measure(); settle(); } }).observe(document.documentElement);
  }
  if ('MutationObserver' in window) new MutationObserver(update).observe(nav, { attributes: true, attributeFilter: ['class'] });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  window.addEventListener('load', measure);
  measure();
})();
