import { store, esc, save, toast, openDialog, closeDialog, isStatic, fileUrl } from '../app.js';

const view = { folder: null, filter: 'all', q: '' };
const lib = () => store.broll;
const url = p => fileUrl(p); // wrapped: app.js finishes loading after this file
const secs = d => (Math.round(d * 10) / 10).toFixed(1) + ' s';
const FILTERS = { all: 'all', unused: 'never used', used: 'used in a reel', fav: 'favourites' };

function matches(c) {
  if (view.filter === 'unused' && c.usedIn?.length) return false;
  if (view.filter === 'used' && !c.usedIn?.length) return false;
  if (view.filter === 'fav' && !c.favorite) return false;
  if (view.q) {
    const hay = [c.description, c.folder, ...(c.tags || []), c.source].join(' ').toLowerCase();
    if (!view.q.toLowerCase().split(/\s+/).every(w => hay.includes(w))) return false;
  }
  return true;
}

function clipCard(c) {
  return `<button class="clip" data-clip="${esc(c.id)}" title="${esc(c.description || c.id)}">
    <img src="${url(c.thumb)}" alt="" loading="lazy">
    <span class="dur">${secs(c.duration)}</span>
    ${c.favorite ? '<span class="fav" aria-label="favourite">♥</span>' : ''}
    ${c.usedIn?.length ? `<span class="used">used ${c.usedIn.length}×</span>` : ''}
    <span class="cap">${esc(c.description || 'untagged')}</span>
  </button>`;
}

export function render() {
  const { folders = [], clips = [] } = lib();
  const shown = clips.filter(matches);
  const counts = Object.fromEntries(Object.keys(FILTERS).map(k => {
    const keep = view.filter; view.filter = k; const n = clips.filter(matches).length; view.filter = keep; return [k, n];
  }));
  const folder = folders.find(f => f.id === view.folder);
  const unsorted = clips.filter(c => c.folder === 'unsorted').length;

  return `
  <section class="band paper">
    <div class="cal-head">
      <div>
        <p class="kicker">your footage</p>
        <h1 class="display">b-roll <span class="accent">library</span>.</h1>
        <p class="quote" style="margin-top:12px"><span class="hl butter">no more digging through your camera roll.</span></p>
      </div>
      <div class="pill-stat"><span>clips</span><b>${clips.length}</b></div>
    </div>
  </section>

  <section class="band lilac">
    <div class="card dropzone" data-drop tabindex="0">
      <span class="tape"></span>
      <div>
        <b class="h3">drop videos here</b>
        <p class="small muted" style="margin:4px 0 0">or <label class="linkish"><input type="file" accept="video/*" multiple hidden data-pick>choose files</label>.
        They go to <code>B-roll/inbox</code>. Then tell Claude <b>"sort my b-roll"</b> and it cuts them into short clips, tags them and files them into folders.</p>
      </div>
      <div class="inbox" data-inbox></div>
    </div>

    <div class="lib-tools">
      <div class="cal-filters" style="margin:0">
        ${Object.entries(FILTERS).map(([k, l]) => `<button class="chip" data-filter="${k}" aria-pressed="${view.filter === k}">${l} <span class="count">${counts[k]}</span></button>`).join('')}
      </div>
      <input class="search" type="search" placeholder="search: acofas, smile, kindle…" value="${esc(view.q)}" data-search aria-label="Search clips">
    </div>

    ${folder || view.q ? `
      <div class="sec-title" style="margin-top:6px">
        <span class="h2" style="margin:0">${folder ? esc(folder.name) : 'search results'} <span class="count">${(folder ? shown.filter(c => c.folder === folder.id) : shown).length}</span></span>
        <button class="btn" data-folder="">← all folders</button>
      </div>
      <div class="clips">${(folder ? shown.filter(c => c.folder === folder.id) : shown).map(clipCard).join('') || '<p class="muted">no clips match</p>'}</div>
    ` : `
      <div class="folders">
        ${folders.filter(f => shown.some(c => c.folder === f.id))
          .sort((a, b) => (a.id === 'outtakes') - (b.id === 'outtakes'))
          .map(f => {
          const inside = shown.filter(c => c.folder === f.id);
          return `<button class="card folder f-${esc(f.color || 'cream')}" data-folder="${esc(f.id)}">
            <span class="fh"><b>${esc(f.name)}</b><span class="count">${inside.length}</span></span>
            <span class="mosaic">${inside.slice(0, 4).map(c => `<img src="${url(c.thumb)}" alt="" loading="lazy">`).join('')}</span>
          </button>`;
        }).join('') || '<p class="muted">no clips match</p>'}
      </div>
      ${view.filter === 'all' ? (() => {
        const empty = folders.filter(f => f.id !== 'unsorted' && !clips.some(c => c.folder === f.id));
        return empty.length ? `<p class="small muted" style="margin:18px 0 0">empty folders, ready for new footage: ${empty.map(f => `<span class="chip" style="box-shadow:none;cursor:default;padding:2px 10px">${esc(f.name)}</span>`).join(' ')}</p>` : '';
      })() : ''}
      ${unsorted ? `<p class="small" style="margin-top:14px"><b>${unsorted}</b> clips are waiting to be tagged. Tell Claude "sort my b-roll".</p>` : ''}
    `}
  </section>`;
}

