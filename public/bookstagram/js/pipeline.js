// The step-by-step post tracker: steps, their fields, and how they move a post along.
// Each post in data/calendar.json gets a `pipeline` object:
//   { current: 'script', steps: { script: { status, data, note, ask }, ... } }
// status: 'todo' | 'draft' | 'approved'.  `ask` = a request for Claude to draft or change the step.
import { FORMATS } from './app.js';

export const STEPS = [
  {
    id: 'script', label: 'script', blurb: 'Everything you say on camera, in order, plus the title that shows in the first second.',
    fields: [
      { key: 'points', label: 'script', type: 'textarea', rows: 16, placeholder: 'Hook: the first line you say\n\nScript: the rest, in order…' },
      { key: 'line1', label: 'on-screen title, line 1 (white)', type: 'text', placeholder: 'e.g. EP. 03' },
      { key: 'line2', label: 'on-screen title, line 2 (lilac)', type: 'text', placeholder: 'e.g. TARQUIN AND THE SUMMER COURT' },
      { key: 'length', label: 'target length', type: 'select', options: { '30': 'about 30 s', '45': 'about 45 s', '60': 'about 60 s', '90': 'about 90 s' } },
    ],
    sets: 'filming',
  },
  {
    id: 'edit', label: 'raw video + edit', blurb: 'Drop your raw take here, then ask Claude to edit it with your reel-editor workflow, brand and playbook. You review in the dashboard.',
    fields: [
      { key: 'done', label: 'done from my end', type: 'checklist', items: ['filming done', 'edit done'] },
      { key: 'raw', label: 'raw video', type: 'rawvideo' },
      { key: 'review', label: 'review dashboard', type: 'reviewlink' },
      { key: 'version', label: 'approved version', type: 'text', placeholder: 'e.g. v3' },
      { key: 'checks', label: 'review checks', type: 'checklist', items: ['no clipped words or stutters', 'captions in the safe zone', 'titles pop with sound effects', 'mirroring fixed', 'ends with a short hold'] },
    ],
    sets: 'ready',
  },
  {
    id: 'caption', label: 'caption + pinned comments', blurb: 'The Instagram caption, hashtags and the two comments you pin right after posting.',
    fields: [
      { key: 'opener', label: 'first line (shows before "more")', type: 'text', placeholder: 'the line that makes them tap "more"' },
      { key: 'caption', label: 'caption', type: 'textarea', rows: 7, counter: 2200 },
      { key: 'hashtags', label: 'hashtags', type: 'text', placeholder: '#bookstagram #acotar #booktok' },
      { key: 'pin1', label: 'pinned comment 1', type: 'textarea', rows: 2, placeholder: 'post this comment first, then pin it' },
      { key: 'pin2', label: 'pinned comment 2', type: 'textarea', rows: 2, placeholder: 'a question that gets people talking' },
    ],
  },
  {
    id: 'thumbnail', label: 'thumbnail', blurb: 'The cover for your Reel, shown on your profile grid and in the calendar.',
    fields: [
      { key: 'image', label: 'cover image', type: 'thumbimg' },
      { key: 'text', label: 'cover text', type: 'text', placeholder: 'e.g. EP. 03 · TARQUIN' },
    ],
  },
  {
    id: 'postcheck', label: 'after posting', blurb: 'Your Instagram link and how it did, so the next Reel can do better.',
    fields: [
      { key: 'checks', label: 'when you post', type: 'checklist', items: ['cover picked', 'caption and hashtags pasted', 'pinned comments posted and pinned', 'shared to stories'] },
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

/** Make sure a post has a pipeline with every current step. Older pipelines (topic, research, hook, film)
 *  keep their old data in the file; it just isn't shown any more. */
export function ensurePipeline(post) {
  if (!post.pipeline) {
    const steps = Object.fromEntries(STEPS.map(s => [s.id, { status: 'todo', data: {} }]));
    const done = { ready: 2, posted: STEPS.length }[post.status] ?? 0; // edited Reels: script + edit are done
    STEPS.slice(0, done).forEach(s => (steps[s.id].status = 'approved'));
    post.pipeline = { current: STEPS[Math.min(done, STEPS.length - 1)].id, steps };
  }
  const pl = post.pipeline;
  pl.steps ||= {};
  for (const s of STEPS) {
    if (!pl.steps[s.id]) pl.steps[s.id] = { status: s.id === 'thumbnail' && post.status === 'posted' ? 'approved' : 'todo', data: {} };
    pl.steps[s.id].data ||= {};
  }
  // carry the old hook step's on-screen title into the script step
  const oldHook = pl.steps.hook?.data;
  const sc = pl.steps.script.data;
  if (oldHook && !sc.line1 && !sc.line2 && (oldHook.line1 || oldHook.line2)) { sc.line1 = oldHook.line1 || ''; sc.line2 = oldHook.line2 || ''; }
  if (post.thumb && !pl.steps.thumbnail.data.image) pl.steps.thumbnail.data.image = post.thumb;
  if (!STEP[pl.current] || pl.steps[pl.current].status === 'approved') {
    pl.current = (STEPS.find(s => pl.steps[s.id].status !== 'approved') || STEPS[STEPS.length - 1]).id;
  }
  return pl;
}

export const doneCount = post => STEPS.filter(s => post.pipeline?.steps?.[s.id]?.status === 'approved').length;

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
  const next = STEPS.find(s => pl.steps[s.id]?.status !== 'approved');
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
