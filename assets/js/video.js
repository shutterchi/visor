// Video page: thumbnails turn into the YouTube player when clicked.
// Nothing from YouTube's player loads until someone presses play (youtube-nocookie player).
(function () {
  var frames = document.querySelectorAll('.video__frame');

  // Use the sharp thumbnail when the video has one, otherwise the 4:3 one
  frames.forEach(function (frame) {
    var img = frame.querySelector('img');
    var fallback = function () {
      if (img.dataset.fallback) return;
      img.dataset.fallback = '1';
      img.classList.add('is-letterboxed');
      img.src = 'https://i.ytimg.com/vi/' + frame.dataset.id + '/hqdefault.jpg';
    };
    img.addEventListener('error', fallback);
    img.addEventListener('load', function () { if (img.naturalWidth <= 120) fallback(); });
    if (img.complete && img.naturalWidth && img.naturalWidth <= 120) fallback();
  });

  var current = null;
  function stop(frame) {
    var iframe = frame.querySelector('iframe');
    if (iframe) iframe.remove();
    frame.classList.remove('is-playing');
    frame.querySelector('.video__btn').hidden = false;
  }
  frames.forEach(function (frame) {
    var btn = frame.querySelector('.video__btn');
    btn.addEventListener('click', function () {
      if (current && current !== frame) stop(current);   // only one video plays at a time
      var iframe = document.createElement('iframe');
      iframe.src = 'https://www.youtube-nocookie.com/embed/' + frame.dataset.id + '?autoplay=1&rel=0&playsinline=1';
      iframe.title = btn.getAttribute('aria-label').replace(/^Play video: /, '');
      iframe.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
      iframe.allowFullscreen = true;
      btn.hidden = true;
      frame.classList.add('is-playing');
      frame.appendChild(iframe);
      iframe.focus();
      current = frame;
    });
  });
})();