function clipDialog(c, rerender) {
  c.usedIn ||= [];
  const { folders } = lib();
  const posts = [...store.calendar.posts].sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  const usedList = () => (c.usedIn || []).map(id => {
    const p = store.calendar.posts.find(x => x.id === id);
    return `<span class="chip" style="box-shadow:none">${esc(p?.title || id)} <button type="button" class="linkish" data-unuse="${esc(id)}" aria-label="remove">×</button></span>`;
  }).join('') || '<span class="small muted">not used yet</span>';

  openDialog(`
    <div class="clip-dlg">
      <video src="${url(c.file)}" poster="${url(c.thumb)}" autoplay muted loop playsinline controls></video>
      <div style="display:grid;gap:12px;align-content:start">
        <p class="kicker" style="margin:0">${esc(secs(c.duration))} · from <span title="${esc(c.source)}">${esc(c.source.split('/').pop())}</span> at ${Math.floor(c.start / 60)}:${String(Math.floor(c.start % 60)).padStart(2, '0')}</p>
        <div class="field"><label for="c-desc">what's in it</label><input id="c-desc" value="${esc(c.description)}"></div>
        <div class="field"><label for="c-folder">folder</label><select id="c-folder">${folders.map(f => `<option value="${esc(f.id)}" ${f.id === c.folder ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}</select></div>
        <div class="field"><label for="c-tags">tags (comma separated)</label><input id="c-tags" value="${esc((c.tags || []).join(', '))}"></div>
        <label class="check" style="justify-self:start"><input type="checkbox" id="c-fav" ${c.favorite ? 'checked' : ''}> <span>favourite</span></label>
        <div class="field"><span class="lbl">used in</span><div class="used-list" style="display:flex;flex-wrap:wrap;gap:6px">${usedList()}</div>
          <select id="c-use"><option value="">+ mark as used in a reel…</option>${posts.map(p => `<option value="${esc(p.id)}">${esc(p.title)}</option>`).join('')}</select></div>
        <p class="small muted" style="margin:0">file: <code>${esc(c.file)}</code> <button type="button" class="linkish" id="c-copy">copy path</button></p>
      </div>
    </div>
    <div class="dlg-actions"><span></span><div class="right"><button type="button" class="btn" data-close>close</button><button class="btn primary" id="c-save">save</button></div></div>`,
    body => {
      const refreshUsed = () => (body.querySelector('.used-list').innerHTML = usedList());
      body.querySelector('#c-use').addEventListener('change', e => {
        if (e.target.value && !c.usedIn.includes(e.target.value)) c.usedIn.push(e.target.value);
        e.target.value = ''; refreshUsed();
      });
      body.addEventListener('click', async e => {
        const u = e.target.closest('[data-unuse]');
        if (u) { c.usedIn = c.usedIn.filter(x => x !== u.dataset.unuse); refreshUsed(); }
        if (e.target.id === 'c-copy') {
          try { await navigator.clipboard.writeText(c.file); toast('path copied'); } catch { toast(c.file); }
        }
      });
      body.querySelector('#c-save').addEventListener('click', async e => {
        e.preventDefault();
        c.description = body.querySelector('#c-desc').value.trim();
        c.folder = body.querySelector('#c-folder').value;
        c.tags = body.querySelector('#c-tags').value.split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
        c.favorite = body.querySelector('#c-fav').checked;
        if (await save('broll')) toast('saved');
        closeDialog(); rerender();
      });
    });
}

// ---------- uploads ----------
function uploadOne(file, row) {
  return new Promise(resolve => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/upload?name=' + encodeURIComponent(file.name));
    xhr.upload.onprogress = e => { if (e.lengthComputable) row.querySelector('i').style.width = (e.loaded / e.total * 100) + '%'; };
    xhr.onload = () => {
      const ok = xhr.status === 200;
      row.classList.add(ok ? 'done' : 'failed');
      row.querySelector('em').textContent = ok ? 'in the inbox' : (JSON.parse(xhr.responseText || '{}').error || 'failed');
      resolve(ok);
    };
    xhr.onerror = () => { row.classList.add('failed'); row.querySelector('em').textContent = 'failed'; resolve(false); };
    xhr.send(file);
  });
}

async function showInbox(root) {
  const box = root.querySelector('[data-inbox]'); if (!box || isStatic()) return;
  try {
    const r = await fetch('/api/files?dir=' + encodeURIComponent('B-roll/inbox'));
    const files = r.ok ? (await r.json()).files : [];
    if (box.isConnected && !box.querySelector('.up')) {
      box.innerHTML = files.length ? `<p class="small" style="margin:0"><b>${files.length}</b> waiting in the inbox: ${files.map(esc).join(', ')}</p>` : '';
    }
  } catch { /* server offline */ }
}

async function uploadAll(files, root) {
  const vids = [...files].filter(f => /\.(mov|mp4|m4v)$/i.test(f.name));
  if (!vids.length) return toast('drop .mov or .mp4 videos');
  const box = root.querySelector('[data-inbox]');
  box.innerHTML = vids.map((f, i) => `<div class="up" data-up="${i}"><span>${esc(f.name)}</span><span class="bar"><i></i></span><em>uploading…</em></div>`).join('');
  let ok = 0;
  for (const [i, f] of vids.entries()) ok += await uploadOne(f, box.querySelector(`[data-up="${i}"]`));
  toast(`${ok} video${ok === 1 ? '' : 's'} added. Tell Claude "sort my b-roll"`);
}

export function mount(root) {
  const rerender = () => {
    const y = scrollY, q = root.querySelector('[data-search]');
    const focused = document.activeElement === q, pos = q?.selectionStart;
    root.innerHTML = render(); scrollTo(0, y); showInbox(root);
    if (focused) { const n = root.querySelector('[data-search]'); n.focus(); n.setSelectionRange(pos, pos); }
  };
  showInbox(root);

  root.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.filter) { view.filter = b.dataset.filter; rerender(); }
    else if (b.dataset.folder !== undefined) { view.folder = b.dataset.folder || null; if (!b.dataset.folder) view.q = ''; rerender(); scrollTo(0, root.querySelector('.lib-tools').offsetTop - 20); }
    else if (b.dataset.clip) { const c = lib().clips.find(x => x.id === b.dataset.clip); if (c) clipDialog(c, rerender); }
  });
  root.addEventListener('input', e => { if (e.target.dataset.search !== undefined) { view.q = e.target.value; rerender(); } });

  // hover to preview a clip
  root.addEventListener('mouseover', e => {
    const card = e.target.closest('.clip'); if (!card || card.querySelector('video')) return;
    const c = lib().clips.find(x => x.id === card.dataset.clip); if (!c) return;
    const v = Object.assign(document.createElement('video'), { src: url(c.file), muted: true, loop: true, playsInline: true, autoplay: true });
    card.prepend(v);
    card.addEventListener('mouseleave', () => v.remove(), { once: true });
  });

  // drag and drop uploads (delegated: the drop zone is redrawn on every filter change)
  root.addEventListener('change', e => { if (e.target.dataset.pick !== undefined) uploadAll(e.target.files, root); });
  ['dragenter', 'dragover'].forEach(t => root.addEventListener(t, e => {
    const zone = e.target.closest('[data-drop]'); if (!zone) return;
    e.preventDefault(); zone.classList.add('over');
  }));
  root.addEventListener('dragleave', e => {
    const zone = e.target.closest('[data-drop]');
    if (zone && !zone.contains(e.relatedTarget)) zone.classList.remove('over');
  });
  root.addEventListener('drop', e => {
    const zone = e.target.closest('[data-drop]'); if (!zone) return;
    e.preventDefault(); zone.classList.remove('over'); uploadAll(e.dataTransfer.files, root);
  });
}
