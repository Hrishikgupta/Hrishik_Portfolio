/* =============================================================
   scroll-reveal.js — Scroll-triggered Reveal Animations
   Uses IntersectionObserver to add .visible to .reveal elements
   and to animate timeline items from the left.
   ============================================================= */

(function () {
  // ── Generic Reveal (.reveal → .reveal.visible) ──────────────
  const revealObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
        }
      });
    },
    { threshold: 0.12 }
  );

  document.querySelectorAll('.reveal').forEach(el => {
    revealObserver.observe(el);
  });

  // ── Timeline Items (staggered slide-in) ─────────────────────
  // Each item slides in from the left with a slight stagger delay
  const timelineObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry, index) => {
        if (entry.isIntersecting) {
          // Stagger each item by 120ms
          setTimeout(() => {
            entry.target.classList.add('visible');
          }, index * 120);
        }
      });
    },
    { threshold: 0.1 }
  );

  document.querySelectorAll('.timeline-item').forEach(el => {
    timelineObserver.observe(el);
  });
})();
