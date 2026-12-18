// Photo lightbox: a full-page overlay with the large photo on top and the
// section's other photos in a strip below.
(function () {
  var sections = document.querySelectorAll('[data-photos]');
  if (!sections.length) return;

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
    '<div class="lb__stage"><img class="lb__img" alt=""></div>' +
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
    };
    next.src = p.src;
    img.alt = title + ', photo ' + (index + 1) + ' of ' + photos.length;
    count.textContent = (index + 1) + ' / ' + photos.length;
    strip.querySelectorAll('.lb__thumb').forEach(function (t, ti) {
      t.setAttribute('aria-current', ti === index ? 'true' : 'false');
    });
    var active = strip.children[index];
    if (active) {
      var left = active.offsetLeft - (strip.clientWidth - active.offsetWidth) / 2;
      strip.scrollTo({ left: left, behavior: isOpen ? 'smooth' : 'auto' });
    }
    // Warm up the neighbours so arrow presses feel instant
    [index + 1, index - 1].forEach(function (n) {
      var q = photos[(n + photos.length) % photos.length];
      if (q) (new Image()).src = q.src;
    });
  }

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
    requestAnimationFrame(updateScrollButtons);
    backBtn.focus({ preventScroll: true });
  }

  function close(fromPopState) {
    if (!isOpen) return;
    if (!fromPopState && viaHistory) { history.back(); return; } // popstate finishes the job
    isOpen = false;
    viaHistory = false;
    lb.classList.remove('is-open');
    lb.setAttribute('aria-hidden', 'true');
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
  lb.addEventListener('click', function (e) {
    if (e.target === lb || e.target === stage || e.target.classList.contains('lb__bar') || e.target.classList.contains('lb__strip-wrap')) close(false);
  });

  // ---- Keyboard ----
  document.addEventListener('keydown', function (e) {
    if (!isOpen) return;
    if (e.key === 'Escape') { e.preventDefault(); close(false); }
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
  prevScroll.addEventListener('click', function () { strip.scrollBy({ left: -strip.clientWidth * 0.8, behavior: 'smooth' }); });
  nextScroll.addEventListener('click', function () { strip.scrollBy({ left: strip.clientWidth * 0.8, behavior: 'smooth' }); });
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
  lb.addEventListener('wheel', function (e) { if (!strip.contains(e.target)) e.preventDefault(); }, { passive: false });
  lb.addEventListener('touchmove', function (e) { if (!strip.contains(e.target)) e.preventDefault(); }, { passive: false });

  // ---- Swipe on the big photo (touch) ----
  var startX = null, startY = 0;
  stage.addEventListener('touchstart', function (e) {
    if (e.touches.length !== 1) { startX = null; return; }
    startX = e.touches[0].clientX; startY = e.touches[0].clientY;
  }, { passive: true });
  stage.addEventListener('touchend', function (e) {
    if (startX === null) return;
    var dx = e.changedTouches[0].clientX - startX;
    var dy = e.changedTouches[0].clientY - startY;
    startX = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) show(index + (dx < 0 ? 1 : -1));
  });
})();
