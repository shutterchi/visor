// 404: the reveal. "404" fades in and "not found" is typed, big in the middle of the page (Figma: twice the final size).
// A cursor types the two sentences, everything shrinks and moves up, the canvas grows down, the panel grows to the right,
// and the elements bounce in one by one, in a different order every time. A click, a tap or a key skips to the end.
(function () {
  var root = document.documentElement;
  if (!root.classList.contains('nf-intro') || !Element.prototype.animate) { root.classList.remove('nf-intro'); return; }
  window.nfReveal = true;

  var $ = function (id) { return document.getElementById(id); };
  var words = $('words'), top = words.parentNode, stage = $('stage'), panel = $('panel'), hint = $('hint');
  var h1 = words.querySelector('.nf__title'), num = h1.querySelector('b'), found = h1.querySelector('span'), lines = words.querySelectorAll('.nf__text > span');
  var over = false, timers = [], runs = [];
  var EASE = 'cubic-bezier(.65, 0, .2, 1)';

  var wait = function (ms) { return new Promise(function (ok) { timers.push(setTimeout(ok, ms)); }); };
  var run = function (el, frames, o) { o.fill = o.fill || 'both'; var a = el.animate(frames, o); runs.push(a); return a.finished; };

  // Typing keeps the full sentence in place, still invisible, so nothing moves while it appears.
  // Screen readers get the whole text from the start.
  var typed = [found, lines[0], lines[1]].map(function (el) {
    var text = el.textContent, on = document.createElement('span'), rest = document.createElement('span'), full = document.createElement('span');
    full.className = 'visually-hidden'; full.textContent = text;
    on.setAttribute('aria-hidden', 'true'); rest.setAttribute('aria-hidden', 'true'); rest.className = 'nf__rest'; rest.textContent = text;
    el.textContent = ''; el.appendChild(on); el.appendChild(rest); el.appendChild(full);
    return { el: el, text: text, on: on, rest: rest };
  });
  var caret = document.createElement('i'); caret.className = 'nf__caret'; caret.setAttribute('aria-hidden', 'true');

  function type(t, speed, withCaret) {
    if (withCaret) { t.el.insertBefore(caret, t.rest); caret.classList.add('is-typing'); }
    return new Promise(function (ok) {
      var i = 0;
      (function next() {
        if (over) return;
        i++; t.on.textContent = t.text.slice(0, i); t.rest.textContent = t.text.slice(i);
        if (i < t.text.length) timers.push(setTimeout(next, speed * (.65 + Math.random() * .7) * (t.text[i - 1] === ' ' ? 1.5 : 1)));
        else { caret.classList.remove('is-typing'); ok(); }
      })();
    });
  }
  var blink = function (times) { caret.style.display = 'none'; caret.offsetWidth; caret.style.display = ''; return wait(times * 1000 - 450); };   // restart, then stop while it is visible

  // A phone turned on its side skips to the end; an address bar that slides away does not
  var width = innerWidth;
  function turned() { if (Math.abs(innerWidth - width) > 60) finish(); }

  // The words in their own small size again, without any scaling
  function settle() {
    words.getAnimations().forEach(function (a) { a.cancel(); });
    words.classList.remove('is-big'); words.style.transform = ''; words.style.removeProperty('--k'); top.style.height = '';
  }

  function finish() {
    if (over) return;
    over = true; timers.forEach(clearTimeout); runs.forEach(function (a) { a.cancel(); });
    typed.forEach(function (t) { t.el.textContent = t.text; });
    ['height', 'minHeight', 'flex', 'width', 'padding', 'overflow', 'transform'].forEach(function (k) { stage.style[k] = panel.style[k] = words.style[k] = ''; });
    num.style.opacity = ''; settle();
    root.classList.remove('nf-intro', 'is-telling');
    dispatchEvent(new Event('nf-canvas'));
    removeEventListener('pointerdown', finish, true); removeEventListener('keydown', finish, true); removeEventListener('resize', turned);
  }

  function tell() {
    if (over) return;
    // Big: twice the size (less if the screen is narrow), in the middle of the page. The letters are really set at the
    // big size and only ever scaled down: Safari blurs text that stands still while it is scaled up.
    var small = words.getBoundingClientRect(), k = Math.min(2, (document.documentElement.clientWidth - 40) / small.width);
    top.style.height = top.offsetHeight + 'px';   // the big words must not push the canvas down
    words.style.setProperty('--k', k); words.classList.add('is-big');
    var r = words.getBoundingClientRect();
    var big = 'translateY(' + Math.round(innerHeight / 2 - (r.top + r.height / 2)) + 'px)', end = 'translateY(' + (small.top + small.height / 2 - r.top - r.height / 2) + 'px) scale(' + 1 / k + ')';
    words.style.transform = big; num.style.opacity = '';
    root.classList.add('is-telling');

    run(num, [{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease-out', fill: 'none' })
      .then(function () { return wait(150); })
      .then(function () { return type(typed[0], 85, false); })
      .then(function () { return wait(350); })
      .then(function () { typed[1].el.insertBefore(caret, typed[1].rest); return blink(2); })
      .then(function () { return type(typed[1], 52, true); })
      .then(function () { return blink(2); })
      .then(function () { return type(typed[2], 52, true); })
      .then(function () { return blink(2); })
      .then(function () {
        caret.remove();
        var full = stage.getBoundingClientRect().height;
        run(words, [{ transform: big + ' scale(1)' }, { transform: end }], { duration: 900, easing: EASE }).then(function () { if (!over) settle(); }, function () {});
        return wait(640).then(function () {   // the canvas follows while the words are still on their way up
          stage.classList.add('is-open'); stage.style.minHeight = '0'; stage.style.flex = 'none';
          return run(stage, [{ height: '0px' }, { height: full + 'px' }], { duration: 850, easing: EASE });
        });
      })
      .then(function () {
        dispatchEvent(new Event('nf-canvas'));
        var p = panel.getBoundingClientRect(), phone = innerWidth <= 640;
        panel.classList.add('is-open'); panel.style.overflow = 'hidden'; panel.style.height = p.height + 'px';
        return run(panel, [phone ? { width: '0px' } : { width: '0px', paddingLeft: '0px', paddingRight: '0px' }, phone ? { width: p.width + 'px' } : { width: p.width + 'px', paddingLeft: '16px', paddingRight: '16px' }], { duration: 650, easing: EASE });
      })
      .then(function () {
        var title = panel.querySelector('.panel__title'); title.classList.add('is-open');
        run(title, [{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: 'none' });
        panel.style.overflow = '';   // room for the shadows and the bounce
        var parts = Array.prototype.slice.call(panel.querySelectorAll('.part')), edge = panel.getBoundingClientRect().right;
        var seen = parts.filter(function (b) { return b.getBoundingClientRect().left < edge; }), rest = parts.filter(function (b) { return seen.indexOf(b) < 0; });
        rest.forEach(function (b) { b.classList.add('is-open'); });   // further along the phone's row
        for (var i = seen.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), x = seen[i]; seen[i] = seen[j]; seen[j] = x; }
        return Promise.all(seen.map(function (b, n) {
          return wait(200 + n * 130).then(function () {
            b.classList.add('is-open');
            return run(b, [{ transform: 'scale(0)', opacity: 0, easing: 'cubic-bezier(.2, .7, .3, 1)' }, { transform: 'scale(1.16)', opacity: 1, offset: .45, easing: 'ease-in-out' },
              { transform: 'scale(.94)', offset: .68, easing: 'ease-in-out' }, { transform: 'scale(1.03)', offset: .86, easing: 'ease-in-out' }, { transform: 'scale(1)', opacity: 1 }], { duration: 560, fill: 'none' });
          });
        }));
      })
      .then(function () { if (!over) { finish(); hint.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 }); } })
      .catch(function () {});   // skipped
  }

  num.style.opacity = 0;
  addEventListener('pointerdown', finish, true); addEventListener('keydown', finish, true); addEventListener('resize', turned);
  var fonts = document.fonts && document.fonts.load ? Promise.race([Promise.all([document.fonts.load('700 48px Catamaran'), document.fonts.load('100 48px Catamaran')]), new Promise(function (ok) { setTimeout(ok, 1500); })]) : Promise.resolve();
  fonts.then(tell, tell);
})();
