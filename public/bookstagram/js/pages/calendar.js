import {
  store, esc, uid, todayKey, weekStart, addDays, fmt, parseDay, dayKey,
  STATUSES, FORMATS, statusPill, openDialog, closeDialog, saveCalendar, toast, rerender,
  isStatic,
} from '../app.js';
import { STEP } from '../pipeline.js';

// view state survives re-renders while the page is open
const view = { mode: 'week', anchor: null, book: 'all' };

const posts = () => store.calendar.posts;
const visible = () => posts().filter(p => view.book === 'all' || (p.book || 'other') === view.book);

function rangeDays() {
  const a = view.anchor;
  if (view.mode === 'week') {
    const ws = weekStart(a);
    return { days: Array.from({ length: 7 }, (_, i) => addDays(ws, i)), month: null };
  }
  const first = a.slice(0, 7) + '-01';
  const start = weekStart(first);
  const d = parseDay(first);
  const last = dayKey(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12));
  const end = addDays(weekStart(last), 6);
  const days = [];
  for (let k = start; k <= end; k = addDays(k, 1)) days.push(k);
  return { days, month: first.slice(0, 7) };
}

function rangeLabel(days) {
  if (view.mode === 'month') return fmt(view.anchor, { month: 'long', year: 'numeric' });
  const a = days[0], b = days[6];
  const sameMonth = a.slice(0, 7) === b.slice(0, 7);
  return `${fmt(a, { month: 'long', day: 'numeric' })} – ${sameMonth ? parseDay(b).getDate() : fmt(b, { month: 'long', day: 'numeric' })}, ${b.slice(0, 4)}`;
}

