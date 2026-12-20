import { store, esc, toast, isStatic, fileUrl } from '../app.js';

// how each brand.json font role looks on screen
const FONT_CSS = {
  hookTitle: 'font: 800 24px/1 "Inter Tight"; text-transform: uppercase; letter-spacing: -.03em',
  handwritten: 'font: 700 28px/1 Gaegu',
  sectionHead: 'font: 700 26px/1 Gaegu; text-transform: uppercase',
  caption: 'font: 500 20px/1.1 Inter',
  editorial: 'font: 400 30px/1 "Instrument Serif"',
  mono: 'font: 700 19px/1 "Courier Prime", monospace',
};
const FONT_SAMPLE = {
  hookTitle: 'books I <span style="color:#C98BD0">couldn\'t</span> put down',
  handwritten: 'save this for later!!',
  sectionHead: '#1. the plot',
  caption: 'and honestly? i cried',
  editorial: 'a court of <i>mist</i> and fury',
  mono: 'TBR · 12 books',
};

const folders = {
  frames: 'Brand/frames',
  stickers: 'Raw Footage/books/acotar_characters',
  covers: 'Raw Footage/books',
};
const files = {}; // cache of folder listings

async function list(dir) {
  if (files[dir]) return files[dir];
  if (isStatic()) return (files[dir] = store.site.files?.[dir] || []);
  try {
    const r = await fetch('/api/files?dir=' + encodeURIComponent(dir));
    files[dir] = r.ok ? (await r.json()).files : [];
  } catch { files[dir] = []; }
  return files[dir];
}
const src = (dir, f) => fileUrl(dir + '/' + f);
// your three most recent Reels, for the hero
const heroThumbs = () => [...store.calendar.posts].filter(p => p.thumb).sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 3);
const nice = f => f.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ');

