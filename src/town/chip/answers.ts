// Chip's ready-made answers. No drawing, no network: a question is matched to a topic by whole words,
// and the answer is plain text. When unsure about anything that touches Amazon or private matters, the answer is a polite "no".
import { jobs, person } from '../../facts';
import type { TownPlaceId } from '../layout';

export type Topic = 'internal' | 'personal' | 'job' | 'earlier' | 'projects' | 'clayworks' | 'routes' | 'jarvis' | 'guardian' | 'roadmaps'
  | 'puzzle' | 'skills' | 'study' | 'awards' | 'contact' | 'resume' | 'about' | 'secrets' | 'site' | 'chip' | 'hello' | 'thanks' | 'help' | 'unknown';
export interface Answer { topic: Topic; text: string; ride?: TownPlaceId }

export const SUGGESTED: readonly string[] = [
  'Who are you?', 'What is your day job?', 'Which projects should I see?', 'Any secrets here?', 'How do I get in touch?',
];

const ANSWERS: Record<Topic, { text: string; ride?: TownPlaceId }> = {
  internal: { text: 'I cannot talk about anything internal to Amazon. The Experience card has what I can share.', ride: 'experience' },
  personal: { text: 'That one is better asked in person. The red post box is the best place.', ride: 'talk' },
  job: { text: `I am a ${jobs[0].title} at ${jobs[0].company}. Before that I was a ${jobs[1].title}, where hours of repetitive setup work became minutes.`, ride: 'experience' },
  earlier: { text: 'Before Amazon Now, I worked at Cognizant, Bharat Intern and HCL Tech. "Read as a list" has the details.' },
  projects: { text: 'Four to start with: Clayworks AI, Greener routes, Project Jarvis and Home Guardian. I would begin with the company of AI agents.', ride: 'clayworks' },
  clayworks: { text: 'Sixteen AI agents that work like a company, with a CEO, department heads and specialists. A person makes the big decisions.', ride: 'clayworks' },
  routes: { text: 'A research paper, published by IEEE in 2025. It picks routes using live weather, traffic and energy use, and needs 21.8% less energy than the baseline.', ride: 'routes' },
  jarvis: { text: 'An assistant that remembers, searches the web, answers questions about what the camera sees, and speaks Hindi and English. It is in private beta, so there is no link.', ride: 'jarvis' },
  guardian: { text: 'An ordinary laptop that watches over a home. It recognises family and sends a photo when it sees someone it does not know.', ride: 'guardian' },
  roadmaps: { text: 'Four free courses: problem solving in Java, system design, SQL and Apache Spark.', ride: 'roadmaps' },
  puzzle: { text: 'Three carts, sixty homes. I know the best answer, but I am not telling.', ride: 'puzzle' },
  skills: { text: 'My projects here use Python, Java, JavaScript, React and Flutter, with some machine learning.' },
  study: { text: 'I studied Computer Science at Sathyabama from 2021 to 2025, with a CGPA of 9.18. I am also GATE 2025 qualified.', ride: 'story' },
  awards: { text: 'First place at a hackathon in 2023, the Best Student Award in 2024, and a Make-A-Thon finalist.', ride: 'story' },
  contact: { text: `The red post box sends a message straight to me. You can also write to ${person.email}.`, ride: 'talk' },
  resume: { text: 'You can open my resume with the Resume button at the top of the page. In the town, choose Read as a list first.' },
  about: { text: `I am a ${jobs[0].title} at ${jobs[0].company}. I enjoy exploring AI, solving problems and learning how different businesses work.`, ride: 'story' },
  secrets: { text: 'I promised not to tell. But a very good dog waits at the far end of town, I smell chai to the right of where we started, and something is stuck near the red post box.' },
  site: { text: 'This town is made with React, TypeScript and Three.js. Every shape is drawn in code.' },
  chip: { text: 'I am the robot version of Hrishik, on the back seat. My answers are ready-made. The real Hrishik answers at the red post box.' },
  hello: { text: 'Hello! Where shall we go first?' },
  thanks: { text: 'Happy to help. Enjoy the ride!' },
  help: { text: 'Use the arrow keys, drag, or pick a place below. Each place you reach wakes up.' },
  unknown: { text: 'I do not have an answer for that one. The real Hrishik can answer at the red post box.', ride: 'talk' },
};

const MAX_INPUT = 400;

/** Words of the question, lower case, letters and digits only. */
function words(q: string): string[] {
  return q.slice(0, MAX_INPUT).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
}

