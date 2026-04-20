/* =============================================================
   terminal.js — Interactive Terminal Easter Egg
   Supports a set of custom commands that display info about
   Hrishik. Type "help" to see all available commands.
   ============================================================= */

(function () {
  const terminalBody     = document.getElementById('terminalBody');
  const terminalInputRow = document.getElementById('terminalInputRow');
  if (!terminalBody) return;

  // ── Command Definitions ──────────────────────────────────────
  // Each key is a command string. Value is a function → HTML string.
  // Return the special string 'CLEAR' to clear the terminal.
  const COMMANDS = {
    help: () => `
      <span class="t-success">Available commands:</span>
      <span class="t-output">  about        → Who is Hrishik?</span>
      <span class="t-output">  skills       → Full tech stack</span>
      <span class="t-output">  amazon       → Amazon impact metrics</span>
      <span class="t-output">  jarvis       → Project Jarvis breakdown</span>
      <span class="t-output">  research     → IEEE publication details</span>
      <span class="t-output">  achievements → Awards & leadership</span>
      <span class="t-output">  contact      → How to reach Hrishik</span>
      <span class="t-output">  hire         → Why you should hire him</span>
      <span class="t-output">  clear        → Clear the terminal</span>
    `,

    about: () => `
      <span class="t-highlight">Hrishik Gupta</span> — Software Engineer & ML Practitioner
      <span class="t-output">  → Currently : Catalog Lead @ Amazon, Hybrid Fresh Team</span>
      <span class="t-output">  → Education : B.E. CS, Sathyabama Institute (CGPA: 9.18)</span>
      <span class="t-output">  → Location  : Patna, Bihar, India</span>
      <span class="t-output">  → Published : IEEE Xplore (2025)</span>
      <span class="t-output">  → Builder   : AI tools, ML pipelines, automation systems</span>
    `,

    skills: () => `
      <span class="t-highlight">Tech Stack</span>
      <span class="t-output">  Languages  : Java · Python · JavaScript · C++ · Dart</span>
      <span class="t-output">  Frameworks : ReactJS · Spring Boot · Angular · Flutter</span>
      <span class="t-output">  ML         : Scikit-learn · K-Means · Gaussian · P-Median</span>
      <span class="t-output">  Databases  : MySQL · Supabase · Firebase</span>
      <span class="t-output">  Cloud      : Vercel · GitHub Actions</span>
      <span class="t-output">  Tools      : QGIS · Git · Jira · Postman · Agile</span>
    `,

    amazon: () => `
      <span class="t-highlight">Amazon Impact @ Hybrid Fresh Team</span>
      <span class="t-output">  ✓ ML clustering  → planning time ↓ 90%  (15 hrs → 5 mins)</span>
      <span class="t-output">  ✓ 100+ locations  optimized with K-Means & Gaussian models</span>
      <span class="t-output">  ✓ Merchant sync   → 96% time reduction, 100% data accuracy</span>
      <span class="t-output">  ✓ Geo dashboard   → real-time store accessibility analysis</span>
      <span class="t-output">  ✓ QGIS modeling   → supports supply chain planning decisions</span>
    `,

    jarvis: () => `
      <span class="t-highlight">Project Jarvis — Iron Man AI PWA</span>
      <span class="t-output">  Stack   : React/Vite · Gemini 2.5 Flash · Supabase · ElevenLabs</span>
      <span class="t-output">  Features:</span>
      <span class="t-output">    → Persistent AI memory via Supabase</span>
      <span class="t-output">    → Real-time web search (Tavily API)</span>
      <span class="t-output">    → Google Calendar & Gmail integration</span>
      <span class="t-output">    → Vision API for camera-based visual Q&A</span>
      <span class="t-output">    → Hindi/Hinglish voice (ElevenLabs TTS)</span>
      <span class="t-output">    → Installable PWA on iOS + Android, $0 infra cost</span>
      <span class="t-output">  GitHub  : github.com/Hrishikgupta</span>
    `,

    research: () => `
      <span class="t-highlight">IEEE Xplore Publication (2025)</span>
      <span class="t-output">  Title  : Intelligent Dynamic Routing & Carbon-Aware Optimization</span>
      <span class="t-output">  Conf   : ICCPCT 2025 · Kollam, India</span>
      <span class="t-output">  DOI    : 10.1109/ICCPCT65132.2025.11176460</span>
      <span class="t-output">  Results:</span>
      <span class="t-output">    → 21.8% reduction in energy consumption</span>
      <span class="t-output">    → 1.57 kg CO₂ saved per trip vs. baseline routing</span>
    `,

    achievements: () => `
      <span class="t-highlight">Awards & Leadership</span>
      <span class="t-output">  🏆 Best Student Award   — IE(I) Hosur Chapter (Mar 2024)</span>
      <span class="t-output">  🥇 Hackathon 1st Place  — Sathyabama GDSC (Nov 2023)</span>
      <span class="t-output">  🎯 Make-A-Thon Finalist — Intra-College Innovation (Feb 2024)</span>
      <span class="t-output">  👥 Secretary            — IE(I) CSE Chapter · 200+ students</span>
      <span class="t-output">  🎓 GATE 2025 Qualified  — Computer Science & Engineering</span>
    `,

    contact: () => `
      <span class="t-highlight">Reach Hrishik</span>
      <span class="t-output">  Email    : thedevhrishikg@gmail.com</span>
      <span class="t-output">  LinkedIn : linkedin.com/in/hrishikgupta</span>
      <span class="t-output">  GitHub   : github.com/Hrishikgupta</span>
      <span class="t-output">  Phone    : +91 77668 07730</span>
      <span class="t-output">  Location : Patna, Bihar, India</span>
    `,

    hire: () => `
      <span class="t-success">Why hire Hrishik?</span>
      <span class="t-output">  ✓ Ships real impact (90% time reduction @ Amazon)</span>
      <span class="t-output">  ✓ Full-stack: ML models → production UIs → cloud deployment</span>
      <span class="t-output">  ✓ IEEE-published researcher with applied ML experience</span>
      <span class="t-output">  ✓ Self-directed builder (Jarvis PWA, Job Automation Pipeline)</span>
      <span class="t-output">  ✓ Strong academic record (9.18 CGPA) + proven across 4 companies</span>
      <span class="t-warn">  → Run: contact to get in touch 🚀</span>
    `,

    clear: () => 'CLEAR',
  };

  // ── Render a command and its output ─────────────────────────
  function runCommand(cmd) {
    const normalized = cmd.trim().toLowerCase();
    if (!normalized) return;

    // Echo the command the user typed
    const echoEl = document.createElement('span');
    echoEl.className = 't-line';
    echoEl.innerHTML = `<span class="t-prompt">➜ hrishik</span> <span class="t-cmd">${escapeHTML(cmd)}</span>`;
    terminalBody.insertBefore(echoEl, terminalInputRow);

    // Resolve output
    const handler = COMMANDS[normalized];

    if (!handler) {
      // Unknown command
      const errEl = document.createElement('div');
      errEl.innerHTML = `<span class="t-error">bash: ${escapeHTML(cmd)}: command not found.</span>
        <span class="t-output">Type <span class="t-highlight">help</span> for available commands.</span>`;
      terminalBody.insertBefore(errEl, terminalInputRow);
    } else {
      const result = handler();

      if (result === 'CLEAR') {
        clearTerminal();
        return;
      }

      const outEl = document.createElement('div');
      outEl.innerHTML = result;
      terminalBody.insertBefore(outEl, terminalInputRow);
    }

    // Blank line after each command for readability
    const spacer = document.createElement('span');
    spacer.className = 't-line';
    spacer.innerHTML = '&nbsp;';
    terminalBody.insertBefore(spacer, terminalInputRow);

    terminalBody.scrollTop = terminalBody.scrollHeight;
  }

  // ── Clear terminal, rebuild input row ────────────────────────
  function clearTerminal() {
    terminalBody.innerHTML = '';
    rebuildInputRow();
  }

  function rebuildInputRow() {
    const row = document.createElement('div');
    row.className = 'terminal-input-row';
    row.id        = 'terminalInputRow';
    row.innerHTML = `
      <span class="t-prompt">➜ hrishik</span>&nbsp;
      <input
        type="text"
        class="terminal-input"
        id="terminalInput"
        placeholder="Type a command..."
        autocomplete="off"
        spellcheck="false"
      />
      <span class="t-cursor-blink">█</span>
    `;
    terminalBody.appendChild(row);
    wireInput();
  }

  // ── Wire up the input element ────────────────────────────────
  function wireInput() {
    const input = document.getElementById('terminalInput');
    if (!input) return;

    input.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const val = input.value;
      input.value = '';
      runCommand(val);
    });

    // Re-focus when clicking anywhere in terminal body
    terminalBody.addEventListener('click', () => input.focus());
  }

  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // ── Init ─────────────────────────────────────────────────────
  wireInput();
})();
