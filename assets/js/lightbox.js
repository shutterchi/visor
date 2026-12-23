// Photo lightbox: a full-page overlay with the large photo on top and the
// section's other photos in a strip below.
(function () {
  var sections = document.querySelectorAll('[data-photos]');
  if (!sections.length) return;

  // ---- The greasy smudge on the photo (smudge.js): only phones get it, and only they download it ----
  var smudgeSrc = document.currentScript && document.currentScript.getAttribute('data-smudge');
  var phone = window.matchMedia('(hover: none) and (pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600;
  if (smudgeSrc && phone) { var sm = document.createElement('script'); sm.src = smudgeSrc; document.head.appendChild(sm); }

  // ---- Build the overlay once ----
  var lb = document.createElement('div');
  lb.className = 'lb';
  lb.setAttribute('role', 'dialog');
  lb.setAttribute('aria-modal', 'true');
  lb.setAttribute('aria-hidden', 'true');
  lb.innerHTML =
    '<div class="lb__bar">' +
      '<button class="lb__back" type="button"><svg aria-hidden="true"><use href="#i-back"/></svg>Back</button>' +
      '<span class="lb__count" aria-live="polite"></span>' +
    '</div>' +
    '<div class="lb__stage"><img class="lb__img" alt="">' +
      '<div class="lb__info">' +
        '<span class="lb__info-bg" aria-hidden="true"></span>' +
        '<button class="lb__info-btn" type="button" aria-label="Photo details" aria-expanded="false"><span aria-hidden="true">i</span></button>' +
        '<div class="lb__info-panel" role="group" aria-label="Photo details">' +
          '<div class="lb__info-scroll">' +
            '<p class="lb__caption"></p>' +
            '<p class="lb__where"></p>' +
            '<dl class="lb__settings"></dl>' +
          '</div>' +
          '<button class="lb__info-close" type="button" aria-label="Hide photo details"><svg aria-hidden="true" viewBox="0 0 12 12"><path d="M1 1l10 10M11 1L1 11" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round"/></svg></button>' +
        '</div>' +
      '</div>' +
    '</div>' +
    '<div class="lb__strip-wrap">' +
      '<button class="lb__scroll lb__scroll--prev" type="button" aria-label="Scroll thumbnails left"><svg aria-hidden="true"><use href="#i-chevron-left"/></svg></button>' +
      '<div class="lb__strip"></div>' +
      '<button class="lb__scroll lb__scroll--next" type="button" aria-label="Scroll thumbnails right"><svg aria-hidden="true"><use href="#i-chevron-right"/></svg></button>' +
    '</div>';
  document.body.appendChild(lb);

  var img = lb.querySelector('.lb__img');
  var stage = lb.querySelector('.lb__stage');
  var strip = lb.querySelector('.lb__strip');
  var count = lb.querySelector('.lb__count');
  var backBtn = lb.querySelector('.lb__back');
  var prevScroll = lb.querySelector('.lb__scroll--prev');
  var nextScroll = lb.querySelector('.lb__scroll--next');
  var info = lb.querySelector('.lb__info');
  var infoBtn = lb.querySelector('.lb__info-btn');
  var infoPanel = lb.querySelector('.lb__info-panel');
  var infoClose = lb.querySelector('.lb__info-close');
  var infoBg = lb.querySelector('.lb__info-bg');
  var infoScroll = lb.querySelector('.lb__info-scroll');

  var photos = [], title = '', index = 0, isOpen = false, opener = null, savedY = 0, viaHistory = false;

  // ---- Keep the page underneath still ----
  // Pinning the body at its current scroll position (instead of only hiding the
  // overflow) is what stops iOS Safari from scrolling the page behind the
  // overlay and making its toolbar jump. The exact position is restored on close.
  function lockPage() {
    savedY = window.scrollY;
    var gap = window.innerWidth - document.documentElement.clientWidth;
    document.body.style.top = -savedY + 'px';
    if (gap > 0) document.body.style.paddingRight = gap + 'px';
    document.documentElement.classList.add('lb-locked');
  }
  function unlockPage() {
    document.documentElement.classList.remove('lb-locked');
    document.body.style.top = '';
    document.body.style.paddingRight = '';
    var html = document.documentElement;
    var prev = html.style.scrollBehavior;
    html.style.scrollBehavior = 'auto';
    window.scrollTo(0, savedY);
    // Some browsers restore their own scroll position after a back step; put ours back after it
    requestAnimationFrame(function () { window.scrollTo(0, savedY); html.style.scrollBehavior = prev; });
  }

  // ---- Showing a photo ----
  function show(i) {
    index = (i + photos.length) % photos.length;
    var p = photos[index];
    img.classList.add('is-loading');
    var next = new Image();
    next.onload = next.onerror = function () {
      if (photos[index] !== p) return;
      img.src = p.src;
      img.width = p.w; img.height = p.h;
      img.classList.remove('is-loading');
      placeInfo();
      if (isOpen && phone && window.Smudge) img.decode().catch(function () {}).then(function () { if (isOpen && photos[index] === p) window.Smudge.start(lb, img); });
    };
    next.src = p.src;
    img.alt = p.alt || (title + ', photo ' + (index + 1) + ' of ' + photos.length);
    fillInfo(p);
    count.textContent = (index + 1) + ' / ' + photos.length;
    strip.querySelectorAll('.lb__thumb').forEach(function (t, ti) {
      t.setAttribute('aria-current', ti === index ? 'true' : 'false');
    });
    var active = strip.children[index];
    if (active) {
      var left = active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
      left = Math.max(0, Math.min(strip.scrollWidth - strip.clientWidth, left));
      strip.scrollTo({ left: left, behavior: isOpen ? 'smooth' : 'auto' });
    }
    // Warm up the neighbours so arrow presses feel instant
    [index + 1, index - 1].forEach(function (n) {
      var q = photos[(n + photos.length) % photos.length];
      if (q) (new Image()).src = q.src;
    });
  }

  // ---- Photo details (the "i" button on the photo) ----
  function fillInfo(p) {
    lb.querySelector('.lb__caption').textContent = p.alt || '';
    var where = lb.querySelector('.lb__where');
    where.textContent = [p.date, p.place].filter(Boolean).join(' · ');
    where.hidden = !where.textContent;
    var dl = lb.querySelector('.lb__settings');
    dl.innerHTML = '';
    (p.settings || []).forEach(function (row) {
      var d = document.createElement('div');
      var dt = document.createElement('dt'); dt.textContent = row[0];
      var dd = document.createElement('dd'); dd.textContent = row[1];
      d.appendChild(dt); d.appendChild(dd); dl.appendChild(d);
    });
    dl.hidden = !dl.children.length;
    info.hidden = !(p.alt || (p.settings && p.settings.length));
  }
  // Pin the details to the bottom-right corner of the photo as it is shown
  function placeInfo() {
    var s = stage.getBoundingClientRect(), r = img.getBoundingClientRect();
    if (!r.width || img.classList.contains('is-zoomed')) return;
    info.style.right = Math.round(s.right - r.right + 12) + 'px';
    info.style.bottom = Math.round(s.bottom - r.bottom + 12) + 'px';
    info.style.maxWidth = Math.max(160, Math.round(r.width - 24)) + 'px';
    info.style.maxHeight = Math.max(120, Math.round(r.height - 24)) + 'px';
  }
  // Opening: the small circle grows into the card, then the text fades in. Closing reverses it.
  var infoOpen = false, infoAnims = [];
  var EASE = 'cubic-bezier(.22,.8,.3,1)';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function stopInfoAnims() { infoAnims.forEach(function (an) { an.cancel(); }); infoAnims = []; }
  function setInfo(open, instant) {
    if (open === infoOpen) return;
    infoOpen = open;
    stopInfoAnims();
    infoBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    var still = instant || reduceMotion.matches;
    if (open) {
      info.classList.add('is-open');
      var w = infoPanel.offsetWidth, h = infoPanel.offsetHeight;
      if (!still) {
        infoAnims.push(infoBg.animate([
          { width: '16px', height: '16px', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,.01)', borderColor: 'rgba(255,255,255,.5)' },
          { width: w + 'px', height: h + 'px', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,.5)', borderColor: 'rgba(255,255,255,0)' }
        ], { duration: 300, easing: EASE }));
        infoAnims.push(infoPanel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, delay: 140, easing: 'ease-out', fill: 'backwards' }));
      }
      if (!instant) infoClose.focus({ preventScroll: true });
    } else {
      var done = function () { info.classList.remove('is-open'); infoAnims = []; };
      if (still) { done(); }
      else {
        var w2 = infoPanel.offsetWidth, h2 = infoPanel.offsetHeight;
        infoAnims.push(infoPanel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 100, easing: 'ease-in', fill: 'forwards' }));
        var shrink = infoBg.animate([
          { width: w2 + 'px', height: h2 + 'px', borderRadius: '12px', backgroundColor: 'rgba(255,255,255,.5)', borderColor: 'rgba(255,255,255,0)' },
          { width: '16px', height: '16px', borderRadius: '8px', backgroundColor: 'rgba(255,255,255,.01)', borderColor: 'rgba(255,255,255,.5)' }
        ], { duration: 260, delay: 60, easing: EASE, fill: 'forwards' });
        infoAnims.push(shrink);
        shrink.onfinish = function () { stopInfoAnims(); done(); };
      }
      if (!instant) infoBtn.focus({ preventScroll: true });
    }
  }
  infoBtn.addEventListener('click', function (e) { e.stopPropagation(); setInfo(true); });
  infoClose.addEventListener('click', function (e) { e.stopPropagation(); setInfo(false); });
  // Taps on the details must not zoom, pan, swipe or close
  ['pointerdown', 'pointermove', 'pointerup', 'click', 'dblclick'].forEach(function (t) {
    info.addEventListener(t, function (e) { e.stopPropagation(); });
  });
  window.addEventListener('resize', function () { if (isOpen) placeInfo(); });

  function buildStrip() {
    strip.innerHTML = '';
    photos.forEach(function (p, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'lb__thumb';
      b.setAttribute('aria-label', 'Show photo ' + (i + 1));
      b.style.aspectRatio = p.w + ' / ' + p.h;
      b.innerHTML = '<img src="' + p.thumb + '" alt="" loading="lazy" decoding="async">';
      b.addEventListener('click', function () { show(i); });
      strip.appendChild(b);
    });
  }

  function updateScrollButtons() {
    var max = strip.scrollWidth - strip.clientWidth - 2;
    prevScroll.disabled = strip.scrollLeft <= 2;
    nextScroll.disabled = strip.scrollLeft >= max;
  }

  function open(section, i, fromEl) {
    photos = JSON.parse(section.getAttribute('data-photos'));
    title = section.getAttribute('data-title') || '';
    opener = fromEl;
    buildStrip();
    // The phone's own back gesture closes the lightbox instead of leaving the page.
    // (Pushed before the page is pinned, so the browser remembers the real scroll position.)
    try {
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      history.pushState({ lightbox: true }, '');
      viaHistory = true;
    } catch (e) { viaHistory = false; }
    lockPage();
    isOpen = true;
    lb.classList.add('is-open');
    lb.setAttribute('aria-hidden', 'false');
    lb.setAttribute('aria-label', title + ' photos');
    show(i);
    requestAnimationFrame(function () { updateScrollButtons(); placeInfo(); });
    backBtn.focus({ preventScroll: true });
  }

  function close(fromPopState) {
    if (!isOpen) return;
    if (!fromPopState && viaHistory) { history.back(); return; } // popstate finishes the job
    isOpen = false;
    viaHistory = false;
    if (window.Smudge) window.Smudge.stop();
    lb.classList.remove('is-open');
    lb.setAttribute('aria-hidden', 'true');
    pointers.clear(); zoom = { s: 1, x: 0, y: 0 }; img.style.transform = '';
    unlockPage();
    if (opener) opener.focus({ preventScroll: true });
    if ('scrollRestoration' in history) setTimeout(function () { history.scrollRestoration = 'auto'; }, 100);
  }

  window.addEventListener('popstate', function () { if (isOpen) close(true); });

  // ---- Opening from the gallery ----
  sections.forEach(function (section) {
    section.addEventListener('click', function (e) {
      var t = e.target.closest('.tile');
      if (!t || !section.contains(t)) return;
      open(section, parseInt(t.getAttribute('data-index'), 10) || 0, t);
    });
  });

  // ---- Closing: Back, Esc, or a click on the empty background ----
  backBtn.addEventListener('click', function () { close(false); });
  // The empty part of the filmstrip, next to the thumbnails, counts as background too.
  // The small gaps between thumbnails do not, so a near miss never closes the lightbox.
  function besideThumbs(e) {
    if (e.target !== strip) return false;
    var t = strip.querySelectorAll('.lb__thumb');
    if (!t.length) return true;
    return e.clientX < t[0].getBoundingClientRect().left - 12 || e.clientX > t[t.length - 1].getBoundingClientRect().right + 12;
  }
  lb.addEventListener('click', function (e) {
    if (besideThumbs(e) || e.target === lb || e.target === stage || e.target.classList.contains('lb__bar') || e.target.classList.contains('lb__strip-wrap')) close(false);
  });

  // ---- Keyboard ----
  document.addEventListener('keydown', function (e) {
    if (!isOpen) return;
    if (e.key === 'Escape') { e.preventDefault(); if (infoOpen) setInfo(false); else close(false); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); show(index + 1); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); show(index - 1); }
    else if (e.key === 'Tab') {
      // keep focus inside the lightbox
      var f = lb.querySelectorAll('button:not(:disabled)');
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  // ---- Strip arrows (desktop) ----
  // The limits are set here: Safari keeps going past the end if it is asked to scroll further
  function slide(part) {
    var end = strip.scrollWidth - strip.clientWidth;
    strip.scrollTo({ left: Math.max(0, Math.min(end, strip.scrollLeft + strip.clientWidth * part)), behavior: 'smooth' });
  }
  prevScroll.addEventListener('click', function () { slide(-0.8); });
  nextScroll.addEventListener('click', function () { slide(0.8); });
  strip.addEventListener('scroll', updateScrollButtons, { passive: true });
  window.addEventListener('resize', function () { if (isOpen) updateScrollButtons(); });

  // Mouse wheel over the strip scrolls it sideways, and never the page
  strip.addEventListener('wheel', function (e) {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault();
      strip.scrollBy({ left: e.deltaY, behavior: 'auto' });
    }
  }, { passive: false });

  // Wheel and touch anywhere else on the overlay do nothing to the page
  lb.addEventListener('wheel', function (e) {
    if (strip.contains(e.target)) return;
    if (infoScroll.contains(e.target) && !e.ctrlKey) return;   // let long details scroll
    e.preventDefault();
    var unit = e.deltaMode === 1 ? 16 : 1;   // lines vs pixels
    if (e.ctrlKey) {
      // Touchpad pinch (Chrome, Edge, Firefox send it as a wheel with Ctrl held)
      var c = fromCentre(e.clientX, e.clientY);
      zoomAt(zoom.s * Math.exp(-e.deltaY * unit * 0.01), c.x, c.y);
      applyZoom(false);
    } else if (zoom.s > 1) {
      // Two-finger scroll moves around a zoomed photo
      zoom.x -= e.deltaX * unit; zoom.y -= e.deltaY * unit;
      clampPan(); applyZoom(false);
    }
  }, { passive: false });
  lb.addEventListener('touchmove', function (e) { if (!strip.contains(e.target) && !infoScroll.contains(e.target)) e.preventDefault(); }, { passive: false });

  // ---- Touch on the big photo: pinch to zoom, drag to pan, double-tap, swipe ----
  var zoom = { s: 1, x: 0, y: 0 };
  var MAX_ZOOM = 4;
  var pointers = new Map();
  var gesture = null;      // 'pinch' | 'pan' | 'swipe'
  var startDist = 0, startScale = 1, startMid = null, startPos = null, swipeStart = null;
  var lastTap = 0;

  function applyZoom(animate) {
    img.style.transition = animate ? 'transform .25s var(--ease-out), opacity .2s ease' : 'opacity .2s ease';
    img.style.transform = zoom.s === 1 ? '' : 'translate(' + zoom.x + 'px,' + zoom.y + 'px) scale(' + zoom.s + ')';
    img.style.cursor = zoom.s > 1 ? (mouseDrag ? 'grabbing' : 'grab') : 'zoom-in';
    img.classList.toggle('is-zoomed', zoom.s > 1);
    lb.classList.toggle('is-zoomed', zoom.s > 1);
  }
  // Limits for dragging a zoomed photo, measured against the whole screen:
  // a photo bigger than the screen always covers it edge to edge, a smaller one stays fully on screen.
  function clampPan() {
    var w = img.offsetWidth, h = img.offsetHeight;
    var r = stage.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;   // the photo's centre at normal size
    var W = w * zoom.s, H = h * zoom.s, vw = window.innerWidth, vh = window.innerHeight;
    var a = W / 2 - cx, b = vw - W / 2 - cx;
    var c = H / 2 - cy, d = vh - H / 2 - cy;
    zoom.x = Math.min(Math.max(a, b), Math.max(Math.min(a, b), zoom.x));
    zoom.y = Math.min(Math.max(c, d), Math.max(Math.min(c, d), zoom.y));
  }
  function resetZoom(animate) { zoom = { s: 1, x: 0, y: 0 }; applyZoom(animate); }
  // A point on screen, measured from the middle of the photo
  function fromCentre(px, py) {
    var r = stage.getBoundingClientRect();
    return { x: px - (r.left + r.width / 2), y: py - (r.top + r.height / 2) };
  }
  function zoomAt(newS, cx, cy) {
    newS = Math.min(MAX_ZOOM, Math.max(1, newS));
    // keep the point under the fingers in place while scaling
    zoom.x = cx - (cx - zoom.x) * (newS / zoom.s);
    zoom.y = cy - (cy - zoom.y) * (newS / zoom.s);
    zoom.s = newS;
    if (zoom.s === 1) { zoom.x = 0; zoom.y = 0; }
    clampPan();
  }

  stage.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'touch') return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    stage.setPointerCapture(e.pointerId);
    if (pointers.size === 2) {
      var p = Array.from(pointers.values());
      gesture = 'pinch';
      startDist = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      startScale = zoom.s;
      startMid = fromCentre((p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2);
      startPos = { x: zoom.x, y: zoom.y };
    } else if (pointers.size === 1) {
      gesture = zoom.s > 1 ? 'pan' : 'swipe';
      swipeStart = { x: e.clientX, y: e.clientY, zx: zoom.x, zy: zoom.y };
    }
  });

  stage.addEventListener('pointermove', function (e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (gesture === 'pinch' && pointers.size === 2) {
      var p = Array.from(pointers.values());
      var dist = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
      var mid = fromCentre((p[0].x + p[1].x) / 2, (p[0].y + p[1].y) / 2);
      var newS = Math.min(MAX_ZOOM, Math.max(1, startScale * dist / startDist));
      zoom.x = mid.x - (startMid.x - startPos.x) * (newS / startScale);
      zoom.y = mid.y - (startMid.y - startPos.y) * (newS / startScale);
      zoom.s = newS;
      clampPan();
      applyZoom(false);
    } else if (gesture === 'pan' && pointers.size === 1) {
      zoom.x = swipeStart.zx + (e.clientX - swipeStart.x);
      zoom.y = swipeStart.zy + (e.clientY - swipeStart.y);
      clampPan();
      applyZoom(false);
    }
  });

  function pointerEnd(e) {
    if (!pointers.has(e.pointerId)) return;
    pointers.delete(e.pointerId);
    if (gesture === 'swipe' && pointers.size === 0 && swipeStart) {
      var dx = e.clientX - swipeStart.x, dy = e.clientY - swipeStart.y;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        show(index + (dx < 0 ? 1 : -1));
      } else if (Math.abs(dx) < 10 && Math.abs(dy) < 10) {
        // double-tap toggles between fit and 2.5x at the tapped spot
        var now = Date.now();
        if (now - lastTap < 300) {
          if (zoom.s > 1) resetZoom(true);
          else { var c = fromCentre(e.clientX, e.clientY); zoomAt(2.5, c.x, c.y); applyZoom(true); }
          lastTap = 0;
        } else lastTap = now;
      }
    }
    if (pointers.size === 0) {
      if (zoom.s < 1.05) resetZoom(true);   // let go near full size: snap back
      gesture = null;
    } else if (pointers.size === 1 && gesture === 'pinch') {
      // one finger lifted mid-pinch: carry on as a pan
      var q = Array.from(pointers.values())[0];
      gesture = zoom.s > 1 ? 'pan' : null;
      swipeStart = { x: q.x, y: q.y, zx: zoom.x, zy: zoom.y };
    }
  }
  // Safari has its own pinch gesture events; keep them from zooming the page
  // and on a Mac, Safari reports touchpad pinches the same way, so use them to zoom
  var gestureStartScale = 1;
  lb.addEventListener('gesturestart', function (e) { e.preventDefault(); gestureStartScale = zoom.s; }, { passive: false });
  lb.addEventListener('gesturechange', function (e) {
    e.preventDefault();
    if (pointers.size) return;   // on iPhone/iPad the touch handlers already do the work
    var c = fromCentre(e.clientX, e.clientY);
    zoomAt(gestureStartScale * e.scale, c.x, c.y);
    applyZoom(false);
  }, { passive: false });
  lb.addEventListener('gestureend', function (e) { e.preventDefault(); if (zoom.s < 1.05) resetZoom(true); }, { passive: false });

  // Mouse: one click zooms in at that spot (magnifying-glass cursor), another click zooms back out.
  // While zoomed in, dragging moves around the photo; a drag never counts as a click.
  var mouseDrag = null;
  img.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    e.preventDefault();
    mouseDrag = { x: e.clientX, y: e.clientY, zx: zoom.x, zy: zoom.y, moved: false };
    img.setPointerCapture(e.pointerId);
    if (zoom.s > 1) img.style.cursor = 'grabbing';   // the hand closes as soon as you press
  });
  img.addEventListener('pointermove', function (e) {
    if (!mouseDrag || zoom.s <= 1) return;
    var dx = e.clientX - mouseDrag.x, dy = e.clientY - mouseDrag.y;
    if (!mouseDrag.moved && Math.hypot(dx, dy) < 4) return;
    mouseDrag.moved = true;
    zoom.x = mouseDrag.zx + dx; zoom.y = mouseDrag.zy + dy;
    clampPan(); applyZoom(false);
  });
  img.addEventListener('pointerup', function (e) {
    if (!mouseDrag) return;
    var wasDrag = mouseDrag.moved;
    mouseDrag = null;
    if (!wasDrag) {
      if (zoom.s > 1) resetZoom(true);
      else { var c = fromCentre(e.clientX, e.clientY); zoomAt(2.5, c.x, c.y); applyZoom(true); }
    } else applyZoom(false);
  });
  img.addEventListener('pointercancel', function () { mouseDrag = null; applyZoom(false); });
  // The click on the photo itself must not reach the background (which closes the lightbox)
  img.addEventListener('click', function (e) { e.stopPropagation(); });

  stage.addEventListener('pointerup', pointerEnd);
  stage.addEventListener('pointercancel', pointerEnd);

  // Changing photo or closing always starts from the fitted view
  var showPlain = show;
  show = function (i) { resetZoom(false); showPlain(i); };
})();
