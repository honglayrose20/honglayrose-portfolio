import { store, esc, uid, todayKey, fmt, STATUSES, statusPill, openDialog, closeDialog, saveCalendar, toast, FORMATS } from '../app.js';
import { STEPS, STEP, ensurePipeline, doneCount } from '../pipeline.js';

const COLUMNS = ['idea', 'planned', 'filming', 'editing', 'ready'];
const SHOW = 6; // cards per column before "show all"
const expanded = new Set();

function card(p) {
  const pl = ensurePipeline(p); // older Reels get one with script + edit already approved
  const done = doneCount(p);
  const cur = STEP[pl.current];
  const ask = STEPS.some(s => pl.steps[s.id]?.ask);
  return `<a class="card pcard" href="#post/${encodeURIComponent(p.id)}">
    ${p.thumb ? `<img src="${esc(p.thumb)}" alt="" loading="lazy" onerror="this.remove()">` : ''}
    <span class="pc-body">
      <b>${esc(p.title)}</b>
      <span class="small muted">${p.date ? esc(fmt(p.date, { month: 'short', day: 'numeric' })) : 'no date'}${p.book ? ' · ' + esc(p.book) : ''}</span>
      <span class="progress" aria-label="${done} of ${STEPS.length} steps approved"><i style="width:${(done / STEPS.length) * 100}%"></i></span>
      ${(() => { const dn = pl.steps.edit?.data?.done || {}; return (dn['filming done'] || dn['edit done']) ? `<span class="done-tags">${dn['filming done'] ? '<i>✓ filmed</i>' : ''}${dn['edit done'] ? '<i>✓ edited</i>' : ''}</span>` : ''; })()}
      <span class="small">next: <b>${esc(cur.label)}</b>${ask ? ' · <span class="asked">waiting for claude</span>' : ''}</span>
    </span>
  </a>`;
}

export function render() {
  const posts = store.calendar.posts;
  const posted = posts.filter(p => p.status === 'posted').length;
  const active = posts.filter(p => p.status !== 'posted');
  const asks = active.filter(p => p.pipeline && STEPS.some(s => p.pipeline.steps?.[s.id]?.ask));

  return `
  <section class="band paper">
    <div class="cal-head">
      <div>
        <p class="kicker">production</p>
        <h1 class="display">create a post <span class="accent">step by step</span>.</h1>
        <p class="quote" style="margin-top:12px"><span class="hl">topic → research → hook → talking points → film → edit → caption → post-check.</span></p>
        <p class="small muted" style="max-width:620px">You approve each step before the next one opens. Press <b>ask claude</b> on any step and paste the message into Claude: it fills in the step here for you to approve.</p>
      </div>
      <button class="btn primary" data-act="new">+ start a new post</button>
    </div>
  </section>

  ${asks.length ? `<section class="band butter" style="padding-top:22px;padding-bottom:22px">
    <p class="kicker" style="margin-bottom:8px">waiting for claude</p>
    <div style="display:flex;gap:10px;flex-wrap:wrap">${asks.map(p => {
      const steps = STEPS.filter(s => p.pipeline.steps[s.id].ask).map(s => s.label).join(', ');
      return `<a class="chip" href="#post/${encodeURIComponent(p.id)}">${esc(p.title)} · ${esc(steps)}</a>`;
    }).join('')}</div>
  </section>` : ''}

  <section class="band lilac">
    <div class="board">
      ${COLUMNS.map(col => {
        const items = active.filter(p => p.status === col).sort((a, b) => (a.date || '9').localeCompare(b.date || '9'));
        const list = expanded.has(col) ? items : items.slice(0, SHOW);
        return `<div class="col">
          <div class="col-head">${statusPill(col)} <span class="count">${items.length}</span></div>
          ${list.map(card).join('') || '<p class="small muted empty">nothing here</p>'}
          ${items.length > SHOW ? `<button class="linkish" data-expand="${col}">${expanded.has(col) ? 'show fewer' : `show all ${items.length}`}</button>` : ''}
        </div>`;
      }).join('')}
    </div>
    <p class="small muted" style="margin-top:16px">${posted} posted Reel${posted === 1 ? '' : 's'} are hidden here. Find them in the <a href="#calendar">calendar</a>.</p>
  </section>`;
}

function newPost() {
  openDialog(`
    <p class="kicker">start a new post</p>
    <h2 class="h2">what's it <span class="accent">about</span>?</h2>
    <div class="field"><label for="n-title">working title</label><input id="n-title" placeholder="e.g. ACOSF review" required></div>
    <div class="row2">
      <div class="field"><label for="n-book">book or series</label><input id="n-book" list="n-books" placeholder="e.g. ACOTAR">
        <datalist id="n-books">${[...new Set(store.calendar.posts.map(p => p.book).filter(Boolean))].map(b => `<option value="${esc(b)}">`).join('')}</datalist></div>
      <div class="field"><label for="n-date">post date (optional)</label><input id="n-date" type="date"></div>
    </div>
    <div class="field"><label for="n-format">format</label><select id="n-format">${Object.entries(FORMATS).map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select></div>
    <div class="dlg-actions"><span></span><div class="right"><button type="button" class="btn" data-close>cancel</button><button class="btn primary" id="n-go">start</button></div></div>`,
    body => {
      body.querySelector('#n-title').focus();
      body.querySelector('#n-go').addEventListener('click', async e => {
        e.preventDefault();
        const title = body.querySelector('#n-title').value.trim();
        if (!title) return body.querySelector('#n-title').focus();
        const p = {
          id: uid(), title, date: body.querySelector('#n-date').value, status: 'idea',
          format: body.querySelector('#n-format').value, book: body.querySelector('#n-book').value.trim() || null,
          hook: '', notes: '', thumb: '', created: todayKey(),
        };
        ensurePipeline(p);
        store.calendar.posts.push(p);
        await saveCalendar();
        closeDialog();
        location.hash = 'post/' + encodeURIComponent(p.id);
      });
    });
}

export function mount(root) {
  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.act === 'new') newPost();
    if (b.dataset.expand) {
      const c = b.dataset.expand;
      expanded.has(c) ? expanded.delete(c) : expanded.add(c);
      const y = scrollY; root.innerHTML = render(); scrollTo(0, y);
    }
  });
}
