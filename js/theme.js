// Applies the saved theme before the first paint (loaded as a plain script in <head>).
(() => {
  let theme = 'dark';
  try { theme = JSON.parse(localStorage.getItem('soldapro.theme')) || 'dark'; } catch { /* storage blocked */ }
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = theme === 'light' ? '#f4f6fa' : '#0f1724';
})();
