# Hey, I'm Hrishik 👋

**Software Engineer & ML Practitioner @ Amazon** · IEEE Published Researcher · Full-Stack Dev

I built this portfolio to be more than a resume — it's an interactive product that reflects how I actually think and build things. No templates, no page builders. Just HTML, CSS, and vanilla JS.

🔗 **[Live Site →](https://hrishikgupta.github.io/Hrishik_Portfolio/)**

---

## What's inside

A fully custom portfolio with some features I'm genuinely proud of:

- **AI Twin** — a chatbot that answers recruiter questions about me, powered by Gemini via a Cloudflare Worker (so the API key is never exposed)
- **Interactive Terminal** — type `help`, `amazon`, `jarvis`, `hire` and see what happens
- **Teaching Section** — links to my free DSA, System Design, SQL, and Apache Spark roadmaps on GitHub Pages
- **Dark/Light mode** — persists across sessions
- **Custom cursor** with lerp-based trailing ring
- **Scroll reveal animations** on every section
- **Contact form** wired to EmailJS — messages land directly in my inbox
- **Visitor counter** + resume download tracker
- Fully responsive across all screen sizes (360px → 1440px+)

---

## My work (the actual stuff)

**@ Amazon** — Catalog Lead, Hybrid Fresh Team
- Built ML clustering models (K-Means, P-Median, Gaussian) that cut store location planning from 15+ hours to under 10 minutes — **90% reduction**
- Automated merchant sync across 4 platforms — **96% less manual work**, 100% accuracy
- Built a geospatial analytics dashboard with aerial/ground-distance APIs and QGIS

**IEEE Published (2025)**
- Carbon-aware dynamic routing algorithm for urban transport
- **21.8% energy reduction**, 1.57 kg CO₂ saved per trip vs baseline
- [DOI: 10.1109/ICCPCT65132.2025.11176460](https://doi.org/10.1109/ICCPCT65132.2025.11176460)

**Project Jarvis**
- Iron Man–inspired AI assistant PWA — React/Vite, Gemini 2.5 Flash, Supabase, ElevenLabs TTS, Tavily search, Google Calendar/Gmail integration
- Installable on iOS + Android, $0 infra cost, deployed on Vercel

---

## Tech stack

```
Frontend   →  HTML5, CSS3 (modular), Vanilla JS (ES6+)
AI         →  Google Gemini 2.5 Flash via Cloudflare Worker
Email      →  EmailJS
Fonts      →  Syne + JetBrains Mono + Instrument Serif
Hosting    →  GitHub Pages
```

No frameworks. No build step. Open `index.html` and it runs.

---

## Project structure

```
portfolio/
├── index.html              ← all sections, clean semantic HTML
├── css/                    ← one file per section
│   ├── variables.css       ← design tokens (change theme here)
│   ├── base.css            ← reset + shared utilities
│   ├── responsive.css      ← all breakpoints in one place
│   └── ...
├── js/                     ← one responsibility per file
│   ├── chatbot.js          ← AI twin (calls Cloudflare Worker)
│   ├── terminal.js         ← easter egg terminal
│   ├── typed.js            ← hero typewriter effect
│   ├── tracker.js          ← visitor + download counter
│   └── ...
└── CLOUDFLARE_WORKER.js    ← deploy this to Cloudflare to proxy Gemini
```

---

## Run it locally

```bash
# Option 1 — just open it
open index.html

# Option 2 — VS Code Live Server (recommended)
# Right-click index.html → Open with Live Server
```

---

## Free learning roadmaps I built

| Roadmap | What it covers |
|---|---|
| [DSA in Java](https://hrishikgupta.github.io/dsa-roadmap/) | 50 problems, 5 phases, pattern-based |
| [System Design](https://hrishikgupta.github.io/System-Design_Roadmap/) | 40 topics, HLD + LLD |
| [SQL Mastery](https://hrishikgupta.github.io/MySQL-Learning/) | 50 real-world problems, interview-ready |
| [Apache Spark](https://hrishikgupta.github.io/Apache-Spark-Learning/) | PySpark, DataFrames, distributed processing |

All free. No paywalls. Built for people who actually want to learn.

---

## Connect

**thedevhrishikg@gmail.com** · [LinkedIn](https://www.linkedin.com/in/hrishik-gupta-26720810b/) · [GitHub](https://github.com/Hrishikgupta) · Patna, Bihar, India
