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

function boostCheckHTML(b) {
  const tone = { boost: 'good', 'already boosted': '', wait: '', maybe: '', skip: 'bad' };
  return `<section class="band butter">
    <div class="sec-title"><h2 class="h2">worth <span class="accent">boosting?</span></h2><span class="small muted">checked ${esc(fmt(b.date, { month: 'short', day: 'numeric' }))} · target: ${esc(b.target)}</span></div>
    <div class="analytics-grid">
      <div class="card an-card"><h3 class="h3">what it costs now</h3>
        <ul class="an-list">
          <li><span>USA (${b.costs.us.boosts} boosts)</span><b>₱${b.costs.us.perFollow} / follow</b></li>
          <li><span>Philippines (${b.costs.ph.boosts} boosts)</span><b>₱${b.costs.ph.perFollow} / follow</b></li>
          <li><span>UK</span><b>${esc(b.costs.uk)}</b></li>
        </ul>
        <p class="small muted">${esc(b.expect)}</p></div>
      <div class="card an-card an-wide-2"><h3 class="h3">the rule</h3><p style="margin:0">${esc(b.rule)}</p></div>
    </div>
    <div class="card an-card" style="margin-top:16px"><h3 class="h3">your recent reels</h3>
      <div class="an-scroll"><table class="an-table">
        <thead><tr><th>reel</th><th>posted</th><th>verdict</th><th>why</th></tr></thead>
        <tbody>${b.reels.map(r => `<tr class="${tone[r.verdict] ?? ''}"><td>${esc(r.title)}</td><td>${esc(r.posted)}</td><td><b>${esc(r.verdict)}</b></td><td>${esc(r.why)}</td></tr>`).join('')}</tbody>
      </table></div>
    </div>
  </section>`;
}

const peso = n => '₱' + Math.round(n).toLocaleString('en-US');

function reelsHTML(a) {
  const list = [...a.reels].sort((x, y) => y.views - x.views);
  const organic = a.reels.filter(r => !r.boosted);
  const avg = Math.round(organic.reduce((t, r) => t + r.views, 0) / organic.length);
  const best = [...organic].sort((x, y) => y.views - x.views)[0];
  return `<section class="band paper">
    <div class="sec-title"><h2 class="h2">every <span class="accent">reel</span></h2>
      <span class="small muted">${a.reels.length} reels · ${organic.length} unpaid average ${num(avg)} views · best unpaid: ${esc(best.title)} (${num(best.views)})</span></div>
    <div class="card an-card">
      <div class="an-filter" role="group" aria-label="Filter reels">
        <button class="btn sm on" data-rf="all">all</button><button class="btn sm" data-rf="organic">unpaid only</button><button class="btn sm" data-rf="boosted">boosted only</button>
      </div>
      <div class="an-scroll"><table class="an-table" data-reels>
        <thead><tr><th>reel</th><th>posted</th><th>views</th><th>likes</th><th>comments</th><th>saves</th><th>shares</th><th>follows</th></tr></thead>
        <tbody>${list.map(r => `<tr data-kind="${r.boosted ? 'boosted' : 'organic'}"><td>${esc(r.title)} ${r.boosted ? '<span class="tag ad">boosted</span>' : ''}<br><small class="muted">${esc(r.topic)} · ${esc(r.format)}</small></td>
          <td>${esc(fmt(r.date, { month: 'short', day: 'numeric' }))}</td><td><b>${num(r.views)}</b></td>
          ${['likes', 'comments', 'saves', 'shares', 'follows'].map(k => `<td>${r[k]}</td>`).join('')}</tr>`).join('')}</tbody>
      </table></div>
      <p class="small muted">Boosted reels include the paid views. Read from instagram.com on Dec 20.</p>
    </div>
  </section>`;
}