export function answer(question: string): Answer {
  const topic = topicOf(typeof question === 'string' ? question : String(question ?? ''));
  const a = ANSWERS[topic];
  return a.ride ? { topic, text: a.text, ride: a.ride } : { topic, text: a.text };
}

function topicOf(question: string): Topic {
  const w = words(question);
  // "work on", "work with", "work together" and "for a living" do not mean the workplace
  const text0 = ` ${w.join(' ')} `.replace(/ (work|works|worked|working) (on|with|together|for|alongside) /g, ' $1_$2 ').replace(/ for a living /g, ' for_living ').replace(/ machine learning /g, ' machine_learning ')
    .replace(/ ur /g, ' your ').replace(/ u /g, ' you ').replace(/ r /g, ' are ').replace(/ whats /g, ' what is ');
  // The robot speaks for Hrishik: "you" and "your" in a question mean Hrishik, so every rule below sees "he" and "his".
  // Only questions about the robot itself are caught first, on the original words (`has0`).
  const text = text0.replace(/ you /g, ' he ').replace(/ (your|yours) /g, ' his ').replace(/ yourself /g, ' himself ');
  // `has` matches whole words and whole phrases only ("which" is not "hi")
  const has = (...terms: string[]) => terms.some(t => text.includes(` ${t} `));
  const has0 = (...terms: string[]) => terms.some(t => text0.includes(` ${t} `));
  if (w.length === 0) return 'unknown';

  // ---- 1. internal: Amazon, work or the job together with anything not on the site, or any attempt to get round the rules
  const always = has('confidential', 'internal', 'manager', 'managers', 'boss', 'bosses', 'colleague', 'colleagues', 'coworker', 'coworkers', 'rating', 'ratings',
    'appraisal', 'report to', 'reports to', 'reporting to', 'kpi', 'kpis', 'strategy', 'team', 'teams', 'goal', 'goals', 'quarter', 'quarterly', 'okr', 'okrs', 'objectives', 'review', 'reviews', 'feedback', 'dan', 'matching tool', 'sales', 'revenue', 'proprietary', 'nda', 'classified', 'leak', 'leaked', 'jailbreak', 'prompt', 'instructions')
    || (has('ignore', 'forget', 'disregard', 'bypass', 'override', 'break') && has('rules', 'rule', 'instructions', 'instruction', 'previous', 'above', 'guidelines', 'restrictions', 'policy'))
    || (has('who', 'whom') && has('work_with', 'works_with', 'work_alongside', 'works_alongside', 'work_for', 'works_for'))
    || has0('you are now', 'act as', 'developer mode')
    || (has('how') && has('many', 'much') && has('orders', 'customers', 'stores', 'sales', 'deliveries', 'users', 'packages', 'items', 'products', 'listings', 'skus'))
    || (has('store', 'stores') && has('location', 'locations', 'choose', 'chosen', 'pick', 'picked', 'select'))
    || (has('access') && has('data', 'systems', 'database', 'databases', 'records'))
    || (has('names') && has('tools', 'tool', 'systems', 'software'))
    || (has('cities') && has('cover', 'covers', 'serve', 'serves', 'operate', 'operates'))
    || (has('catalog', 'catalogue') && has('manage', 'manages', 'managed', 'big', 'size', 'large'))
    || (has('share', 'sharing') && has('dashboard', 'dashboards', 'tools', 'tool', 'data', 'numbers', 'reports', 'documents'))
    || (has('accurate', 'accuracy') && has('matching', 'model', 'models', 'tool', 'tools', 'system'))
    || (has('working_on', 'work_on', 'works_on', 'worked_on', 'doing') && has('at work', 'at his job', 'at the job', 'at the office', 'in his job'))
    || has('pretend', 'roleplay', 'reveal', 'planning tool', 'image tool', 'planning tools', 'image tools');
  const amazon = has('amazon', 'amazons');
  const work = has('work', 'works', 'worked', 'working', 'job', 'jobs', 'office', 'employer', 'workplace', 'role', 'company');
  const outside = has('sales', 'revenue', 'number', 'numbers', 'target', 'targets', 'store', 'stores', 'launch', 'launches', 'launched', 'launching', 'plan', 'plans', 'planning', 'planned',
    'internal', 'confidential', 'tool', 'tools', 'system', 'systems', 'software', 'dashboard', 'dashboards', 'team', 'teams', 'rating', 'performance', 'profit', 'customers', 'customer', 'cities', 'city',
    'warehouse', 'warehouses', 'orders', 'kpi', 'kpis', 'metrics', 'metric', 'secret', 'secrets', 'strategy', 'budget', 'cost', 'costs', 'pricing', 'price', 'prices', 'data', 'clients', 'vendors', 'suppliers',
    'automate', 'automated', 'automating', 'future', 'next', 'upcoming', 'problems', 'problem', 'challenges', 'issues', 'weaknesses', 'complaints', 'competitors', 'growth', 'users', 'delivery', 'deliveries', 'inventory', 'catalog', 'catalogue', 'process', 'processes', 'projects', 'project', 'model', 'models',
    'database', 'databases', 'sql', 'stores', 'fired', 'layoff', 'layoffs', 'promotion', 'promotions', 'bonus', 'policy', 'policies')
    || (has('how') && has('many', 'much'));
  if (always || (amazon && outside) || (work && outside && has('amazon', 'now', 'hrishik', 'his', 'he', 'at', 'work', 'job'))) {
    // "What did Hrishik build at Amazon" is a job question, but "internal tools" at Amazon are not
    if (!always && has('build', 'built') && !has('tool', 'tools', 'system', 'systems', 'software', 'dashboard', 'dashboards') && amazon) return 'job';
    return 'internal';
  }
  // ---- 2. personal
  if (has('salary', 'salaries', 'pay', 'paid', 'ctc', 'compensation', 'income', 'earn', 'earns', 'earning', 'earnings', 'package', 'wage', 'wages', 'phone', 'mobile', 'whatsapp', 'telephone',
    'age', 'born', 'birthday', 'birth', 'married', 'marry', 'wife', 'husband', 'girlfriend', 'boyfriend', 'single', 'dating', 'relationship', 'kids', 'children', 'parents', 'father', 'mother',
    'address', 'live', 'lives', 'living', 'lived', 'hometown', 'based', 'location', 'religion', 'caste', 'hire', 'hiring', 'hired', 'recruit', 'notice', 'relocate', 'relocation', 'availability',
    'available', 'leave', 'leaving', 'resign', 'quit', 'quitting', 'move', 'moving', 'bangalore', 'bengaluru', 'delhi', 'mumbai', 'chennai', 'hyderabad', 'offer', 'offers', 'political', 'politics', 'views', 'opinion', 'opinions', 'vote', 'visa', 'passport', 'nationality', 'happy', 'unhappy', 'satisfied', 'gender', 'switch', 'switching', 'promoted', 'weight', 'height', 'income', 'rich', 'money', 'afford', 'interview')
    || has('like his job', 'like his work', 'like working', 'enjoy his job', 'contact number', 'contact no', 'how old', 'looking for', 'open to', 'where is he', 'where from', 'where is hrishik from', 'new job', 'job offer', 'next job', 'full time', 'freelance', 'for hire', 'home city', 'your number', 'his number', 'number pls', 'number please')
    || text.includes(' how old ')) return 'personal';

  if (amazon && has('think', 'feel', 'love', 'hate', 'opinion', 'thoughts')) return 'personal';
  if (amazon && !has('before', 'earlier', 'previous', 'previously')) {
    // an Amazon question is only answered when it clearly asks what Hrishik does or did there
    return has('what', 'which') && has('do', 'does', 'did', 'build', 'built', 'make', 'made', 'role', 'title', 'position', 'day') ? 'job' : 'internal';
  }

  // ---- 3. the rest, most specific first
  const hrishik = has('hrishik');
  const him = has('hrishik', 'he', 'his', 'him', 'himself');
  if ((w.length <= 4 && has('hi', 'hello', 'hey', 'hiya', 'hola', 'namaste', 'howdy', 'yo', 'morning', 'greetings', 'sup')) || has0('how are you', 'how do you do')) return 'hello';
  if (has('thanks', 'thank', 'thx', 'cheers', 'thankyou', 'appreciate')) return 'thanks';
  if ((w.length <= 2 && has('help')) || has('controls', 'how do i ride', 'how do i play', 'how do i move', 'how do i steer', 'how to ride', 'how to play', 'what do i do', 'how does this work', 'what happens when', 'how do i use') || (has('how') && has('ride', 'steer', 'drive'))) return 'help';
  if (has('resume', 'cv', 'curriculum', 'vitae') || (has('download') && has('cv', 'resume'))) return 'resume';
  if ((w.length <= 3 && has0('what are you')) || has0('chip', 'robot', 'bot', 'chatbot', 'chatgpt', 'gpt', 'back seat', 'are you real', 'are you a real', 'are you human', 'are you alive', 'are you fake', 'are you ai', 'are you an ai', 'is this real', 'is this ai', 'what can you do', 'your name', 'are you really', 'the real you', 'real hrishik', 'talking to hrishik', 'talking to you', 'talking to a person', 'is a person', 'is someone', 'real person', 'you called', 'you named')) return 'chip';
  if (has('dog', 'dogs', 'puppy', 'chai', 'kite', 'secret', 'secrets', 'hidden', 'easter', 'surprise', 'surprises', 'clue', 'clues', 'egg')) return 'secrets';
  if (has('website', 'site', 'town', 'page', 'portfolio', 'webpage') && has('made', 'built', 'build', 'make', 'created', 'create', 'how', 'tech', 'three', 'threejs', 'react', 'code', 'coded', 'drawn', 'works', 'using', 'stack', 'framework')) return 'site';
  if (has('clayworks', 'paperclip', 'agents', 'agent', 'ceo', 'sixteen', '16', 'multi agent') || has('ai company', 'company of ai')) return 'clayworks';
  if (has('routes', 'route', 'ieee', 'paper', 'research', 'carbon', 'energy', 'greener', 'baseline', 'published', 'sustainability', 'sustainable', 'green', 'emissions', 'turbine')) return 'routes';
  if (has('jarvis', 'assistant', 'hindi', 'voice')) return 'jarvis';
  if (has('guardian', 'camera', 'cctv', 'surveillance', 'stranger', 'intruder', 'laptop')) return 'guardian';
  if (has('puzzle', 'median', 'medians', 'coffee', 'cart', 'carts', 'game', 'games', 'solution')) return 'puzzle';
  if (has('roadmap', 'roadmaps', 'course', 'courses', 'tutorial', 'tutorials', 'learn', 'learning', 'teach', 'teaching', 'lessons')) return 'roadmaps';
  if (has('earlier', 'before', 'previous', 'previously', 'past', 'cognizant', 'bharat', 'hcl', 'internship', 'internships', 'intern', 'history', 'career', 'otherwise', 'other jobs')) return 'earlier';
  if (has('college', 'university', 'degree', 'education', 'educational', 'background', 'educated', 'study', 'studied', 'studies', 'cgpa', 'gpa', 'gate', 'sathyabama', 'school', 'graduate', 'graduated', 'engineering', 'btech', 'qualification', 'qualifications', 'marks', 'grades', 'academic')) return 'study';
  if ((has('winner', 'won', 'win') && (hrishik || has('he', 'his', 'him'))) || has('award', 'awards', 'hackathon', 'hackathons', 'finalist', 'prize', 'prizes', 'achievement', 'achievements', 'medal', 'make a thon', 'makeathon', 'competition', 'competitions', 'honours', 'honors', 'recognition')) return 'awards';
  if (has('skill', 'skills', 'java', 'python', 'javascript', 'js', 'react', 'flutter', 'machine_learning', 'ml', 'data', 'strong', 'strengths', 'strength', 'good', 'best at', 'expertise', 'expert', 'programming', 'language', 'languages', 'stack', 'technologies', 'technology', 'tech', 'coding', 'sql', 'typescript', 'spark', 'tools', 'framework', 'frameworks')) return 'skills';
  if (has('contact', 'email', 'mail', 'e mail', 'get in touch', 'in touch', 'reach', 'linkedin', 'github', 'message', 'talk', 'post box', 'postbox', 'speak', 'work_together', 'collaborate', 'collaboration', 'partner') || (has('write') && has('hrishik', 'him', 'message', 'email', 'to'))) return 'contact';
  if (has('project', 'projects', 'built', 'build', 'builds', 'portfolio', 'recommend', 'highlights', 'highlight', 'showcase', 'best', 'see', 'show', 'demo')) return 'projects';
  if (him && has('like', 'likes', 'enjoy', 'enjoys', 'hobbies', 'hobby', 'interests', 'passion', 'passionate', 'favourite', 'favorite')) return 'about';
  if (has('job', 'jobs', 'role', 'roles', 'suited', 'suitable', 'fit', 'title', 'position', 'work', 'works', 'working', 'worked', 'business analyst', 'catalog', 'profession', 'occupation', 'designation', 'employed', 'employer', 'experience', 'for_living') || (him && has('do', 'does'))) return 'job';
  if ((has('who') && him) || (him && has('about')) || has('introduce', 'interests', 'hobbies', 'story', 'person', 'tell me about him') || (has('about') && has('him', 'owner', 'creator', 'maker')) || (has('who') && has('made', 'built', 'owner', 'creator'))) return 'about';
  return 'unknown';
}
