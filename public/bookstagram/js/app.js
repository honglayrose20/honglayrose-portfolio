// cozy creator studio — app shell: data, routing, dialogs
import * as home from './pages/home.js';
import * as calendar from './pages/calendar.js';
import * as brand from './pages/brand.js';
import * as soon from './pages/soon.js';
import * as production from './pages/production.js';
import * as post from './pages/post.js';
import * as broll from './pages/broll.js';
import * as analytics from './pages/analytics.js';

const pages = { home, calendar, brand, production, post, broll, analytics };
const soonPages = {
  hooks: ['hooks', 'vault', 'Viral bookstagram and booktok hooks, saved as fill-in-the-blank templates and grouped by type.'],
  trends: ['weekly', 'trends', 'A fresh trend report every week, with your bookish version of each trend.'],
  team: ['your', 'team', 'Your planner, copywriter and editor agents, each with their own sticker.'],
};

export const store = { studio: {}, calendar: { posts: [] }, brand: {}, broll: { folders: [], clips: [] }, online: false, site: null };
// view-only copy (published to the web): data/site.json has { static: true }
export const isStatic = () => !!store.site?.static;
// the password-protected web copy (built --private) can save edits online
export const canEditWeb = () => isStatic() && !!store.site?.edit;
/** URL for a file under the project folder, e.g. 'B-roll/clips/x.mp4'. */
export const fileUrl = p => (isStatic() ? 'files/' : '/') + String(p).split('/').map(encodeURIComponent).join('/');

// ---------- helpers ----------
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const uid = () => (crypto.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2)).slice(0, 12);

const TZ = 'Asia/Manila';
export const todayKey = () => new Intl.DateTimeFormat('sv-SE', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
export const parseDay = k => new Date(k + 'T12:00:00');
export const dayKey = d => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
export const addDays = (k, n) => { const d = parseDay(k); d.setDate(d.getDate() + n); return dayKey(d); };
export const weekStart = k => { const d = parseDay(k); return addDays(k, -((d.getDay() + 6) % 7)); };
export const fmt = (k, opts) => new Intl.DateTimeFormat('en-US', opts).format(parseDay(k));
export const ordinal = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');

export const STATUSES = {
  idea: 'idea', planned: 'planned', filming: 'to film', editing: 'editing', ready: 'ready', posted: 'posted',
};
export const FORMATS = {
  review: 'review', 'who-should-read': 'who should read', spoilers: 'spoilers', recap: 'recap', series: 'series episode',
  comparison: 'comparison', opinion: 'opinion / hot take', lessons: 'lessons', haul: 'book haul', challenge: 'challenge',
  tips: 'reading tips', carousel: 'carousel', other: 'other',
};
export const statusPill = s => `<span class="status s-${esc(s)}">${esc(STATUSES[s] ?? s)}</span>`;

// ---------- data ----------
async function getJSON(url, fallback) {
  try {
    const r = await fetch(url, { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    return await r.json();
  } catch { return fallback; }
}
export async function save(name) {
  if (canEditWeb()) {
    try {
      const r = await fetch('/api/bookstagram/save/' + name, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ base: store.site.builtAt, data: store[name] }),
      });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.status);
      return true;
    } catch (e) { toast('Could not save online: ' + e.message); return false; }
  }
  if (isStatic()) { toast('this is a view-only copy'); return false; }
  if (!store.online) { toast('Not saved: start the studio server first'); return false; }
  try {
    const r = await fetch('/api/save/' + name, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(store[name]),
    });
    if (!r.ok) throw new Error((await r.json()).error);
    return true;
  } catch (e) { toast('Could not save: ' + e.message); return false; }
}
export const saveCalendar = () => { store.calendar.updated = todayKey(); return save('calendar'); };

// ---------- toast + dialog ----------
let toastTimer;
export function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 2800);
}
const dialog = $('#dialog');
export function openDialog(html, onMount) {
  $('#dialog-body').innerHTML = html;
  dialog.showModal();
  onMount?.($('#dialog-body'));
}
export const closeDialog = () => dialog.close();
dialog.addEventListener('click', e => { if (e.target === dialog || e.target.closest('[data-close]')) dialog.close(); });

// ---------- routing ----------
export function route() {
  const [name = 'home', ...rest] = location.hash.slice(1).split('/');
  const arg = decodeURIComponent(rest.join('/'));
  const tab = name === 'post' ? 'production' : name || 'home';
  $$('.tabs a').forEach(a => a.dataset.tab === tab ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  // fresh <main> each time so page listeners never pile up
  const old = $('#page'); const root = old.cloneNode(false); old.replaceWith(root);
  const banner = canEditWeb()
    ? `<p class="banner soft">editing on the web · saved online, protected by your password · <button type="button" class="linkbtn" data-export-edits>send edits to my computer</button></p>`
    : isStatic()
    ? `<p class="banner soft">view-only copy · last published ${esc(fmt(store.site.published, { month: 'long', day: 'numeric', year: 'numeric' }))}</p>`
    : store.online ? '' : `<p class="banner">You're viewing a read-only copy. To save changes, start the studio: double-click <code>Studio/Start Studio.command</code>, then open http://localhost:4321</p>`;
  if (pages[name]) {
    root.innerHTML = banner + pages[name].render(arg);
    pages[name].mount?.(root, arg);
  } else if (soonPages[name]) {
    root.innerHTML = banner + soon.render(...soonPages[name]);
  } else {
    location.hash = 'home'; return;
  }
  document.title = (tab === 'home' ? '' : tab + ' · ') + 'cozy creator studio';
}
export const rerender = () => { const y = scrollY; route(); scrollTo(0, y); };

async function boot() {
  store.online = location.protocol.startsWith('http') && !!(await getJSON('/api/ping', null))?.ok;
  if (!store.online) store.site = await getJSON('data/site.json', null);
  document.body.classList.toggle('readonly', isStatic() && !canEditWeb());
  [store.studio, store.calendar, store.brand, store.broll] = await Promise.all([
    getJSON('data/studio.json', {}),
    getJSON('data/calendar.json', { posts: [] }),
    getJSON(isStatic() ? 'files/Brand/brand.json' : '../Brand/brand.json', {}),
    getJSON('data/broll.json', { folders: [], clips: [] }),
  ]);
  if (canEditWeb()) { // edits saved on the web win, but only if they were made on this published build
    for (const name of ['calendar', 'studio']) {
      const w = await getJSON('/api/bookstagram/data/' + name, null);
      if (w?.data && w.base === store.site.builtAt) store[name] = w.data;
    }
  }
  store.calendar.posts ??= [];
  // analytics: local studio always; the web copy only when it was built --private (behind the password gate)
  store.analytics = (!isStatic() || store.site?.private) ? await getJSON('data/analytics.json', null) : null;
  addEventListener('hashchange', () => { route(); scrollTo(0, 0); });
  route();
}
boot();

// "send edits to my computer": downloads the web copy of the calendar so Claude can merge it into the local studio
document.addEventListener('click', e => {
  if (!e.target.closest('[data-export-edits]')) return;
  const blob = new Blob([JSON.stringify({ base: store.site.builtAt, exportedAt: new Date().toISOString(), calendar: store.calendar, studio: store.studio }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'bookstagram-web-edits.json'; a.click();
  toast('saved to your Downloads folder. tell Claude "pull my web edits"');
});