function adsHTML(ads) {
  const spend = ads.reduce((t, x) => t + x.spend, 0);
  const follows = ads.reduce((t, x) => t + x.follows, 0);
  const rows = [...ads].sort((x, y) => (x.spend / Math.max(1, x.follows)) - (y.spend / Math.max(1, y.follows)));
  return `<section class="band lilac">
    <h2 class="h2">your <span class="accent">boosts</span></h2>
    <div class="an-summary" style="grid-template-columns:repeat(3,1fr)">
      <div class="card stat"><strong>${peso(spend)}</strong><span>spent on ${ads.length} boosts</span></div>
      <div class="card stat butter"><strong>${follows.toLocaleString('en-US')}</strong><span>follows Instagram credits to ads</span></div>
      <div class="card stat"><strong>${peso(spend / follows)}</strong><span>average cost per follow</span></div>
    </div>
    <div class="card an-card" style="margin-top:16px">
      <h3 class="h3">cheapest follows first</h3>
      <div class="an-scroll"><table class="an-table">
        <thead><tr><th>reel</th><th>started</th><th>audience</th><th>goal</th><th>spent</th><th>views</th><th>follows</th><th>per follow</th></tr></thead>
        <tbody>${rows.map(x => { const per = x.spend / Math.max(1, x.follows); return `<tr class="${per <= 8 ? 'good' : per >= 25 ? 'bad' : ''}"><td>${esc(x.reel)}</td>
          <td>${esc(fmt(x.start, { month: 'short', day: 'numeric' }))}</td><td>${esc(x.audience)}</td><td>${esc(x.goal)}</td><td>${peso(x.spend)}</td><td>${num(x.views)}</td><td>${x.follows}</td><td><b>${peso(per)}</b></td></tr>`; }).join('')}</tbody>
      </table></div>
      <p class="small muted">Green: ₱8 or less per follow. Red: ₱25 or more. Ad numbers include Facebook placements and Instagram counts ad follows its own way, so treat them as estimates.</p>
    </div>
  </section>`;
}

export function render() {
  const a = store.analytics;
  if (!a?.summary) {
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

  ${a.reels ? reelsHTML(a) : `<section class="band paper">
    <h2 class="h2">top <span class="accent">reels</span></h2>
    <div class="card an-card">
      <table class="an-table">
        <thead><tr><th>reel</th><th>posted</th><th>views</th><th>likes</th><th>comments</th><th>reposts</th><th>shares</th></tr></thead>
        <tbody>${reels.map((c, i) => `<tr class="${i === 0 ? 'top' : ''}"><td>${esc(c.title)}</td><td>${esc(c.age)} ago</td><td><b>${num(c.views)}</b></td>
          ${['likes', 'comments', 'reposts', 'shares'].map(k => `<td>${c[k] ?? '—'}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    </div>
  </section>`}
  ${a.boostCheck ? boostCheckHTML(a.boostCheck) : ''}
  ${a.ads ? adsHTML(a.ads) : ''}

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
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-rf]'); if (!b) return;
    root.querySelectorAll('[data-rf]').forEach(x => x.classList.toggle('on', x === b));
    root.querySelectorAll('[data-reels] tbody tr').forEach(tr => { tr.hidden = b.dataset.rf !== 'all' && tr.dataset.kind !== b.dataset.rf; });
  });
  const box = root.querySelector('[data-shots]');
  if (!box) return;
  const dir = store.analytics?.screenshots;
  const r = !dir ? null : isStatic() ? { files: store.site?.files?.[dir] || [] }
    : await fetch('/api/files?dir=' + encodeURIComponent(dir)).then(x => x.json()).catch(() => null);
  const files = (r?.files || []).filter(n => /\.(png|jpe?g|webp)$/i.test(n)).sort().map(n => `${dir}/${n}`);
  box.innerHTML = files.length
    ? files.map(p => `<figure class="shot"><a href="${fileUrl(p)}" target="_blank" rel="noopener"><img src="${fileUrl(p)}" alt="Instagram analytics screenshot" loading="lazy"></a></figure>`).join('')
    : '<p class="muted">no screenshots yet</p>';
}
