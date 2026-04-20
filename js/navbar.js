/* =============================================================
   navbar.js — Navbar Scroll Effect & Mobile Drawer
   ============================================================= */

(function () {
  const navbar  = document.getElementById('navbar');
  const hamburger     = document.getElementById('hamburger');
  const mobileNav     = document.getElementById('mobileNav');
  const mobileOverlay = document.getElementById('mobileOverlay');

  // ── Scroll: add glass blur when user scrolls down ──────────
  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 20);
  });

  // ── Mobile Drawer ───────────────────────────────────────────
  function openMobileNav() {
    mobileNav.classList.add('open');
    mobileOverlay.classList.add('open');
  }

  function closeMobileNav() {
    mobileNav.classList.remove('open');
    mobileOverlay.classList.remove('open');
  }

  hamburger.addEventListener('click', openMobileNav);
  mobileOverlay.addEventListener('click', closeMobileNav);

  // Close drawer when any nav link inside it is clicked
  mobileNav.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', closeMobileNav);
  });

  // ── Active Link Highlight on Scroll ────────────────────────
  const sections  = document.querySelectorAll('section[id]');
  const navLinks  = document.querySelectorAll('.nav-links a');

  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      navLinks.forEach(a => (a.style.color = ''));
      const active = document.querySelector(`.nav-links a[href="#${entry.target.id}"]`);
      if (active) active.style.color = 'var(--text)';
    });
  }, { threshold: 0.4 });

  sections.forEach(s => sectionObserver.observe(s));
})();
