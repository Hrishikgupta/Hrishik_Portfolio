/* =============================================================
   typed.js — Typewriter / Typed Text Hero Animation
   Cycles through an array of phrases with type + delete effect.
   ============================================================= */

(function () {
  const el = document.getElementById('typed-text');
  if (!el) return;

  // ── Phrases to cycle through ────────────────────────────────
  const phrases = [
    'Software Engineer @ Amazon',
    'ML Practitioner',
    'Full-Stack Developer',
    'IEEE Researcher',
    'Builder of Project Jarvis',
    'Open to Big Tech & Startups',
  ];

  // ── Timing config (ms) ──────────────────────────────────────
  const TYPE_SPEED   = 75;   // ms per character when typing
  const DELETE_SPEED = 45;   // ms per character when deleting
  const PAUSE_AFTER  = 2200; // pause (ms) after phrase is fully typed

  let phraseIndex = 0;
  let charIndex   = 0;
  let isDeleting  = false;

  function tick() {
    const phrase = phrases[phraseIndex];

    if (!isDeleting) {
      // Type one character
      el.textContent = phrase.substring(0, charIndex + 1);
      charIndex++;

      if (charIndex === phrase.length) {
        // Phrase complete → pause, then start deleting
        setTimeout(() => {
          isDeleting = true;
          tick();
        }, PAUSE_AFTER);
        return;
      }
    } else {
      // Delete one character
      el.textContent = phrase.substring(0, charIndex - 1);
      charIndex--;

      if (charIndex === 0) {
        // All deleted → move to next phrase
        isDeleting  = false;
        phraseIndex = (phraseIndex + 1) % phrases.length;
      }
    }

    setTimeout(tick, isDeleting ? DELETE_SPEED : TYPE_SPEED);
  }

  tick();
})();