// "what to post next": upcoming posts first, then unscheduled ones, and old "ready" Reels flagged
function nextUp() {
  const today = todayKey();
  const open = posts().filter(p => p.status !== 'posted');
  const upcoming = open.filter(p => p.date && p.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const stale = open.filter(p => p.status === 'ready' && p.date && p.date < today).sort((a, b) => a.date.localeCompare(b.date));
  const unscheduled = open.filter(p => !p.date && p.status !== 'idea');
  const ideas = open.filter(p => p.status === 'idea');
  return { next: upcoming[0] || unscheduled[0] || null, queue: [...upcoming.slice(1), ...unscheduled.slice(upcoming.length ? 0 : 1)].slice(0, 4), stale, ideas: ideas.length };
}

function nextPanel() {
  const { next, queue, stale, ideas } = nextUp();
  const nextLine = p => {
    const step = p.pipeline ? STEPS_LABEL(p) : '';
    return `${p.date ? fmt(p.date, { weekday: 'short', month: 'short', day: 'numeric' }) : 'no date yet'}${step ? ' · next step: ' + step : ''}`;
  };
  const hero = next
    ? `<a class="card next-hero" href="#post/${encodeURIComponent(next.id)}">
        ${next.thumb ? `<img src="${esc(next.thumb)}" alt="" onerror="this.remove()">` : ''}
        <span class="nh-body">
          <span class="kicker" style="margin:0">post this next</span>
          <span class="h2" style="margin:6px 0 4px">${esc(next.title)}</span>
          <span class="small muted">${esc(nextLine(next))}</span>
          ${next.hook ? `<span class="quote small" style="margin-top:10px"><span class="hl">${esc(next.hook)}</span></span>` : ''}
          <span class="btn primary" style="margin-top:14px;justify-self:start">open this post →</span>
        </span>
      </a>`
    : `<div class="card next-hero"><span class="nh-body"><span class="kicker" style="margin:0">post this next</span><span class="h2">nothing scheduled</span><span class="small muted">nothing is dated after today. Drag a post onto a day in the calendar below, or start one.</span><a class="btn primary" style="margin-top:14px;justify-self:start" href="#production">start a post →</a></span></div>`;
  const list = queue.length
    ? `<ol class="queue-list">${queue.map(p => `<li><a href="#post/${encodeURIComponent(p.id)}"><b>${esc(p.title)}</b><span class="small muted">${esc(nextLine(p))}</span></a></li>`).join('')}</ol>`
    : '<p class="small muted" style="margin:0">no other posts queued</p>';
  const staleBox = stale.length
    ? `<div class="stale-box">
        <p class="kicker" style="margin:0 0 6px">dated before today and still marked ready</p>
        <p class="small" style="margin:0 0 10px">If these are already up, mark them posted so they leave this list.</p>
        <ul>${stale.slice(0, 6).map(p => `<li><span>${esc(p.title)} <span class="small muted">${esc(fmt(p.date, { month: 'short', day: 'numeric' }))}</span></span> <button class="linkish" data-posted="${esc(p.id)}">mark posted</button></li>`).join('')}</ul>
        ${stale.length > 6 ? `<p class="small muted" style="margin:6px 0 0">and ${stale.length - 6} more</p>` : ''}
      </div>` : '';
  return `
  <section class="band butter">
    <div class="next-grid">
      ${hero}
      <div class="card pad next-side">
        <p class="kicker" style="margin:0 0 8px">coming up next</p>
        ${list}
        ${ideas ? `<p class="small muted" style="margin:12px 0 0">${ideas} idea${ideas === 1 ? '' : 's'} waiting to be planned</p>` : ''}
        ${staleBox}
      </div>
    </div>
  </section>`;
}

const STEPS_LABEL = p => (p.pipeline?.current ? STEP[p.pipeline.current]?.label : '') || '';

function postCard(p) {
  const img = p.thumb ? `<img src="${esc(p.thumb)}" alt="" loading="lazy" onerror="this.remove();this.parentElement.classList.add('noimg')">` : '';
  return `<button class="post ${p.thumb ? '' : 'noimg'}" draggable="true" data-id="${esc(p.id)}" data-status="${esc(p.status)}" title="${esc(p.title)}">
    ${img}<span class="st">${statusPill(p.status)}</span><span class="t">${esc(p.title)}</span>
  </button>`;
}

export function render() {
  view.anchor ??= todayKey();
  const today = todayKey();
  const { days, month } = rangeDays();
  const list = visible();
  const books = {};
  posts().forEach(p => { const b = p.book || 'other'; books[b] = (books[b] || 0) + 1; });
  const inRange = list.filter(p => p.date >= days[0] && p.date <= days.at(-1));
  const unscheduled = list.filter(p => !p.date);
  const step = view.mode === 'week' ? 'week' : 'month';

  return `
  <section class="band paper">
    <div class="cal-head">
      <div>
        <p class="kicker">by post date</p>
        <h1 class="display">content <span class="accent">calendar</span>.</h1>
        <p class="quote" style="margin-top:12px"><span class="hl butter">one chapter at a time.</span></p>
      </div>
      <button class="btn primary" data-act="new">+ new post</button>
    </div>
  </section>

  ${nextPanel()}
  <section class="band lilac">
    <div class="card cal-shell">
      <span class="tape"></span>
      <div class="cal-toolbar">
        <div class="cal-nav">
          <span class="range">${esc(rangeLabel(days))}</span>
          <button class="linkish" data-act="prev">‹ last ${step}</button>
          <button class="linkish" data-act="next">next ${step} ›</button>
          <button class="linkish" data-act="today">back to this ${step}</button>
        </div>
        <div style="display:flex;gap:8px">
          <button class="chip" data-mode="week" aria-pressed="${view.mode === 'week'}">weekly calendar</button>
          <button class="chip" data-mode="month" aria-pressed="${view.mode === 'month'}">monthly calendar</button>
        </div>
      </div>
      <div class="cal-grid ${view.mode}">
        ${days.slice(0, 7).map(k => `<div class="cal-dow">${fmt(k, { weekday: 'short' })}</div>`).join('')}
        ${days.map(k => {
          const out = month && !k.startsWith(month);
          const items = inRange.filter(p => p.date === k);
          return `<div class="cal-day ${k === today ? 'today' : ''} ${out ? 'out' : ''}" data-day="${k}">
            <span class="num">${parseDay(k).getDate()}</span>
            <button class="add" data-add="${k}" aria-label="Add a post on ${fmt(k, { month: 'long', day: 'numeric' })}">+</button>
            ${items.map(postCard).join('')}
          </div>`;
        }).join('')}
      </div>
      <div class="legend"><span class="muted">status:</span>${Object.keys(STATUSES).map(s => `<span class="lg">${statusPill(s)} <b>${posts().filter(p => p.status === s).length}</b></span>`).join('')}
        <span class="muted" style="margin-left:auto">drag a reel to another day to reschedule</span></div>
      ${unscheduled.length ? `<div style="margin-top:18px"><p class="kicker">no date yet</p>
        <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px">${unscheduled.map(postCard).join('')}</div></div>` : ''}
    </div>
  </section>`;
}

function editor(p, isNew) {
  const opt = (obj, cur) => Object.entries(obj).map(([v, l]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`).join('');
  const review = p.workDir && !isStatic() ? `/${p.workDir}/review/index.html` : '';
  openDialog(`
    <div class="dlg-top">
      ${p.thumb ? `<img src="${esc(p.thumb)}" alt="" onerror="this.remove()">` : ''}
      <div style="flex:1">
        <p class="kicker">${isNew ? 'new post' : 'edit post'}</p>
        <div class="field"><label for="f-title">title</label><input id="f-title" required value="${esc(p.title)}" placeholder="e.g. ACOSF review"></div>
      </div>
    </div>
    <div class="row2">
      <div class="field"><label for="f-date">post date</label><input id="f-date" type="date" value="${esc(p.date || '')}"></div>
      <div class="field"><label for="f-status">status</label><select id="f-status">${opt(STATUSES, p.status)}</select></div>
    </div>
    <div class="row2">
      <div class="field"><label for="f-format">format</label><select id="f-format">${opt(FORMATS, p.format)}</select></div>
      <div class="field"><label for="f-book">book or series</label><input id="f-book" list="books" value="${esc(p.book || '')}" placeholder="e.g. ACOTAR">
        <datalist id="books">${[...new Set(posts().map(x => x.book).filter(Boolean))].map(b => `<option value="${esc(b)}">`).join('')}</datalist></div>
    </div>
    <div class="field"><label for="f-hook">hook on screen</label><input id="f-hook" value="${esc(p.hook || '')}" placeholder="the line that shows in the first 2 seconds"></div>
    <div class="field"><label for="f-notes">notes</label><textarea id="f-notes" placeholder="what to film, talking points, caption ideas…">${esc(p.notes || '')}</textarea></div>
    ${review ? `<p class="small muted" style="margin:0">edit folder: <code>${esc(p.workDir)}</code> · <a href="${esc(review)}" target="_blank" rel="noopener">open review dashboard ↗</a></p>` : ''}
    <div class="dlg-actions">
      ${isNew ? '<span></span>' : '<button type="button" class="btn danger" id="f-del">delete</button>'}
      <div class="right"><button type="button" class="btn" data-close>cancel</button><button class="btn primary" id="f-save" value="ok">save</button></div>
    </div>`,
    body => {
      body.querySelector('#f-title').focus();
      body.querySelector('#f-save').addEventListener('click', async e => {
        e.preventDefault();
        const title = body.querySelector('#f-title').value.trim();
        if (!title) { body.querySelector('#f-title').focus(); return; }
        Object.assign(p, {
          title,
          date: body.querySelector('#f-date').value,
          status: body.querySelector('#f-status').value,
          format: body.querySelector('#f-format').value,
          book: body.querySelector('#f-book').value.trim() || null,
          hook: body.querySelector('#f-hook').value.trim(),
          notes: body.querySelector('#f-notes').value.trim(),
        });
        if (isNew) posts().push(p);
        if (p.date) view.anchor = p.date;
        if (await saveCalendar()) toast(isNew ? 'post added' : 'saved');
        closeDialog(); rerender();
      });
      body.querySelector('#f-del')?.addEventListener('click', async e => {
        e.preventDefault();
        if (!confirm(`Delete "${p.title}" from the calendar? (Its edit folder stays on disk.)`)) return;
        store.calendar.posts = posts().filter(x => x !== p);
        if (await saveCalendar()) toast('deleted');
        closeDialog(); rerender();
      });
    });
}

