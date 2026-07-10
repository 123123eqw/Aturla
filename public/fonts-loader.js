/**
 * fonts-loader.js
 *
 * The Google Fonts stylesheet is initially loaded with media="print" so it
 * doesn't block first paint. This script swaps it to media="all" AFTER the
 * page has finished loading (window onload), so it never competes with LCP.
 *
 * Using window.onload (or addEventListener fallback) ensures fonts are only
 * requested after critical resources — HTML, CSS, LCP image — are done.
 */
(function () {
  function swapFonts() {
    var link = document.getElementById('zuxop-fonts-stylesheet');
    if (link) {
      link.media = 'all';
      link.removeAttribute('media');
    }
  }

  // If page already loaded (script injected late), swap immediately
  if (document.readyState === 'complete') {
    swapFonts();
  } else {
    window.addEventListener('load', swapFonts, { once: true, passive: true });
  }
})();
