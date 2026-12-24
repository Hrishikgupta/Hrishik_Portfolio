// The only source of public facts about Hrishik. Every screen reads from here.
// Do not add facts, numbers or claims. Wording changes need the owner's approval.

export type PlaceId =
  | 'experience' | 'clayworks' | 'routes' | 'jarvis' | 'guardian'
  | 'roadmaps' | 'puzzle' | 'story' | 'talk';

export interface Link { label: string; href: string }
export interface Place {
  id: PlaceId;
  name: string;
  question: string;
  story: string[];
  result: string;
  badge?: string;
  builtWith?: string[];
  links: Link[];
}
export interface Job { title: string; company: string; dates: string; points: string[] }

export const person = {
  name: 'Hrishik Gupta',
  line: 'I find the slow, repetitive part of a problem and build something that removes it.',
  proof: [
    { big: 'Business Analyst', small: 'Amazon Now' },
    { big: 'Published by IEEE', small: '21.8% less energy than the baseline' },
    { big: 'Built a company', small: 'of 16 AI agents' },
  ],
  email: 'thedevhrishikg@gmail.com',
  github: 'https://github.com/Hrishikgupta',
  linkedin: 'https://www.linkedin.com/in/hrishik-gupta-26720810b/',
} as const;

// The resume, as approved: the file in public/, linked from the top bar. It opens in a new tab.
export const resumeUrl: string = import.meta.env.BASE_URL + 'Hrishik_Resume.pdf';

export const jobs: Job[] = [
  { title: 'Business Analyst', company: 'Amazon Now', dates: 'Dec 2026 to present', points: [] },
  {
    title: 'Catalog Lead', company: 'Amazon Now', dates: 'Jul 2025 to Dec 2026',
    points: [
      'Built a planning tool that uses maps and machine learning to compare possible locations.',
      'Built a product matching tool that compares options and shows how confident it is in each match.',
      'Built an AI image tool that turns ordinary photos into clean product images without changing the product.',
      'Built dashboards and reports that show teams what needs fixing.',
      'Wrote guides so teammates could use the tools without help.',
    ],
  },
  {
    title: 'Programmer Analyst Trainee', company: 'Cognizant', dates: 'May 2025 to Jun 2025',
    points: ['Worked on enterprise web development with Java Spring Boot and Angular.'],
  },
  {
    title: 'App Development Intern', company: 'Bharat Intern', dates: 'Nov 2023 to Dec 2023',
    points: ['Built two Flutter apps: a weather forecast and a to-do list.'],
  },
  {
    title: 'Project Intern, UI/UX', company: 'HCL Tech', dates: 'Jul 2023 to Nov 2023',
    points: ['Redesigned the navigation of AutoCab, a ride booking app.'],
  },
];

