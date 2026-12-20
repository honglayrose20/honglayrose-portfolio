import { store, esc, todayKey, weekStart, addDays, fmt, ordinal, parseDay, statusPill, openDialog, closeDialog, save, toast, rerender } from '../app.js';

const star = `<svg width="46" height="46" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.6 6.1 6.6.5-5 4.3 1.6 6.4L12 16.4l-5.8 3.4 1.6-6.4-5-4.3 6.6-.5z" fill="#F3EDAB" stroke="#2A1810" stroke-width="1.4" stroke-linejoin="round"/></svg>`;

const tools = [
  ['#calendar', 'content', 'calendar', 'Every Reel by post date, week or month. Drag to reschedule.', true],
  ['#brand', 'brand', 'kit', 'Colours, fonts, Reel rules, frames and stickers.', true],
  ['#production', 'create a post', 'step by step', 'Topic → hook → caption → clips → post-check. You approve each step.', true],
  ['#production', 'video', 'editor', 'Timeline view and review notes for each edit.', false],
  ['#broll', 'b-roll', 'library', 'Long clips cut, tagged and filed into folders.', true],
  ['#hooks', 'hooks', 'vault', 'Viral hooks saved as fill-in templates, by type.', false],
  ['#trends', 'weekly', 'trends', 'A fresh trend report every week, bookish versions.', false],
  ['#team', 'your', 'team', 'Planner, copywriter and editor agents.', false],
];

// ---------- analytics: 3 boards (full page at #analytics) ----------
const k = n => n >= 10000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : n.toLocaleString('en-US');

function analyticsHTML() {
  const a = store.analytics;
  if (!a?.summary) return '';
  const s = a.summary;
  const period = `${fmt(a.period.from, { month: 'short', day: 'numeric' })} – ${fmt(a.period.to, { month: 'short', day: 'numeric' })}`;
  return `
  <section class="band paper">
    <div class="sec-title"><h2 class="h2">instagram <span class="accent">analytics</span></h2><a class="btn" href="#analytics">see full analytics →</a></div>
    <p class="small muted" style="margin:0 0 16px">${esc(a.period.label)} · ${esc(period)}</p>
    <div class="an-boards">
      <a class="card stat an-board" href="#analytics"><span>views</span><strong>${k(s.views)}</strong><em class="up">+${s.viewsChange}% vs. last period</em></a>
      <a class="card stat butter an-board" href="#analytics"><span>followers</span><strong>${s.followers.toLocaleString('en-US')}</strong><em class="up">+${s.followersChange}% vs. last period</em></a>
      <a class="card stat an-board" href="#analytics"><span>net followers</span><strong>+${s.netFollowers.toLocaleString('en-US')}</strong><em>${s.follows.toLocaleString('en-US')} follows · ${s.unfollows} unfollows</em></a>
    </div>
  </section>`;
}

export function render() {
  const today = todayKey();
  const { studio } = store;
  const posts = store.calendar.posts;
  const d = parseDay(today);
  const dateLine = `${fmt(today, { weekday: 'long' })}, ${fmt(today, { month: 'long' })} ${ordinal(d.getDate())}`;
  const month = today.slice(0, 7);
  const thisMonth = posts.filter(p => p.date?.startsWith(month)).length;
  const ready = posts.filter(p => p.status === 'ready').length;
  const upcoming = posts.filter(p => ['idea', 'planned', 'filming', 'editing'].includes(p.status)).length;
  const last = posts.map(p => p.date).filter(x => x && x <= today).sort().pop();
  const since = last ? Math.round((parseDay(today) - parseDay(last)) / 864e5) : '—';

  const ws = weekStart(today);
  const days = Array.from({ length: 7 }, (_, i) => addDays(ws, i));

  return `
  <section class="band paper">
    <div class="hero-grid">
      <div>
        <p class="kicker">${esc(dateLine)}</p>
        <div class="hero-title"><h1 class="display">${esc((studio.owner || 'my').toLowerCase())}'s studio.</h1>${star}</div>
        ${studio.quote ? `<p class="quote"><span class="hl">${esc(studio.quote.text)}</span></p><p class="byline">${esc(studio.quote.by)}</p>` : ''}
        <button class="btn reading-btn" data-act="reading">currently reading:&nbsp;<b>${esc(studio.currentlyReading || 'add a book')}</b></button>
      </div>
      <div class="stats">
        <div class="card stat"><strong>${thisMonth}</strong><span>reels this month</span></div>
        <div class="card stat butter"><strong>${ready}</strong><span>edited and ready to post</span></div>
        <div class="card stat butter"><strong>${upcoming}</strong><span>ideas and reels in progress</span></div>
        <div class="card stat"><strong>${since}${since === '—' ? '' : '<small style="font-size:18px"> d</small>'}</strong><span>since your last reel</span></div>
        <div class="card stat butter" style="grid-column:span 2"><strong>${studio.booksRead2026 ?? 0}</strong><span>books read in 2026 · plan reels around them before the year ends</span></div>
      </div>
    </div>
  </section>

  <section class="band lilac">
    <div class="sec-title"><h2 class="h2">this <span class="accent">week</span></h2><a class="btn" href="#calendar">open calendar →</a></div>
    <div class="week-strip">
      ${days.map(k => {
        const items = posts.filter(p => p.date === k);
        return `<div class="card day ${k === today ? 'today' : ''}">
          <b>${fmt(k, { weekday: 'short' })} ${parseDay(k).getDate()}</b>
          <ul>${items.map(p => `<li title="${esc(p.status)}"><i class="dot s-${esc(p.status)}"></i><span>${esc(p.title)}</span></li>`).join('') || '<li class="muted">—</li>'}</ul>
        </div>`;
      }).join('')}
    </div>
  </section>

  ${analyticsHTML()}

  <section class="band butter">
    <h2 class="h2">most used <span class="accent">tools</span></h2>
    <div class="tools">
      ${tools.map(([href, a, b, blurb, live]) => `<a class="card tool ${live ? '' : 'is-soon'}" href="${href}">
        <span class="tag ${live ? 'live' : ''}">${live ? 'ready' : 'coming soon'}</span>
        <span class="h3">${esc(a)} <em>${esc(b)}</em></span>
        <p>${esc(blurb)}</p>
      </a>`).join('')}
    </div>
  </section>`;
}

export function mount(root) {
  root.querySelector('[data-act="reading"]').addEventListener('click', () => {
    openDialog(`
      <h2 class="h2">currently <span class="accent">reading</span></h2>
      <div class="field"><label for="cr">book title</label><input id="cr" value="${esc(store.studio.currentlyReading)}" placeholder="e.g. A Court of Silver Flames"></div>
      <div class="dlg-actions"><span></span><div class="right"><button type="button" class="btn" data-close>cancel</button><button class="btn primary" id="cr-save" value="ok">save</button></div></div>`,
      body => {
        body.querySelector('#cr').focus();
        body.querySelector('#cr-save').addEventListener('click', async e => {
          e.preventDefault();
          store.studio.currentlyReading = body.querySelector('#cr').value.trim();
          if (await save('studio')) toast('saved');
          closeDialog(); rerender();
        });
      });
  });
}
