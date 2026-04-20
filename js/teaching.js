/* =============================================================
   teaching.js — Course Card Interactions
   Handles: open-in-new-tab on card click, keyboard accessibility,
   and cursor expand on hover (auto-wired for new cards).
   ============================================================= */

(function () {
  const cards = document.querySelectorAll('.course-card');
  if (!cards.length) return;

  cards.forEach(card => {
    const href = card.getAttribute('href');
    if (!href) return;

    // ── Open link on card click (whole card is clickable) ─────
    card.addEventListener('click', (e) => {
      // Don't double-fire if user clicked the anchor itself
      if (e.target.closest('a') && e.target.closest('a') !== card) return;
      window.open(href, '_blank', 'noopener,noreferrer');
    });

    // ── Keyboard accessibility: Enter / Space to open ─────────
    card.setAttribute('role', 'link');
    card.setAttribute('tabindex', '0');
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        window.open(href, '_blank', 'noopener,noreferrer');
      }
    });

    // ── Subtle tilt on mousemove (3D parallax feel) ───────────
    card.addEventListener('mousemove', (e) => {
      const rect   = card.getBoundingClientRect();
      const centerX = rect.left + rect.width  / 2;
      const centerY = rect.top  + rect.height / 2;
      const rotateX = ((e.clientY - centerY) / (rect.height / 2)) * -4;
      const rotateY = ((e.clientX - centerX) / (rect.width  / 2)) *  4;
      card.style.transform = `translateY(-10px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`;
      card.style.transformStyle = 'preserve-3d';
    });

    card.addEventListener('mouseleave', () => {
      card.style.transform = '';
      card.style.transformStyle = '';
    });
  });
})();
