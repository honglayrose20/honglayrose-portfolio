// The step-by-step post tracker: steps, their fields, and how they move a post along.
// Each post in data/calendar.json gets a `pipeline` object:
//   { current: 'hook', steps: { topic: { status, data, note, ask }, ... } }
// status: 'todo' | 'draft' | 'approved'.  `ask` = a request for Claude to draft or change the step.
import { FORMATS } from './app.js';

export const STEPS = [
  {
    id: 'topic', label: 'topic', blurb: 'What this Reel is about, and the one thing it says.',
    fields: [
      { key: 'book', label: 'book or series', type: 'text', from: 'book', placeholder: 'e.g. A Court of Silver Flames' },
      { key: 'format', label: 'format', type: 'select', from: 'format', get options() { return FORMATS; } }, // getter: app.js loads after this file
      { key: 'angle', label: 'the one thing this Reel says', type: 'textarea', placeholder: 'e.g. Nesta is the most misunderstood character in the series' },
      { key: 'audience', label: 'who is it for?', type: 'text', placeholder: 'e.g. people who finished ACOWAR and are unsure about ACOSF' },
      { key: 'spoilers', label: 'spoiler level', type: 'select', options: { none: 'no spoilers', light: 'light spoilers', full: 'full spoilers' } },
    ],
    sets: 'planned',
  },
  {
    id: 'research', label: 'research', blurb: 'Facts, quotes and talking points worth checking before you film.',
    fields: [
      { key: 'facts', label: 'key facts', type: 'textarea', rows: 5, placeholder: 'author, year, page count, series order, ratings…' },
      { key: 'quotes', label: 'quotes or moments to mention', type: 'textarea', rows: 4 },
      { key: 'comments', label: 'what people say about it', type: 'textarea', rows: 3, placeholder: 'common opinions, debates, hot takes to reply to' },
      { key: 'factcheck', label: 'fact check', type: 'checklist', items: ['names spelled right', 'series order right', 'spoilers match the spoiler level'] },
    ],
  },
  {
    id: 'hook', label: 'hook', blurb: 'The first line you say and the title on screen from frame 1.',
    fields: [
      { key: 'options', label: 'hook ideas (one per line)', type: 'lines', rows: 5, placeholder: 'I finally understand why everyone hates Tamlin\nthe book that ruined every other fantasy for me' },
      { key: 'chosen', label: 'pick one', type: 'choice', source: 'options' },
      { key: 'line1', label: 'on-screen title, line 1 (white)', type: 'text', placeholder: 'NESTA IS' },
      { key: 'line2', label: 'on-screen title, line 2 (lilac)', type: 'text', placeholder: 'MISUNDERSTOOD' },
    ],
  },
  {
    id: 'script', label: 'talking points', blurb: 'What to say, in order. Not a word-for-word script.',
    fields: [
      { key: 'points', label: 'talking points (one per line)', type: 'lines', rows: 7, placeholder: 'hook\n#1. …\n#2. …\nsave this list\ncomment KEYWORD' },
      { key: 'sections', label: 'section titles on screen', type: 'lines', rows: 3, placeholder: '#1. THE PLOT\n#2. THE ROMANCE' },
      { key: 'cta', label: 'comment keyword', type: 'text', placeholder: 'e.g. TBR' },
      { key: 'length', label: 'target length', type: 'select', options: { '30': 'about 30 s', '45': 'about 45 s', '60': 'about 60 s', '90': 'about 90 s' } },
    ],
    sets: 'filming',
  },
  {
    id: 'film', label: 'film', blurb: 'One seated take in your lamp-lit room.',
    fields: [
      { key: 'setup', label: 'before you press record', type: 'checklist', items: ['lamp on, curtains soft', 'mic clipped and on', 'book (or Kindle cover) in reach', 'phone at eye level, vertical', 'say the hook in the first second'] },
      { key: 'footage', label: 'footage file', type: 'text', placeholder: 'e.g. Raw Footage/Dec20.MOV (or the file in Downloads)' },
      { key: 'filmed', label: 'filmed on', type: 'date' },
    ],
    sets: 'editing',
  },
  {
    id: 'edit', label: 'clips + edit', blurb: 'Claude edits with your reel-editor workflow. You review in the dashboard.',
    fields: [
      { key: 'workDir', label: 'edit folder', type: 'text', from: 'workDir', placeholder: 'e.g. Work/dec20' },
      { key: 'review', label: 'review dashboard', type: 'reviewlink' },
      { key: 'version', label: 'approved version', type: 'text', placeholder: 'e.g. v3' },
      { key: 'checks', label: 'review checks', type: 'checklist', items: ['no clipped words or stutters', 'captions in the safe zone', 'titles pop with sound effects', 'mirroring fixed', 'ends with a short hold'] },
    ],
    sets: 'ready',
  },
  {
    id: 'caption', label: 'caption', blurb: 'The Instagram caption, hashtags and the comment keyword.',
    fields: [
      { key: 'opener', label: 'first line (shows before "more")', type: 'text', placeholder: 'the line that makes them tap "more"' },
      { key: 'caption', label: 'caption', type: 'textarea', rows: 7, counter: 2200 },
      { key: 'hashtags', label: 'hashtags', type: 'text', placeholder: '#bookstagram #acotar #booktok' },
    ],
  },
  {
    id: 'postcheck', label: 'post-check', blurb: 'Last look before it goes live.',
    fields: [
      { key: 'checks', label: 'before posting', type: 'checklist', items: ['cover frame picked', 'caption pasted', 'hashtags added', 'keyword reply ready for comments', 'shared to stories'] },
      { key: 'postedOn', label: 'posted on', type: 'date' },
      { key: 'link', label: 'instagram link', type: 'text', placeholder: 'https://www.instagram.com/reel/…' },
      { key: 'metrics', label: 'analytics: the numbers', type: 'textarea', rows: 4, placeholder: 'reach, views, saves, shares, comments, new follows, watch time, avg. watch %…' },
      { key: 'strategy', label: 'strategy: what worked and what to change next time', type: 'textarea', rows: 4, placeholder: 'e.g. the hook in the first 2 s held people; the CTA got 3x comments; try a shorter cut next time' },
      { key: 'shots', label: 'analytics screenshots', type: 'shots' },
    ],
    sets: 'posted',
  },
];
export const STEP = Object.fromEntries(STEPS.map(s => [s.id, s]));

