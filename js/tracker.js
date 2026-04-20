/* =============================================================
   tracker.js — Visitor Counter & Resume Download Tracker
   Uses localStorage to persist lightweight engagement stats.
   In production, replace with a real analytics backend.
   ============================================================= */

(function () {
  // ── Storage Keys ────────────────────────────────────────────
  const KEYS = {
    views:   'portfolio_views',
    chats:   'portfolio_chats',
    resumes: 'portfolio_resumes',
  };

  // Seed offsets so counters look non-zero on first visit
  const SEEDS = { views: 42, chats: 7, resumes: 3 };

  // ── Read / Write Helpers ─────────────────────────────────────
  function getStats() {
    return {
      views:   parseInt(localStorage.getItem(KEYS.views)   || '0'),
      chats:   parseInt(localStorage.getItem(KEYS.chats)   || '0'),
      resumes: parseInt(localStorage.getItem(KEYS.resumes) || '0'),
    };
  }

  function saveStats(stats) {
    localStorage.setItem(KEYS.views,   stats.views);
    localStorage.setItem(KEYS.chats,   stats.chats);
    localStorage.setItem(KEYS.resumes, stats.resumes);
  }

  // ── Update DOM Counters ──────────────────────────────────────
  function updateCounters() {
    const s = getStats();
    const viewEl   = document.getElementById('viewCount');
    const chatEl   = document.getElementById('chatCount');
    const resumeEl = document.getElementById('resumeCount');

    if (viewEl)   viewEl.textContent   = (s.views   + SEEDS.views).toLocaleString();
    if (chatEl)   chatEl.textContent   = (s.chats   + SEEDS.chats).toLocaleString();
    if (resumeEl) resumeEl.textContent = (s.resumes + SEEDS.resumes).toLocaleString();
  }

  // ── Public API (used by chatbot.js & contact.js) ─────────────
  window.PortfolioTracker = {
    incrementViews() {
      const s = getStats();
      s.views++;
      saveStats(s);
      updateCounters();
    },
    incrementChats() {
      const s = getStats();
      s.chats++;
      saveStats(s);
      updateCounters();
    },
    incrementResumes() {
      const s = getStats();
      s.resumes++;
      saveStats(s);
      updateCounters();
    },
  };

  // ── Auto-increment view on load ──────────────────────────────
  window.PortfolioTracker.incrementViews();

  // ── Wire resume download button ──────────────────────────────
  const resumeBtn = document.getElementById('resumeDownloadBtn');
  if (resumeBtn) {
    resumeBtn.addEventListener('click', () => {
      window.PortfolioTracker.incrementResumes();
      // TODO: update href to point to your actual resume PDF
      resumeBtn.href = 'assets/Hrishik_Resume.pdf';
    });
  }
})();