export const places: Place[] = [
  {
    id: 'experience', name: 'Experience',
    question: 'What happens when hours become minutes?',
    story: [], // the list shows `jobs` here
    result: 'Hours of repetitive setup work became minutes.',
    links: [],
  },
  {
    id: 'clayworks', name: 'Clayworks AI',
    question: 'Can AI agents work like a real company, with a person still deciding?',
    story: [
      'A company run by sixteen AI agents, with a CEO, department heads and specialists.',
      'It is set up on the open-source Paperclip platform and was built with AI coding tools. I added a dashboard, a shared notebook so agents build on each other\'s work, and approval rules so spending, publishing and access wait for a person.',
    ],
    result: '16 agents finish research projects; a person makes the big decisions.',
    badge: 'Personal project, runs on my own computer',
    links: [],
  },
  {
    id: 'routes', name: 'Greener routes',
    question: 'What if a route was chosen for its carbon, not only its speed?',
    story: [
      'That question became my research paper, published by IEEE in 2025. It picks routes using live weather, traffic and energy use.',
      'Compared with the baseline, it saved 1.57 kg of CO₂ per trip.',
    ],
    result: '21.8% less energy than the baseline route.',
    links: [{ label: 'Read the paper', href: 'https://doi.org/10.1109/ICCPCT65132.2025.11176460' }],
  },
  {
    id: 'jarvis', name: 'Project Jarvis',
    question: 'Can one assistant remember, see, speak and help run my day?',
    story: [
      'I wanted an assistant that actually remembers me, so I built one. It searches the web, answers questions about what the camera sees, and helps with my calendar and email.',
    ],
    result: 'One assistant I really use, in Hindi and English.',
    badge: 'Private beta',
    builtWith: ['React', 'Vite', 'Supabase', 'Gemini'],
    links: [],
  },
  {
    id: 'guardian', name: 'Home Guardian',
    question: 'Can an ordinary laptop watch over a home?',
    story: ['It spots a person, recognises family, and sends an alert when it sees someone it does not know.'],
    result: 'A photo on my phone when a stranger turns up.',
    links: [],
  },
  {
    id: 'puzzle', name: 'Coffee puzzle',
    question: 'Where would you put three coffee carts?',
    story: ['Sixty homes, three carts. Place them so that everyone walks less, then see how close you came to the best answer.'],
    result: 'Your answer next to the best possible one.',
    links: [],
  },
  {
    id: 'roadmaps', name: 'Free roadmaps',
    question: 'What if learning had a clear path?',
    story: ['I like explaining things, so I made four free, hands-on courses.'],
    result: 'Four free courses, open to anyone.',
    links: [
      { label: 'Problem solving in Java', href: 'https://hrishikgupta.github.io/dsa-roadmap/' },
      { label: 'System design', href: 'https://hrishikgupta.github.io/System-Design_Roadmap/' },
      { label: 'SQL', href: 'https://hrishikgupta.github.io/MySQL-Learning/' },
      { label: 'Apache Spark', href: 'https://hrishikgupta.github.io/Apache-Spark-Learning/' },
    ],
  },
  {
    id: 'story', name: 'My story',
    question: 'So, who built this town?',
    story: [
      'Hi, I am Hrishik. I enjoy exploring AI and finding practical ways to put it to work.',
      'I like solving problems, and I am always curious about how different businesses work and what makes them succeed.',
    ],
    result: 'Hackathon winner, 9.18 CGPA, still asking questions.',
    links: [],
  },
  {
    id: 'talk', name: "Let's talk",
    question: 'Have a problem worth understanding?',
    story: ['I would be glad to hear about it.'],
    result: 'A message straight to my inbox.',
    links: [
      { label: 'GitHub', href: 'https://github.com/Hrishikgupta' },
      { label: 'LinkedIn', href: 'https://www.linkedin.com/in/hrishik-gupta-26720810b/' },
    ],
  },
];

export const milestones: string[] = [
  'B.E. Computer Science, Sathyabama, 2021 to 2025, CGPA 9.18',
  'GATE 2025 qualified, Computer Science',
  'Best Student Award, Institution of Engineers (India), Hosur chapter, March 2024',
  'Make-A-Thon finalist, February 2024',
  'Hackathon first place, Google Developer Student Club, Sathyabama, November 2023',
  'Secretary of the IE(I) Computer Science student chapter, running workshops and events',
  "Volunteer, Codefest '24, IIT (BHU)",
];

export const moreProjects = [
  { name: 'Job Automation Pipeline', text: 'An independent project that finds, scores and emails job listings every day, with a small dashboard.', tools: 'Python, React, GitHub Actions' },
  { name: 'Car Price Prediction', text: 'A machine learning model, with a simple web app, that estimates the price of a used car.', tools: 'Python, Scikit-learn, Streamlit' },
  { name: 'AutoCab', text: 'New navigation and profile screens for a ride booking app, made during my internship at HCL Tech.', tools: 'Flutter' },
  { name: 'Weather Forecast', text: 'A mobile app that shows the current weather for a chosen place.', tools: 'Flutter' },
  { name: 'To-do List', text: 'A mobile app for adding, editing and clearing tasks, which stay saved on the phone.', tools: 'Flutter' },
  { name: 'Quiz App', text: 'A true or false quiz app with topics from science to sports.', tools: 'Flutter' },
  { name: 'Scholar Buddy', text: 'A website idea that helps students in a new city find everyday services, such as meals.', tools: 'HTML, CSS, JavaScript' },
  { name: 'Java Problem Solving', text: 'My solutions to data structure and algorithm problems, from the basics upwards.', tools: 'Java' },
];

export const puzzleText = {
  speed: 'Walking one block takes 1.25 minutes.',
  explain: [
    'The computer tries all 82,160 ways to place three carts, so its answer really is the best.',
    'Mathematicians call this the p-median problem.',
  ],
  label: 'Made-up town, made-up data.',
} as const;
