# Hrishik Gupta — Personal Portfolio

A modern, interactive personal portfolio website built with **vanilla HTML, CSS, and JavaScript** — no frameworks, no build step, just open and run.

---

## 📁 Folder Structure

```
portfolio/
│
├── index.html                  ← Main entry point (HTML structure only)
│
├── css/                        ← CSS modules (one file per section)
│   ├── variables.css           ← Design tokens (colors, fonts, spacing)
│   ├── base.css                ← Global reset, utilities, shared animations
│   ├── navbar.css              ← Navigation bar + mobile drawer
│   ├── hero.css                ← Hero / landing section
│   ├── about.css               ← About Me section
│   ├── skills.css              ← Technical Skills section
│   ├── experience.css          ← Work Experience timeline
│   ├── projects.css            ← Project cards
│   ├── research.css            ← IEEE Research section
│   ├── achievements.css        ← Awards & Leadership section
│   ├── chatbot.css             ← AI Chat widget styles
│   ├── terminal.css            ← Terminal easter egg styles
│   ├── contact.css             ← Contact form & links
│   ├── footer.css              ← Footer
│   └── responsive.css          ← All breakpoints / mobile overrides
│
├── js/                         ← JavaScript modules (one concern per file)
│   ├── theme.js                ← Dark/light mode toggle (persists to localStorage)
│   ├── cursor.js               ← Custom dual-ring cursor with lerp trailing
│   ├── navbar.js               ← Scroll glass effect + mobile drawer logic
│   ├── typed.js                ← Typewriter cycling animation in hero
│   ├── scroll-reveal.js        ← IntersectionObserver scroll reveal animations
│   ├── tracker.js              ← Visitor counter + resume download tracking
│   ├── chatbot.js              ← Claude-powered AI chat widget
│   ├── terminal.js             ← Interactive terminal easter egg
│   └── contact.js              ← Contact form submit handler
│
└── assets/                     ← Static assets
    └── Hrishik_Gupta_Resume.pdf  ← (Add your resume PDF here)
```

---

## 🚀 How to Run Locally

**Option 1 — Direct (simplest):**
```bash
# Just open the file in your browser
open index.html         # macOS
start index.html        # Windows
xdg-open index.html     # Linux
```

**Option 2 — Live Server (recommended for development):**
```bash
# If you have VS Code, install the "Live Server" extension
# Right-click index.html → "Open with Live Server"

# Or use Python's built-in server:
python3 -m http.server 3000
# Then visit http://localhost:3000
```

> **Note:** The AI chatbot requires an internet connection to reach the Claude API.

---

## 🌐 Deployment

### Netlify (Easiest — 30 seconds)
1. Go to [netlify.com/drop](https://netlify.com/drop)
2. Drag & drop the entire `portfolio/` folder
3. Your site is live instantly with a free URL

### GitHub Pages (Free, permanent)
```bash
# 1. Create a GitHub repo (e.g. "portfolio")
# 2. Push all files to the repo
git init
git add .
git commit -m "🚀 Initial portfolio launch"
git remote add origin https://github.com/Hrishikgupta/portfolio.git
git push -u origin main

# 3. Go to repo → Settings → Pages → Source: main branch → Save
# 4. Your site will be live at: https://hrishikgupta.github.io/portfolio
```

### Vercel (Best for custom domain)
```bash
npm install -g vercel
vercel --prod
```

---

## ✏️ How to Customize

| What to change | Where to edit |
|---|---|
| Colors, fonts, spacing | `css/variables.css` |
| Personal info, links | `index.html` (each section is clearly labelled) |
| Typed phrases in hero | `js/typed.js` → `phrases` array |
| Terminal commands | `js/terminal.js` → `COMMANDS` object |
| AI Twin's knowledge | `js/chatbot.js` → `SYSTEM_PROMPT` string |
| Contact form backend | `js/contact.js` (Formspree / EmailJS instructions inside) |
| Resume PDF | Replace `assets/Hrishik_Gupta_Resume.pdf` + update `tracker.js` href |

---

## ✨ Features

| Feature | File |
|---|---|
| Dark / Light mode toggle | `theme.js` |
| Custom cursor with trailing ring | `cursor.js` |
| Typing animation (hero) | `typed.js` |
| Scroll-triggered reveal animations | `scroll-reveal.js` |
| Sticky glassmorphic navbar | `navbar.js` + `navbar.css` |
| AI Chatbot (Claude-powered) | `chatbot.js` |
| Interactive terminal easter egg | `terminal.js` |
| Visitor & resume download counter | `tracker.js` |
| Mobile responsive drawer | `navbar.js` + `responsive.css` |
| Contact form with success state | `contact.js` |

---

## 🔧 Tech Stack

- **HTML5** — semantic structure
- **CSS3** — custom properties, grid, flexbox, animations
- **Vanilla JavaScript** — ES6+ modules (no build step)
- **Claude API** — powers the AI chatbot twin
- **Google Fonts** — Syne + JetBrains Mono + Instrument Serif
