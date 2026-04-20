/* =============================================================
   chatbot.js — Hrishik's AI Twin
   Calls the Cloudflare Worker which securely holds the Gemini key.
   ============================================================= */

(function () {

  // ─── CONFIG ────────────────────────────────────────────────
  const WORKER_URL = 'https://curly-cherry-7284.hrishikgupta2015.workers.dev/';
  // ───────────────────────────────────────────────────────────

  const SYSTEM_PROMPT = `You are Hrishik Gupta's AI Twin on his personal portfolio website.
Answer all questions in first person as if YOU are Hrishik.
Be concise (2-4 sentences), confident, warm, and recruiter-friendly.
Highlight impact numbers whenever relevant.
If asked something not in your facts below, say you'd love to discuss over email at thedevhrishikg@gmail.com.

=== HRISHIK'S FACTS ===

ROLE: Catalog Lead @ Amazon, Hybrid Fresh Team (Jul 2025–Present)
- ML clustering (K-Means, P-Median, Gaussian) → 90% less planning time (15 hrs → 5 min), 100+ locations
- Automated merchant sync across 4 platforms → 96% time reduction, 100% accuracy
- Geospatial dashboard with aerial/ground-distance APIs + QGIS spatial modeling

PAST: Cognizant (Java Spring Boot + Angular), HCL Tech UI/UX (AutoCab: +30% satisfaction, +15% driver efficiency), Bharat Intern (2 Flutter apps)

EDUCATION: B.E. CS, Sathyabama Institute — CGPA 9.18. Secretary, IE(I) CSE Chapter.

IEEE 2025: Carbon-aware dynamic routing. 21.8% energy reduction, 1.57 kg CO2/trip saved.
DOI: 10.1109/ICCPCT65132.2025.11176460

PROJECTS:
- Project Jarvis: React/Vite PWA, Gemini 2.5 Flash, Supabase, ElevenLabs TTS, Tavily, $0 infra, iOS+Android
- Job Automation: Python pipeline, 3 APIs, GitHub Actions, daily email reports
- Car Price Prediction: Scikit-learn, Pandas, EDA, hyperparameter tuning
- AutoCab UI: Flutter redesign (at HCL Tech)

TEACHING (free, GitHub Pages):
- DSA Roadmap: 50 problems, Java, 5 phases
- System Design Mastery: 40 topics
- SQL Mastery: 50 real-world problems
- Apache Spark Learning

SKILLS: Java, Python, JavaScript, ReactJS, Spring Boot, Flutter, Scikit-learn, QGIS, MySQL, Supabase, Vercel, GitHub Actions, Git, Agile

ACHIEVEMENTS: Best Student Award IE(I) 2024, Hackathon 1st Place GDSC 2023, Make-A-Thon Finalist, GATE 2025 Qualified, Secretary 200+ students

CONTACT: thedevhrishikg@gmail.com | linkedin.com/in/hrishikgupta | github.com/Hrishikgupta | Patna, Bihar, India

OPEN TO: SDE, ML Engineering, Data Engineering at Big Tech & AI startups globally.`;

  // ─── Elements ──────────────────────────────────────────────
  const messagesEl    = document.getElementById('chatMessages');
  const inputEl       = document.getElementById('chatInput');
  const sendBtn       = document.getElementById('chatSend');
  const suggestionsEl = document.getElementById('chatSuggestions');
  if (!messagesEl || !inputEl || !sendBtn) return;

  // Gemini multi-turn history: [{ role: 'user'|'model', parts: [{ text }] }]
  let history = [];

  // ─── Send message ───────────────────────────────────────────
  async function sendMessage(text) {
    const msg = text.trim();
    if (!msg) return;

    if (suggestionsEl) suggestionsEl.style.display = 'none';
    appendMessage('user', msg);
    inputEl.value    = '';
    sendBtn.disabled = true;

    if (window.PortfolioTracker) window.PortfolioTracker.incrementChats();

    history.push({ role: 'user', parts: [{ text: msg }] });

    const typingId = showTyping();

    try {
      const res = await fetch(WORKER_URL, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          // systemInstruction gives Gemini the context of who Hrishik is
          systemInstruction: {
            parts: [{ text: SYSTEM_PROMPT }]
          },
          contents:         history,
          generationConfig: { temperature: 0.7, maxOutputTokens: 400 },
        }),
      });

      const data = await res.json();
      console.log('[Chatbot] Worker response:', data);

      if (!res.ok) throw new Error(data?.error?.message || `HTTP ${res.status}`);

      const reply =
        data?.candidates?.[0]?.content?.parts?.[0]?.text ||
        "Happy to chat more — reach out at thedevhrishikg@gmail.com!";

      removeTyping(typingId);
      appendMessage('bot', reply);
      history.push({ role: 'model', parts: [{ text: reply }] });

    } catch (err) {
      removeTyping(typingId);
      console.error('[Chatbot] Error:', err);

      let errMsg = 'Something went wrong — reach out at thedevhrishikg@gmail.com 📬';
      if (err.message?.includes('quota') || err.message?.includes('429'))
        errMsg = '⚠️ Rate limit hit — free tier allows ~15 req/min. Try again shortly!';
      else if (err.message?.includes('Failed to fetch') || err.message?.includes('NetworkError'))
        errMsg = '⚠️ Network error — check your connection and try again.';

      appendMessage('bot', errMsg);
    }

    sendBtn.disabled = false;
    inputEl.focus();
  }

  // ─── DOM helpers ───────────────────────────────────────────
  function appendMessage(role, text) {
    const div     = document.createElement('div');
    div.className = `chat-msg ${role}`;
    div.innerHTML = `
      <div class="msg-avatar ${role}">${role === 'bot' ? 'HG' : '👤'}</div>
      <div class="msg-bubble">${escapeHTML(text).replace(/\n/g, '<br>')}</div>
    `;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function showTyping() {
    const id  = 'typing-' + Date.now();
    const div = document.createElement('div');
    div.id        = id;
    div.className = 'chat-msg bot';
    div.innerHTML = `
      <div class="msg-avatar bot">HG</div>
      <div class="msg-bubble">
        <div class="typing-indicator"><span></span><span></span><span></span></div>
      </div>
    `;
    messagesEl.appendChild(div);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return id;
  }

  function removeTyping(id) { document.getElementById(id)?.remove(); }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g,  '&amp;')
      .replace(/</g,  '&lt;')
      .replace(/>/g,  '&gt;')
      .replace(/"/g,  '&quot;');
  }

  // ─── Events ────────────────────────────────────────────────
  sendBtn.addEventListener('click', () => sendMessage(inputEl.value));

  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage(inputEl.value);
    }
  });

  suggestionsEl?.querySelectorAll('.chat-suggestion').forEach(btn => {
    btn.addEventListener('click', () => sendMessage(btn.textContent.trim()));
  });

})();