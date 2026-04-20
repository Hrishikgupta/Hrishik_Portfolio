/* =============================================================
   theme.js — Dark / Light Mode Toggle
   Persists user preference to localStorage.
   ============================================================= */

(function () {
  const STORAGE_KEY = 'portfolio-theme';
  const root = document.documentElement;

  // Apply saved theme on page load (before paint to avoid flash)
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved) root.setAttribute('data-theme', saved);

  // Wire up the toggle button
  const toggle = document.getElementById('themeToggle');
  if (!toggle) return;

  toggle.addEventListener('click', () => {
    const current = root.getAttribute('data-theme');
    const next    = current === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    localStorage.setItem(STORAGE_KEY, next);
  });
})();
