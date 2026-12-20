// Analytics: Instagram numbers from dashboard screenshots (data/analytics.json, private: never published).
import { store, esc, fmt, isStatic, fileUrl } from '../app.js';

const num = n => n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K' : String(n);
const full = n => n.toLocaleString('en-US');
const pct = n => `${n > 0 ? '+' : ''}${n}%`;

function hbars(rows, unit = '') {
  const max = unit === '%' ? 100 : Math.max(1, ...rows.map(r => r.value)); // percentages read out of 100, like Instagram
  return `<ul class="hbars">${rows.map(r => `<li>
    <span class="hb-label">${esc(r.label ?? r.type)}</span>
    <span class="hb-track"><i style="width:${(r.value / max * 100).toFixed(1)}%"></i></span>
    <b>${unit ? r.value + unit : num(r.value)}</b></li>`).join('')}</ul>`;
}

export function render() {
  const a = store.analytics;
  if (isStatic() || !a?.summary) {
    return `<section class="band paper soon-page"><h1 class="display">analytics <span class="accent">stay private</span>.</h1>
      <p class="muted">Your Instagram numbers are only in the studio on Rose's computer.</p></section>`;
  }
  const s = a.summary;
  const reels = a.content.filter(c => c.kind === 'reel').sort((x, y) => y.views - x.views);
  const stories = a.content.filter(c => c.kind !== 'reel').sort((x, y) => y.views - x.views);
  const vr = a.viewsByType.find(v => v.followerShare);
  const ir = a.interactionsByType.find(v => v.followerShare);
  const period = `${fmt(a.period.from, { month: 'short', day: 'numeric' })} – ${fmt(a.period.to, { month: 'short', day: 'numeric', year: 'numeric' })}`;

  return `
  <section class="band paper">
    <p class="kicker">${esc(a.period.label)} · ${esc(period)}</p>
    <h1 class="display">analytics.</h1>
    <div class="an-summary">
      <div class="card stat"><strong>${full(s.views)}</strong><span>views · <em class="up">${pct(s.viewsChange)}</em></span></div>
      <div class="card stat butter"><strong>${full(s.viewers)}</strong><span>accounts reached · <em class="up">${pct(s.viewersChange)}</em></span></div>
      <div class="card stat"><strong>${full(s.followers)}</strong><span>followers · <em class="up">${pct(s.followersChange)}</em></span></div>
      <div class="card stat butter"><strong>+${full(s.netFollowers)}</strong><span>net followers · ${full(s.follows)} follows, ${s.unfollows} unfollows</span></div>
      <div class="card stat"><strong>${num(s.profileVisits)}</strong><span>profile visits</span></div>
    </div>
  </section>

  <section class="band lilac">
    <h2 class="h2">what's <span class="accent">working</span></h2>
    <div class="analytics-grid">
      <div class="card an-card"><h3 class="h3">views by content type</h3>${hbars(a.viewsByType)}
        ${vr ? `<p class="small muted">About ${100 - vr.followerShare}% of reel views come from non-followers.</p>` : ''}</div>
      <div class="card an-card"><h3 class="h3">interactions by content type</h3>${hbars(a.interactionsByType)}
        ${ir ? `<p class="small muted">About ${100 - ir.followerShare}% of reel interactions come from non-followers.</p>` : ''}</div>
      <div class="card an-card"><h3 class="h3">when followers are active</h3>
        <div class="bars">${a.activeTimes.hours.map(h => `<div class="bar-col"><i style="height:${h.value}%"></i><span>${esc(h.label)}</span></div>`).join('')}</div>
        <p class="small muted">${esc(a.activeTimes.sample)} pattern, ${esc(a.activeTimes.timezone)}. Busiest: ${a.activeTimes.best.map(esc).join(' · ')}</p></div>
    </div>
  </section>

  <section class="band paper">
    <h2 class="h2">top <span class="accent">reels</span></h2>
    <div class="card an-card">
      <table class="an-table">
        <thead><tr><th>reel</th><th>posted</th><th>views</th><th>likes</th><th>comments</th><th>reposts</th><th>shares</th></tr></thead>
        <tbody>${reels.map((c, i) => `<tr class="${i === 0 ? 'top' : ''}"><td>${esc(c.title)}</td><td>${esc(c.age)} ago</td><td><b>${num(c.views)}</b></td>
          ${['likes', 'comments', 'reposts', 'shares'].map(k => `<td>${c[k] ?? '—'}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
      <p class="small muted">Ages are from the day the screenshots were taken (${esc(fmt(a.period.to, { month: 'short', day: 'numeric' }))}).</p>
    </div>
    <details class="card an-card" style="margin-top:14px"><summary class="h3">stories and photo posts (${stories.length})</summary>
      <ul class="an-list">${stories.map(c => `<li><span>${esc(c.title)} <small class="muted">${esc(c.age)}</small></span><b>${num(c.views)} views</b></li>`).join('')}</ul>
    </details>
  </section>

  <section class="band butter">
    <h2 class="h2">your <span class="accent">audience</span></h2>
    <div class="analytics-grid">
      <div class="card an-card"><h3 class="h3">age</h3>${hbars(a.audience.age, '%')}</div>
      <div class="card an-card"><h3 class="h3">top countries</h3>${hbars(a.audience.countries, '%')}</div>
      <div class="card an-card"><h3 class="h3">gender</h3>${hbars(a.audience.gender, '%')}</div>
    </div>
  </section>

  <section class="band paper">
    <h2 class="h2">analysis &amp; <span class="accent">strategy</span></h2>
    <div class="analytics-grid">
      <div class="card an-card an-wide"><h3 class="h3">what the numbers say</h3>
        <ul class="an-text">${a.analysis.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
      <div class="card an-card an-wide butter"><h3 class="h3">strategy</h3>
        <ol class="an-text">${a.actions.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div>
    </div>
  </section>

  <section class="band lilac">
    <div class="sec-title"><h2 class="h2">the <span class="accent">screenshots</span></h2><span class="small muted">saved in Studio/analytics on this computer only</span></div>
    <div class="shots" data-shots><p class="muted">loading…</p></div>
  </section>`;
}

export async function mount(root) {
  const box = root.querySelector('[data-shots]');
  if (!box) return;
  const dir = store.analytics?.screenshots;
  const r = dir ? await fetch('/api/files?dir=' + encodeURIComponent(dir)).then(x => x.json()).catch(() => null) : null;
  const files = (r?.files || []).filter(n => /\.(png|jpe?g|webp)$/i.test(n)).sort().map(n => `${dir}/${n}`);
  box.innerHTML = files.length
    ? files.map(p => `<figure class="shot"><a href="${fileUrl(p)}" target="_blank" rel="noopener"><img src="${fileUrl(p)}" alt="Instagram analytics screenshot" loading="lazy"></a></figure>`).join('')
    : '<p class="muted">no screenshots yet</p>';
}
