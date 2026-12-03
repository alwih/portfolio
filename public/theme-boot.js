// Applies a saved theme before first paint, so the page never flashes the other one.
try {
  var mode = localStorage.getItem('theme');
  if (mode === 'light' || mode === 'dark') document.documentElement.dataset.mode = mode;
} catch (error) {
  // Storage blocked: the OS preference applies.
}
