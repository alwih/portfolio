// Applies a saved theme before first paint, so the page never flashes the other one.
try {
  var mode = localStorage.getItem('theme');
  if (mode === 'light' || mode === 'dark') document.documentElement.dataset.mode = mode;
} catch (error) {
  // Storage blocked: the OS preference applies.
}

// The browser bar (theme-color) follows the theme in use, as the page does: a choice
// (data-mode, saved or from the toggle) wins over the OS preference. The pages list one
// theme-color per OS scheme before this script; their colours stay the only source, kept
// in data-color, and with a choice both tags take the chosen scheme's colour.
(function () {
  var root = document.documentElement;
  var tags = document.querySelectorAll('meta[name="theme-color"]');
  function syncBar() {
    var chosen = null;
    tags.forEach(function (tag) {
      if (!tag.dataset.color) tag.dataset.color = tag.content;
      if (tag.media === '(prefers-color-scheme: ' + root.dataset.mode + ')') chosen = tag.dataset.color;
    });
    tags.forEach(function (tag) {
      tag.content = chosen || tag.dataset.color;
    });
  }
  syncBar();
  new MutationObserver(syncBar).observe(root, { attributes: true, attributeFilter: ['data-mode'] });
})();
