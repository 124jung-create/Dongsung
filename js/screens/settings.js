// 설정 (M9) — 생활 항목 바꾸기 · 화면 모양 · 강조 색 · 글자 크기 · 기록 보관(백업·가져오기·지우기). 바꾸면 바로 저장된다.
import { h } from '../ui/dom.js';
import { messages } from '../../data/messages.js';
import { store, loadProfile, saveProfile, ACCENTS, BASE_ACCENTS, THEMES, TEXT_SIZES } from '../core/store.js';
import { unlocked } from '../core/plant.js';
import { applySettings } from '../ui/theme.js';
import { createHabitPicker } from '../ui/habit-picker.js';
import { storageNote } from '../ui/storage-note.js';
import { setStatus } from '../ui/save-status.js';
import { footerLinks } from '../ui/footer-links.js';
import { dataCards } from './settings-data.js';

function optionGroup({ legend, name, options, labels, current, onPick }) {
  const group = h('fieldset', { class: 'options' }, h('legend', { class: 'options__legend' }, legend));
  options.forEach((value) => {
    const id = `${name}-${value}`;
    const input = h('input', { type: 'radio', name, id, value, class: 'options__input' });
    if (value === current) input.checked = true;
    input.addEventListener('change', () => onPick(value));
    group.append(
      h('div', { class: 'options__item' }, input, h('label', { class: 'options__label', for: id }, labels[value])),
    );
  });
  return group;
}

/** flash: 기록이 바뀐 직후 화면 위에 보여 줄 알림 글(가져오기·되돌리기 결과) */
export function settingsScreen(ctx, flash = '') {
  const profile = loadProfile();
  const m = messages.settings;
  const saveStatus = h('p', { class: 'note', id: 'settings-save-status', role: 'status', 'aria-live': 'polite' });
  function persist(next) {
    // 저장이 안 되면 바로 알린다(단계 3의 saveFailedNow와 같은 문구)
    setStatus(saveStatus, saveProfile(next, store) ? '' : messages.saveFailedNow, true);
  }
  function update(key, value) {
    profile[key] = value;
    persist(profile);
    applySettings(profile);
  }

  // 항목은 규칙(3~6개)에 맞는 상태만 저장한다. 지난 기록은 그대로 남는다.
  const picker = createHabitPicker({
    entries: profile.habits,
    retired: profile.retired,
    lockMin: true,
    onChange: (s) => {
      if (!s.valid) return;
      profile.habits = s.entries;
      profile.retired = s.retired;
      persist(profile);
    },
  });

  // 처음 4색 + 화분이 자라며 열린 색(지금 쓰는 색은 항상 보인다)
  const open = [...BASE_ACCENTS, ...unlocked(profile.totalChecks, 'color'), profile.accent];
  const accents = ACCENTS.filter((a) => open.includes(a));

  const root = h('section', { class: 'screen' }, h('h1', { class: 'screen__title', tabindex: '-1' }, messages.screens.settings));
  const note = storageNote();
  if (note) root.append(note);
  if (flash) root.append(h('p', { class: 'card card--soft', id: 'settings-flash', role: 'status' }, flash));
  root.append(
    saveStatus,
    h('div', { class: 'card' }, h('h2', { class: 'card__title' }, m.habitsTitle), h('p', { class: 'note note--top' }, m.habitsNote), picker.el, h('p', { class: 'note' }, messages.picker.removedNote)),
    h(
      'div',
      { class: 'card' },
      h('h2', { class: 'card__title' }, m.lookTitle),
      optionGroup({ legend: m.theme, name: 'theme', options: THEMES, labels: m.themeOptions, current: profile.theme, onPick: (v) => update('theme', v) }),
      optionGroup({ legend: m.accent, name: 'accent', options: accents, labels: m.accentOptions, current: profile.accent, onPick: (v) => update('accent', v) }),
      accents.length < ACCENTS.length ? h('p', { class: 'note', id: 'accent-more' }, m.accentMore) : null,
      optionGroup({ legend: m.textSize, name: 'textSize', options: TEXT_SIZES, labels: m.textSizeOptions, current: profile.textSize, onPick: (v) => update('textSize', v) }),
      h('p', { class: 'note' }, m.savedNote),
    ),
    ...dataCards({
      onChanged: (text) => {
        // 기록이 통째로 바뀌었으므로 화면을 새로 그린다(옛 값이 남지 않게)
        const next = settingsScreen(ctx, text);
        root.replaceWith(next);
        const hd = next.querySelector('h1');
        if (hd) hd.focus({ preventScroll: true });
        window.scrollTo(0, 0);
      },
    }),
    footerLinks(),
  );
  return root;
}
