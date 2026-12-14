// 나의 화분 (M14) — 누적 체크로 자란다. 시들거나 줄지 않는다. 나만 본다.
import { h, clear } from '../ui/dom.js';
import { messages } from '../../data/messages.js';
import { STAGES, STICKERS } from '../../data/plant.js';
import { store, loadProfile } from '../core/store.js';
import { plantState, unlocked } from '../core/plant.js';
import { loadExtras, updateExtras } from '../core/extras.js';
import { plantArt } from '../ui/plant-art.js';
import { storageNote } from '../ui/storage-note.js';
import { setStatus } from '../ui/save-status.js';

export function gardenScreen() {
  const m = messages.garden;
  const total = loadProfile().totalChecks;
  const state = plantState(total);
  const stickers = unlocked(total, 'sticker');
  const colors = unlocked(total, 'color');
  let current = loadExtras().garden.sticker;
  if (!stickers.includes(current)) current = null;

  const root = h('section', { class: 'screen screen--garden' }, h('h1', { class: 'screen__title', tabindex: '-1' }, messages.screens.garden));
  const note = storageNote();
  if (note) root.append(note);

  const art = h('div', { id: 'garden-art' }, plantArt(state.stage, current));
  const saveStatus = h('p', { class: 'note', id: 'garden-save-status', role: 'status', 'aria-live': 'polite' });
  const card = h('div', { class: 'card garden-now' },
    art,
    h('p', { class: 'done__total', id: 'garden-stage' }, m.now(state.stage.name)),
    total >= 1 ? h('p', { id: 'garden-total' }, messages.done.total(total)) : null,
    h('p', { id: 'garden-next' }, state.next ? m.next(state.toNext, state.next.name) : m.full),
    h('p', { class: 'note' }, m.never));
  root.append(card);

  // ---- 스티커 ----
  const stickerCard = h('div', { class: 'card', id: 'garden-stickers' }, h('h2', { class: 'card__title' }, m.stickersTitle));
  const list = h('div', { class: 'sticker-list' });
  function drawStickers() {
    clear(list);
    for (const id of stickers) {
      const on = current === id;
      list.append(h('button', {
        type: 'button', class: 'chip chip--btn sticker-btn', id: `sticker-${id}`, 'aria-pressed': on ? 'true' : 'false',
        onclick: () => {
          const next = on ? null : id;
          const r = updateExtras((x) => { x.garden.sticker = next; }, store);
          current = next;
          setStatus(saveStatus, r.saved ? '' : messages.saveFailedNow, true);
          clear(art);
          art.append(plantArt(state.stage, current));
          drawStickers();
          list.querySelector(`#sticker-${id}`).focus();
        },
      }, h('img', { src: `assets/plant/sticker-${id}.svg`, alt: '', width: '28', height: '28' }), on ? m.unstick(STICKERS[id].name) : m.stick(STICKERS[id].name)));
    }
  }
  if (stickers.length) { drawStickers(); stickerCard.append(list, saveStatus); } else stickerCard.append(h('p', { class: 'muted' }, m.stickersEmpty));
  root.append(stickerCard);

  // ---- 새로 열린 색 ----
  const colorCard = h('div', { class: 'card', id: 'garden-colors' }, h('h2', { class: 'card__title' }, m.colorsTitle));
  if (colors.length) {
    colorCard.append(
      h('ul', { class: 'plain-list' }, colors.map((c) => h('li', { 'data-color': c }, messages.settings.accentOptions[c]))),
      h('p', { class: 'note' }, m.colorsNote),
      h('a', { class: 'btn btn--small', href: '#/settings' }, m.toSettings));
  } else colorCard.append(h('p', { class: 'muted' }, m.colorsEmpty));
  root.append(colorCard);

  const upcoming = STAGES.slice(state.index + 1).find((s) => s.unlock);
  if (upcoming) {
    const u = upcoming.unlock;
    root.append(h('p', { class: 'note', id: 'garden-upcoming' }, u.type === 'sticker' ? m.nextSticker(upcoming.name, STICKERS[u.id].name) : m.nextColor(upcoming.name, messages.settings.accentOptions[u.id])));
  }
  root.append(h('p', { class: 'note' }, m.private), h('a', { class: 'btn btn--main', href: '#/' }, messages.done.toHome));
  return root;
}