function shift(dir) {
  if (view.mode === 'week') view.anchor = addDays(view.anchor, 7 * dir);
  else { const d = parseDay(view.anchor.slice(0, 7) + '-01'); view.anchor = dayKey(new Date(d.getFullYear(), d.getMonth() + dir, 1, 12)); }
  rerender();
}

export function mount(root) {
  root.addEventListener('click', async e => {
    const t = e.target.closest('button');
    if (!t) return;
    const { act, mode, book, add, id, posted } = t.dataset;
    if (posted) {
      const p = posts().find(x => x.id === posted);
      if (p) { p.status = 'posted'; await saveCalendar(); toast(`${p.title}: marked posted`); rerender(); }
      return;
    }
    if (act === 'prev') shift(-1);
    else if (act === 'next') shift(1);
    else if (act === 'today') { view.anchor = todayKey(); rerender(); }
    else if (act === 'new') editor({ id: uid(), title: '', date: todayKey(), status: 'idea', format: 'review', book: null, hook: '', notes: '', thumb: '' }, true);
    else if (mode) { view.mode = mode; rerender(); }
    else if (book) { view.book = book; rerender(); }
    else if (add) editor({ id: uid(), title: '', date: add, status: 'planned', format: 'review', book: null, hook: '', notes: '', thumb: '' }, true);
    else if (id) { const p = posts().find(x => x.id === id); if (p) editor(p, false); }
  });

  // drag to reschedule
  root.addEventListener('dragstart', e => {
    const card = e.target.closest('.post'); if (!card) return;
    e.dataTransfer.setData('text/plain', card.dataset.id);
    e.dataTransfer.effectAllowed = 'move';
    card.classList.add('dragging');
  });
  root.addEventListener('dragend', e => e.target.closest?.('.post')?.classList.remove('dragging'));
  root.addEventListener('dragover', e => {
    const day = e.target.closest('.cal-day'); if (!day) return;
    e.preventDefault();
    root.querySelectorAll('.cal-day.drop').forEach(d => d !== day && d.classList.remove('drop'));
    day.classList.add('drop');
  });
  root.addEventListener('dragleave', e => {
    const day = e.target.closest('.cal-day');
    if (day && !day.contains(e.relatedTarget)) day.classList.remove('drop');
  });
  root.addEventListener('drop', async e => {
    const day = e.target.closest('.cal-day'); if (!day) return;
    e.preventDefault();
    const p = posts().find(x => x.id === e.dataTransfer.getData('text/plain'));
    if (!p || p.date === day.dataset.day) { rerender(); return; }
    p.date = day.dataset.day;
    if (await saveCalendar()) toast(`moved to ${fmt(p.date, { weekday: 'long', month: 'short', day: 'numeric' })}`);
    rerender();
  });
}
