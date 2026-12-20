import { esc } from '../app.js';

export function render(word, accent, blurb) {
  return `<section class="band paper soon-page">
    <p class="kicker">coming in a later round</p>
    <h1 class="display">${esc(word)} <span class="accent">${esc(accent)}</span>.</h1>
    <p class="muted">${esc(blurb)}</p>
    <a class="btn primary" href="#calendar">open the calendar for now</a>
  </section>`;
}