// statuses in the order a post moves through them
const ORDER = ['idea', 'planned', 'filming', 'editing', 'ready', 'posted'];

/** Make sure a post has a pipeline. Older posts that were already edited start at "caption". */
export function ensurePipeline(post) {
  if (post.pipeline) return post.pipeline;
  const steps = Object.fromEntries(STEPS.map(s => [s.id, { status: 'todo', data: {} }]));
  const done = { ready: 6, posted: 8 }[post.status] ?? 0; // edited Reels: topic..edit are done
  STEPS.slice(0, done).forEach(s => (steps[s.id].status = 'approved'));
  if (post.workDir) steps.edit.data.workDir = post.workDir;
  post.pipeline = { current: STEPS[Math.min(done, STEPS.length - 1)].id, steps };
  return post.pipeline;
}

export const doneCount = post => STEPS.filter(s => post.pipeline?.steps[s.id]?.status === 'approved').length;

/** Approve a step: mark it, move `current` on, and move the post's calendar status forward. */
export function approve(post, stepId) {
  const pl = ensurePipeline(post);
  const st = pl.steps[stepId];
  st.status = 'approved';
  st.approvedOn = new Date().toISOString().slice(0, 10);
  delete st.ask;
  const def = STEP[stepId];
  if (def.sets && ORDER.indexOf(def.sets) > ORDER.indexOf(post.status)) post.status = def.sets;
  if (stepId === 'postcheck' && st.data.postedOn) post.date = st.data.postedOn;
  const next = STEPS.find(s => pl.steps[s.id].status !== 'approved');
  pl.current = next ? next.id : stepId;
  return next?.id ?? null;
}

/** Re-open an approved step for changes. */
export function reopen(post, stepId) {
  const pl = ensurePipeline(post);
  pl.steps[stepId].status = 'draft';
  delete pl.steps[stepId].approvedOn;
  pl.current = stepId;
}