export function render() {
  const b = store.brand;
  const colors = Object.entries(b.colors || {});
  const fonts = Object.entries(b.fonts || {});
  const { studio } = store;
  const cap = b.captions || {};
  const pace = b.pacing || {};

  return `
  <section class="band paper">
    <div class="brand-hero">
      <div>
        <p class="kicker">${esc(studio.values || 'cozy, honest, bookish')}</p>
        <h1 class="display">${esc((studio.owner || 'me').toLowerCase())}.</h1>
        ${studio.quote ? `<p class="quote"><span class="hl">${esc(studio.quote.text)}</span></p><p class="byline">${esc(studio.quote.by)}</p>` : ''}
        <p class="small muted" style="margin-top:18px">Everything here comes from <code>Brand/brand.json</code>. When you change your brand, Claude updates that file and every Reel and page follows it.</p>
      </div>
      <div>
        <div class="palette-bar">${colors.slice(0, 8).map(([, c]) => `<span style="background:${esc(c.hex)}"></span>`).join('')}</div>
        <div class="frames-row">
          ${heroThumbs().map(p => `<img src="${esc(p.thumb)}" alt="${esc(p.title)}" title="${esc(p.title)}" onerror="this.remove()">`).join('')}
        </div>
      </div>
    </div>
  </section>

  <section class="band lilac">
    <div class="brand-grid">
      <div class="card pad">
        <div class="sec-title"><span class="h3">your brand colours</span><span class="small muted">click to copy</span></div>
        <div class="swatches">
          ${colors.map(([name, c]) => `<button class="swatch" data-hex="${esc(c.hex)}">
            <i style="background:${esc(c.hex)}"></i><b>${esc(name.replace(/([A-Z])/g, ' $1').toLowerCase())}</b><code>${esc(c.hex.toLowerCase())}</code>
            <small>${esc(c.use)}</small></button>`).join('')}
        </div>
      </div>
      <div class="card pad">
        <div class="sec-title"><span class="h3">your fonts</span></div>
        <div class="fonts">
          ${fonts.map(([key, f]) => `<div class="font-row">
            <div><div class="sample" style='${FONT_CSS[key] || ''}'>${FONT_SAMPLE[key] || esc(f.free)}</div>
            <div class="small muted" style="margin-top:6px">${esc(f.free)} · ${esc(key.replace(/([A-Z])/g, ' $1').toLowerCase())}</div></div>
            <small>${esc(f.look)}</small></div>`).join('')}
        </div>
      </div>
    </div>
  </section>

  <section class="band paper">
    <h2 class="h2">reel <span class="accent">rules</span></h2>
    <div class="rules">
      <div class="card pad"><span class="tape butter"></span>
        <span class="h3">structure</span>
        <ul>${(pace.structure || []).map(s => `<li>${esc(s)}</li>`).join('')}</ul>
      </div>
      <div class="card pad"><span class="tape"></span>
        <span class="h3">captions + pace</span>
        <ul>
          <li>${esc((cap.wordsPerChunk || [1, 3]).join('–'))} words at a time, ${esc(cap.case || 'lowercase')}</li>
          <li>white Inter, no box, soft shadow</li>
          <li>caption top at y 1350 (of 1920)</li>
          <li>a visual change every ${esc((pace.visualChangeEverySec || [2, 3]).join('–'))} s</li>
          <li>speed 1.1× by default, faster on list-y scenes</li>
          <li>2–4 title pieces per scene, each pops on a spoken word with its own sound effect</li>
          <li>titles are keywords, never a copy of the caption</li>
        </ul>
      </div>
      <div class="card pad"><span class="tape butter"></span>
        <span class="h3">instagram safe zone</span>
        <div class="safe-zone" style="margin-top:10px">
          <div class="phone" aria-hidden="true"><span class="zone top"></span><span class="zone bot"></span><span class="zone corner"></span><span class="cap"></span></div>
          <ul style="margin:0">
            <li>no text in the top or bottom 240 px</li>
            <li>keep clear of the bottom-right buttons</li>
            <li>hook on screen from frame 1</li>
          </ul>
        </div>
      </div>
      <div class="card pad"><span class="tape"></span>
        <span class="h3">call to action</span>
        <ul>
          <li>${esc(b.cta?.pattern || 'comment KEYWORD')}</li>
          <li>ends on a short silent hold and a TV-off or soft fade</li>
          <li class="hand" style="font-size:20px;list-style:none;margin-left:-18px;margin-top:10px">comment "TBR" and I'll send you my list ♡</li>
        </ul>
      </div>
    </div>
  </section>

  <section class="band butter">
    <div class="card pad" style="margin-bottom:22px">
      <div class="sec-title"><span class="h3">your stickers</span><span class="small muted">${esc(folders.stickers)}</span></div>
      <div class="gallery stickers" data-gallery="stickers"><p class="muted small">loading…</p></div>
    </div>
    <div class="card pad" style="margin-bottom:22px">
      <div class="sec-title"><span class="h3">book covers</span><span class="small muted">${esc(folders.covers)}</span></div>
      <div class="gallery covers" data-gallery="covers"><p class="muted small">loading…</p></div>
    </div>
    <div class="card pad">
      <div class="sec-title"><span class="h3">style references</span><span class="small muted">frames from the 5 Reels your brand was built from</span></div>
      <div class="gallery" data-gallery="frames"><p class="muted small">loading…</p></div>
    </div>
  </section>`;
}

export async function mount(root) {
  root.addEventListener('click', async e => {
    const sw = e.target.closest('.swatch'); if (!sw) return;
    try { await navigator.clipboard.writeText(sw.dataset.hex); toast(`copied ${sw.dataset.hex}`); }
    catch { toast(sw.dataset.hex); }
  });
  for (const [key, dir] of Object.entries(folders)) {
    const el = root.querySelector(`[data-gallery="${key}"]`);
    let names = await list(dir);
    if (key === 'stickers') {
      // one sticker per character: prefer the png, skip old versions
      const byBase = {};
      names.filter(f => !/_old\./.test(f)).forEach(f => {
        const base = f.replace(/\.[a-z]+$/i, '');
        if (!byBase[base] || /\.png$/i.test(f)) byBase[base] = f;
      });
      names = Object.values(byBase);
    }
    if (!el.isConnected) return; // page changed while loading
    if (isStatic() && !names.length) { el.closest('.card').remove(); continue; }
    el.innerHTML = names.length
      ? names.map(f => `<figure><img src="${src(dir, f)}" alt="" loading="lazy"><figcaption>${esc(nice(f))}</figcaption></figure>`).join('')
      : `<p class="muted small">${store.online ? 'nothing here yet' : 'start the studio server to see these'}</p>`;
  }
}
