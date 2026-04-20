/* =============================================================
   cursor.js — Custom Dual-Ring Cursor
   - Inner dot: snaps instantly to mouse
   - Outer ring: trails behind with lerp (smooth follow)
   - Expands on interactive elements
   ============================================================= */

(function () {
  const dot   = document.getElementById('cursor');
  const ring  = document.getElementById('cursor-trail');
  if (!dot || !ring) return;

  let mouseX = 0, mouseY = 0;   // current mouse position
  let trailX = 0, trailY = 0;   // ring's lagging position
  const LERP  = 0.15;            // lower = more lag (0.05–0.25)

  // Move inner dot instantly
  document.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    dot.style.left = mouseX + 'px';
    dot.style.top  = mouseY + 'px';
  });

  // Animate outer ring with requestAnimationFrame loop
  function animateRing() {
    trailX += (mouseX - trailX) * LERP;
    trailY += (mouseY - trailY) * LERP;
    ring.style.left = trailX + 'px';
    ring.style.top  = trailY + 'px';
    requestAnimationFrame(animateRing);
  }
  animateRing();

  // Expand cursor on interactive elements
  const interactiveSelectors = 'a, button, .project-card, .skill-tag, .chat-suggestion, .contact-link-item';

  document.querySelectorAll(interactiveSelectors).forEach(el => {
    el.addEventListener('mouseenter', () => {
      dot.style.width  = '20px';
      dot.style.height = '20px';
      ring.style.width  = '50px';
      ring.style.height = '50px';
    });
    el.addEventListener('mouseleave', () => {
      dot.style.width  = '12px';
      dot.style.height = '12px';
      ring.style.width  = '36px';
      ring.style.height = '36px';
    });
  });
})();
