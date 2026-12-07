// 생활 항목 고르기 — 첫 실행(welcome)과 설정이 함께 쓴다.
// 기본 목록에서 3~6개 + 직접 만든 항목 최대 2개. 글자는 모두 textContent로만 넣는다.
import { h, clear } from './dom.js';
import { messages } from '../../data/messages.js';
import {
  baseHabitList, describeHabit, toggleBase, addCustom, removeCustom,
  countBase, countCustom, validateSelection, MIN_BASE, MAX_BASE, MAX_CUSTOM, CUSTOM_MAX_LEN,
} from '../core/habits.js';

/**
 * createHabitPicker({ entries, retired, lockMin, onChange })
 *  - lockMin: true면 기본 항목이 3개일 때 더 끌 수 없다(설정 화면: 항상 규칙에 맞는 상태만 저장)
 *  - onChange({ entries, retired, valid }) 를 바뀔 때마다 부른다
 */
export function createHabitPicker({ entries, retired, lockMin = false, onChange }) {
  const m = messages.picker;
  let state = { entries: [...entries], retired: [...retired] };
  let draft = '';
  let draftWhen = 'today';
  let error = '';
  const root = h('div', { class: 'picker' });

  function emit() {
    onChange({ entries: state.entries, retired: state.retired, valid: validateSelection(state.entries).ok });
  }

  function focusKey(key) {
    const el = root.querySelector(`[data-key="${key}"]`);
    if (el) el.focus();
  }

  function render(focus) {
    const base = countBase(state.entries);
    const custom = countCustom(state.entries);
    const full = base >= MAX_BASE;
    const atMin = lockMin && base <= MIN_BASE;
    clear(root);

    const defaults = baseHabitList();
    for (const [when, title] of [['lastNight', m.lastNightGroup], ['today', m.todayGroup]]) {
      const group = h('fieldset', { class: 'picker__group' }, h('legend', { class: 'picker__legend' }, title));
      for (const hab of defaults.filter((x) => x.when === when)) {
        const on = state.entries.some((e) => !e.custom && e.id === hab.id);
        const disabled = on ? atMin : full;
        const id = `pick-${hab.id}`;
        const input = h('input', { type: 'checkbox', class: 'pick__input', id, 'data-key': id });
        input.checked = on;
        if (disabled) input.disabled = true;
        input.addEventListener('change', () => {
          state = { ...state, entries: toggleBase(state.entries, hab.id) };
          error = '';
          render(id);
          emit();
        });
        group.append(
          h('div', { class: 'pick' }, input, h('label', { class: 'pick__label', for: id }, h('span', { class: 'pick__box', 'aria-hidden': 'true' }), h('span', null, hab.label))),
        );
      }
      root.append(group);
    }

    // 상태 줄: 0개일 때는 숫자를 보이지 않는다
    const status = h('p', { class: 'picker__status', role: 'status' });
    if (full) status.textContent = `${m.selectedCount(base)} ${m.maxNote}`;
    else if (atMin) status.textContent = `${m.selectedCount(base)} ${m.lockNote}`;
    else if (base > 0) status.textContent = m.selectedCount(base);
    root.append(status);

    // 직접 만든 항목
    const customBox = h('fieldset', { class: 'picker__group' }, h('legend', { class: 'picker__legend' }, m.customTitle));
    const mine = state.entries.map((e) => (e.custom ? describeHabit(e) : null)).filter(Boolean);
    if (mine.length) {
      const list = h('ul', { class: 'picker__custom-list' });
      for (const c of mine) {
        const key = `rm-${c.id}`;
        list.append(
          h(
            'li',
            { class: 'picker__custom' },
            h('span', { class: 'picker__custom-text' }, c.label, h('span', { class: 'picker__custom-when' }, ` · ${c.when === 'lastNight' ? m.whenLastNight : m.whenToday}`)),
            h('button', {
              type: 'button', class: 'btn btn--small', 'data-key': key, 'aria-label': m.removeLabel(c.label),
              onclick: () => {
                const r = removeCustom(state.entries, state.retired, c.id);
                state = { entries: r.entries, retired: r.retired };
                error = '';
                render('custom-input');
                emit();
              },
            }, m.remove),
          ),
        );
      }
      customBox.append(list);
    }
    if (custom < MAX_CUSTOM) {
      const input = h('input', {
        type: 'text', id: 'custom-input', 'data-key': 'custom-input', class: 'text-input',
        maxlength: String(CUSTOM_MAX_LEN), placeholder: m.customPlaceholder, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false',
        'aria-describedby': 'custom-hint custom-error',
      });
      input.value = draft;
      input.addEventListener('input', () => { draft = input.value; });
      const whenGroup = h('fieldset', { class: 'picker__when' }, h('legend', { class: 'visually-hidden' }, m.customWhenLegend));
      for (const [val, text] of [['today', m.whenToday], ['lastNight', m.whenLastNight]]) {
        const rid = `when-${val}`;
        const r = h('input', { type: 'radio', name: 'custom-when', id: rid, value: val, class: 'options__input' });
        r.checked = draftWhen === val;
        r.addEventListener('change', () => { draftWhen = val; });
        whenGroup.append(h('div', { class: 'options__item options__item--inline' }, r, h('label', { class: 'options__label options__label--small', for: rid }, text)));
      }
      const addBtn = h('button', {
        type: 'button', class: 'btn', 'data-key': 'custom-add',
        onclick: () => {
          const res = addCustom(state.entries, state.retired, draft, draftWhen);
          if (!res.ok) {
            error = m.errors[res.error] || '';
            render('custom-input');
            return;
          }
          state = { ...state, entries: res.entries };
          draft = '';
          error = '';
          render(custom + 1 < MAX_CUSTOM ? 'custom-input' : 'custom-add-gone');
          emit();
        },
      }, m.add);
      input.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter') { ev.preventDefault(); addBtn.click(); }
      });
      customBox.append(
        h('label', { class: 'field-label', for: 'custom-input' }, m.customLabel),
        input,
        h('p', { class: 'note', id: 'custom-hint' }, m.customHint),
        whenGroup,
        h('p', { class: 'form-error', id: 'custom-error', role: 'alert' }, error),
        addBtn,
      );
    } else {
      customBox.append(h('p', { class: 'note' }, m.customLimit));
    }
    root.append(customBox);

    if (focus && focus !== 'custom-add-gone') focusKey(focus);
  }

  render();
  return {
    el: root,
    getState: () => ({ entries: state.entries, retired: state.retired, valid: validateSelection(state.entries).ok }),
  };
}
