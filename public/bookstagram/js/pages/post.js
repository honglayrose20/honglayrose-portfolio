import { store, esc, todayKey, fmt, parseDay, statusPill, saveCalendar, toast, openDialog, closeDialog, isStatic, fileUrl } from '../app.js';
import { STEPS, STEP, ensurePipeline, doneCount, approve, reopen } from '../pipeline.js';

const selected = {}; // postId -> step id being viewed
let post = null;
let saveTimer;

const find = id => store.calendar.posts.find(p => p.id === id);
const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);
const STATUS_TXT = { todo: 'to do', draft: 'draft', approved: 'approved' };

function queueSave() {
  clearTimeout(saveTimer);
  const el = document.querySelector('[data-saved]');
  if (el) el.textContent = 'saving…';
  saveTimer = setTimeout(async () => {
    const ok = await saveCalendar();
    const el2 = document.querySelector('[data-saved]');
    if (el2) el2.textContent = ok ? 'all changes saved' : 'not saved';
  }, 500);
}

// ---------- field rendering ----------
function value(step, f) {
  if (f.from) return post[f.from] ?? '';
  return step.data[f.key] ?? (f.type === 'checklist' ? {} : '');
}

function fieldHTML(def, step, f) {
  const id = `f-${def.id}-${f.key}`;
  const v = value(step, f);
  const lbl = `<label for="${id}">${esc(f.label)}</label>`;
  const ph = f.placeholder ? `placeholder="${esc(f.placeholder)}"` : '';
  const attrs = `id="${id}" data-key="${esc(f.key)}"`;
  switch (f.type) {
    case 'text':
      return `<div class="field">${lbl}<input ${attrs} value="${esc(v)}" ${ph}></div>`;
    case 'date':
      return `<div class="field">${lbl}<input ${attrs} type="date" value="${esc(v)}"></div>`;
    case 'textarea':
    case 'lines': {
      const counter = f.counter ? `<span class="small muted counter" data-counter="${f.counter}">${String(v).length} / ${f.counter}</span>` : '';
      return `<div class="field">${lbl}<textarea ${attrs} rows="${f.rows || 3}" ${ph}>${esc(v)}</textarea>${counter}</div>`;
    }
    case 'select':
      return `<div class="field">${lbl}<select ${attrs}><option value="">—</option>${Object.entries(f.options).map(([k, l]) =>
        `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`;
    case 'checklist':
      return `<div class="field"><span class="lbl">${esc(f.label)}</span><div class="checks">${f.items.map((item, i) =>
        `<label class="check"><input type="checkbox" data-key="${esc(f.key)}" data-item="${esc(item)}" ${v[item] ? 'checked' : ''}> <span>${esc(item)}</span></label>`).join('')}</div></div>`;
    case 'choice': {
      const opts = String(step.data[f.source] || '').split('\n').map(s => s.trim()).filter(Boolean);
      return `<div class="field" data-choice><span class="lbl">${esc(f.label)}</span>${opts.length ? `<div class="choices">${opts.map((o, i) =>
        `<label class="choice ${o === v ? 'on' : ''}"><input type="radio" name="${id}" data-key="${esc(f.key)}" value="${esc(o)}" ${o === v ? 'checked' : ''}> <span>${esc(o)}</span></label>`).join('')}</div>`
        : '<p class="small muted" style="margin:0">add hook ideas above, then pick one here</p>'}</div>`;
    }
    case 'shots': {
      if (isStatic()) return ''; // screenshots stay on this computer, never in the public copy
      const shots = Array.isArray(step.data.shots) ? step.data.shots : [];
      return `<div class="field"><span class="lbl">${esc(f.label)}</span>
        <div class="shots">${shots.map((path, i) => `<figure class="shot"><a href="${fileUrl(path)}" target="_blank" rel="noopener"><img src="${fileUrl(path)}" alt="analytics screenshot ${i + 1}"></a><button type="button" class="btn ghost" data-act="shot-del" data-i="${i}">remove</button></figure>`).join('')}</div>
        <label class="btn lilac" style="justify-self:start;cursor:pointer">+ add screenshot<input type="file" accept="image/png,image/jpeg,image/webp" data-shot-input hidden multiple></label>
        <p class="small muted" style="margin:0">saved to Studio/analytics on this computer only; the public copy never includes them</p></div>`;
    }
    case 'reviewlink': {
      const wd = isStatic() ? '' : post.workDir || step.data.workDir;
      return `<div class="field"><span class="lbl">${esc(f.label)}</span>${wd
        ? `<a class="btn lilac" style="justify-self:start" href="/${esc(wd)}/review/index.html" target="_blank" rel="noopener">open review dashboard ↗</a>`
        : '<p class="small muted" style="margin:0">appears once Claude starts the edit and sets the edit folder</p>'}</div>`;
    }
  }
  return '';
}

// ---------- page ----------
export function render(id) {
  post = find(id);
  if (!post) return `<section class="band paper soon-page"><h1 class="display">post not <span class="accent">found</span>.</h1><p><a class="btn primary" href="#production">back to production</a></p></section>`;
  const pl = ensurePipeline(post);
  const sel = selected[post.id] ||= pl.current;
  const def = STEP[sel];
  const step = pl.steps[sel];
  const today = todayKey();
  const done = doneCount(post);
  const last = store.calendar.posts.map(p => p.date).filter(d => d && d <= today).sort().pop();
  const untilPost = post.date ? daysBetween(today, post.date) : null;
  const hookStep = pl.steps.hook.data;
  const hook = hookStep.chosen || post.hook;
  const idx = STEPS.findIndex(s => s.id === sel);
  const blocked = STEPS.slice(0, idx).find(s => pl.steps[s.id].status !== 'approved');

  return `
  <section class="band paper">
    <a class="linkish" href="#production">← back to production</a>
    <div class="hero-grid" style="margin-top:14px">
      <div>
        <p class="kicker">${post.date ? 'posting ' + esc(fmt(post.date, { weekday: 'long', month: 'long', day: 'numeric' })) : 'no post date yet'} · ${statusPill(post.status)}</p>
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
          <h1 class="display" style="font-size:clamp(34px,4.6vw,54px)">${esc(post.title)}.</h1>
          <button class="btn ghost" data-act="rename">rename</button>
        </div>
        ${hook ? `<p class="quote"><span class="hl">${esc(hook)}</span></p>` : `<p class="small muted" style="margin-top:14px">your hook shows here once you pick one</p>`}
        ${post.book ? `<p class="byline">${esc(post.book)}</p>` : ''}
      </div>
      <div class="stats">
        <div class="card stat"><strong>${done}<small style="font-size:20px"> / ${STEPS.length}</small></strong><span>steps approved</span></div>
        <div class="card stat butter"><strong>${untilPost == null ? '—' : untilPost < 0 ? Math.abs(untilPost) + '<small style="font-size:18px"> d ago</small>' : untilPost + '<small style="font-size:18px"> d</small>'}</strong><span>${untilPost != null && untilPost < 0 ? 'past the post date' : 'until the post date'}</span></div>
        <div class="card stat butter" style="grid-column:span 2"><strong>${last ? daysBetween(last, today) + '<small style="font-size:18px"> d</small>' : '—'}</strong><span>since your last Reel on the calendar</span></div>
      </div>
    </div>
  </section>

  <section class="band lilac">
    <div class="steps" role="tablist" aria-label="Steps">
      ${STEPS.map((s, i) => {
        const st = pl.steps[s.id];
        const cls = st.status === 'approved' ? 'done' : s.id === pl.current ? 'now' : '';
        return `<button class="stepchip ${cls} ${s.id === sel ? 'sel' : ''}" role="tab" aria-selected="${s.id === sel}" data-step="${s.id}">
          <span class="n">${st.status === 'approved' ? '✓' : i + 1}</span>${esc(s.label)}${st.ask ? ' <span class="asked-dot" title="waiting for claude"></span>' : ''}</button>`;
      }).join('')}
    </div>

    <div class="card step-card">
      <span class="tape butter"></span>
      <div class="step-head">
        <div>
          <p class="kicker">step ${idx + 1} of ${STEPS.length} · <span class="st-${step.status}">${STATUS_TXT[step.status]}</span>${step.approvedOn ? ' · approved ' + esc(fmt(step.approvedOn, { month: 'short', day: 'numeric' })) : ''}</p>
          <h2 class="h2" style="margin:0">${esc(def.label)}</h2>
          <p class="muted" style="margin:6px 0 0">${esc(def.blurb)}</p>
        </div>
        <span class="small muted" data-saved>all changes saved</span>
      </div>

      ${step.ask ? `<div class="ask-box">
        <b>waiting for claude</b> · asked ${esc(fmt(step.ask.on, { month: 'short', day: 'numeric' }))}${step.ask.note ? `: “${esc(step.ask.note)}”` : ''}
        <span style="margin-left:auto;display:flex;gap:8px"><button class="btn" data-act="copy">copy message again</button><button class="btn ghost" data-act="cancel-ask">cancel</button></span>
      </div>` : ''}

      <div class="step-fields">${def.fields.map(f => fieldHTML(def, step, f)).join('')}</div>

      <div class="field" style="margin-top:6px"><label for="f-note">notes for claude (optional)</label>
        <textarea id="f-note" data-note rows="2" placeholder="e.g. make the hooks funnier, I want to mention the Starfall scene">${esc(step.note || '')}</textarea></div>

      <div class="dlg-actions" style="margin-top:16px">
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn lilac" data-act="ask">✎ ask claude ${step.status === 'approved' ? 'to change this' : 'to draft this'}</button>
        </div>
        <div class="right">
          ${step.status === 'approved'
            ? `<button class="btn" data-act="reopen">reopen for changes</button>${STEPS[idx + 1] ? `<button class="btn primary" data-step="${STEPS[idx + 1].id}">next step →</button>` : ''}`
            : blocked
              ? `<span class="small muted">approve <b>${esc(blocked.label)}</b> first</span>`
              : `<button class="btn primary" data-act="approve">✓ approve ${esc(def.label)}</button>`}
        </div>
      </div>
    </div>
  </section>`;
}

const askMessage = (def, note) =>
  `In my studio, please ${post.pipeline.steps[def.id].status === 'approved' ? 'change' : 'draft'} the "${def.label}" step for my post "${post.title}" (post id ${post.id}).${note ? ' ' + note : ''}`;

async function copy(text) {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}

export function mount(root) {
  if (!post) return;
  const pl = post.pipeline;
  const rerender = () => { const y = scrollY; root.innerHTML = render(post.id); scrollTo(0, y); };
  const sel = () => selected[post.id];

  root.addEventListener('input', e => {
    const t = e.target;
    const def = STEP[sel()];
    const step = pl.steps[sel()];
    if (t.dataset.note !== undefined) { step.note = t.value; return queueSave(); }
    const key = t.dataset.key; if (!key) return;
    const f = def.fields.find(x => x.key === key);
    if (f.type === 'checklist') {
      step.data[key] = { ...(step.data[key] || {}), [t.dataset.item]: t.checked };
    } else if (f.from) {
      post[f.from] = t.value || null;
      if (f.from === 'workDir') step.data.workDir = t.value;
    } else {
      step.data[key] = t.value;
    }
    if (f.counter) t.parentElement.querySelector('.counter').textContent = `${t.value.length} / ${f.counter}`;
    if (key === 'chosen') post.hook = t.value;
    if (step.status === 'todo') step.status = 'draft';
    queueSave();
  });
  // rebuild after picking a hook or editing the hook ideas, so the choices stay in step
  root.addEventListener('change', e => {
    const key = e.target.dataset.key;
    if (e.target.type === 'radio') return rerender();
    if (key === 'options') { // refresh only the pick-one list, so a click on another button still lands
      const def = STEP[sel()];
      const f = def.fields.find(x => x.type === 'choice');
      const el = root.querySelector('[data-choice]');
      if (f && el) el.outerHTML = fieldHTML(def, pl.steps[sel()], f);
    }
  });

  root.addEventListener('change', async e => {
    if (!e.target.matches('[data-shot-input]')) return;
    const files = [...e.target.files];
    const step = pl.steps[sel()];
    step.data.shots ||= [];
    let failed = 0;
    for (const file of files) {
      try {
        const r = await fetch(`/api/upload-image?post=${encodeURIComponent(post.id)}&name=${encodeURIComponent(file.name)}`,
          { method: 'POST', body: file, headers: { 'Content-Type': file.type || 'application/octet-stream' } });
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'upload failed');
        step.data.shots.push(j.file);
      } catch (err) { failed++; toast(err.message); }
    }
    await saveCalendar();
    if (files.length > failed) toast(`${files.length - failed} screenshot${files.length - failed > 1 ? 's' : ''} added`);
    rerender();
  });

  root.addEventListener('click', async e => {
    const b = e.target.closest('button'); if (!b) return;
    const def = STEP[sel()];
    const step = pl.steps[sel()];
    if (b.dataset.step) { selected[post.id] = b.dataset.step; rerender(); return; }
    switch (b.dataset.act) {
      case 'approve': {
        const next = approve(post, def.id);
        await saveCalendar();
        toast(`${def.label} approved`);
        if (next) selected[post.id] = next;
        rerender(); break;
      }
      case 'reopen':
        reopen(post, def.id); await saveCalendar(); rerender(); break;
      case 'ask': {
        step.ask = { on: todayKey(), note: (step.note || '').trim() };
        await saveCalendar();
        const ok = await copy(askMessage(def, step.ask.note));
        toast(ok ? 'message copied: paste it into Claude' : 'saved: tell Claude to check your studio');
        rerender(); break;
      }
      case 'copy': {
        const ok = await copy(askMessage(def, step.ask?.note));
        toast(ok ? 'copied' : 'could not copy'); break;
      }
      case 'shot-del': {
        const i = Number(b.dataset.i);
        step.data.shots.splice(i, 1);
        await saveCalendar(); rerender(); break;
      }
      case 'cancel-ask':
        delete step.ask; await saveCalendar(); rerender(); break;
      case 'rename':
        openDialog(`<p class="kicker">rename post</p>
          <div class="field"><label for="r-t">title</label><input id="r-t" value="${esc(post.title)}"></div>
          <div class="field"><label for="r-d">post date</label><input id="r-d" type="date" value="${esc(post.date || '')}"></div>
          <div class="dlg-actions"><span></span><div class="right"><button type="button" class="btn" data-close>cancel</button><button class="btn primary" id="r-ok">save</button></div></div>`,
          body => {
            body.querySelector('#r-t').focus();
            body.querySelector('#r-ok').addEventListener('click', async ev => {
              ev.preventDefault();
              post.title = body.querySelector('#r-t').value.trim() || post.title;
              post.date = body.querySelector('#r-d').value;
              await saveCalendar(); closeDialog(); rerender();
            });
          });
        break;
    }
  });
}
