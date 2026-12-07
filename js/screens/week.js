// 이번 주 목표 (M7) — 1~3개. 예시 칩 + 직접 쓰기(30자). 주중에 언제든 바꿀 수 있고, 누르는 즉시 저장한다.
// 위에는 지난주에 정한 "다음 주에 바꿀 한 가지"를 보여 준다. 글은 모두 textContent로만 넣는다.
import { h, clear } from '../ui/dom.js';
import { messages } from '../../data/messages.js';
import { goalExamples } from '../../data/goal-examples.js';
import { today } from '../core/clock.js';
import { mondayOf, weekRangeText } from '../core/dates.js';
import { loadWeeks, applyAndSave, getWeek, addGoal, removeGoal, lastWeekChange, pendingLastWeek, MAX_GOALS, GOAL_MAX } from '../core/weeks.js';
import { storageNote } from '../ui/storage-note.js';

export function weekScreen() {
  const m = messages.week;
  let weekKey = mondayOf(today());
  let weeks = loadWeeks();
  let draft = '';
  let error = '';
  let notice = ''; // 화면을 열어 둔 채 새 주가 시작됐을 때
  let saveMsg = ''; // 저장에 실패했을 때
  const root = h('section', { class: 'screen' });

  /**
   * 누르는 순간의 오늘·최신 저장값으로 다시 확인해서 적용한다(화면을 연 때의 날짜·값을 믿지 않는다).
   * 새 주가 시작됐으면 저장하지 않고 새 주로 바꿔 알린다(쓰던 글은 그대로).
   */
  function act(run) {
    const now = today();
    if (mondayOf(now) !== weekKey) {
      weekKey = mondayOf(now);
      weeks = loadWeeks();
      notice = m.weekChanged;
      return { moved: true };
    }
    const out = applyAndSave((latest) => run(latest, now));
    weeks = out.weeks;
    notice = '';
    saveMsg = out.rejected || out.saved ? '' : messages.saveFailedNow;
    return { moved: false };
  }

  function tryAdd(text, focusKey, clearDraft) {
    let r = null;
    const a = act((latest, now) => { r = addGoal({ weeks: latest, weekKey, text, today: now }); return r.ok ? r.weeks : latest; });
    if (a.moved) { error = ''; render(focusKey); return false; }
    if (!r.ok) {
      error = m.errors[r.error] || '';
      render('goal-error');
      return false;
    }
    error = '';
    if (clearDraft) draft = ''; // 다시 그리기 전에 비워야 새 입력칸이 비어서 나온다
    render(focusKey);
    return true;
  }

  function tryRemove(goalId) {
    act((latest, now) => removeGoal({ weeks: latest, weekKey, goalId, today: now }));
    error = '';
    render('goal-input');
  }

  function render(focusKey) {
    clear(root);
    const goals = getWeek(weeks, weekKey).goals;
    const full = goals.length >= MAX_GOALS;
    root.append(h('h1', { class: 'screen__title', tabindex: '-1' }, messages.screens.week), h('p', { class: 'week-range', id: 'week-range' }, weekRangeText(weekKey)));
    const note = storageNote();
    if (note) root.append(note);
    if (notice) root.append(h('p', { class: 'storage-note', id: 'week-changed', role: 'status' }, notice));
    if (saveMsg) root.append(h('p', { class: 'storage-note', id: 'save-status', role: 'status' }, saveMsg));

    const last = lastWeekChange(weeks, weekKey);
    if (last) {
      root.append(h('section', { class: 'card card--soft', id: 'week-lastchange', 'aria-labelledby': 'week-lastchange-title' }, h('h2', { class: 'card__title', id: 'week-lastchange-title' }, m.lastChangeTitle), h('p', { class: 'week-lastchange__text' }, last)));
    }
    root.append(h('p', { class: 'lead' }, m.hint));

    const list = h('ul', { class: 'plan-list', id: 'goal-list' });
    for (const g of goals) {
      list.append(h('li', { class: 'plan-item', 'data-goal': g.id },
        h('span', { class: 'plan-item__text' }, g.text),
        h('button', { type: 'button', class: 'btn btn--small', 'data-key': `rm-${g.id}`, 'aria-label': m.removeLabel(g.text), onclick: () => tryRemove(g.id) }, m.remove)));
    }
    root.append(h('section', { class: 'card', 'aria-labelledby': 'goal-list-title' }, h('h2', { class: 'card__title', id: 'goal-list-title' }, m.listTitle), goals.length ? list : h('p', { class: 'muted', id: 'goal-empty' }, m.listEmpty), h('p', { class: 'note' }, m.changeNote)));
    if (full) root.append(h('p', { class: 'note', id: 'goal-full' }, m.full));
    root.append(h('p', { class: 'form-error', id: 'goal-error', 'data-key': 'goal-error', role: 'alert', tabindex: '-1' }, error));

    // 예시 칩 먼저, 직접 쓰기는 그 뒤에
    const chips = h('div', { class: 'chips', role: 'group', 'aria-label': m.chipsTitle });
    for (const ex of goalExamples) {
      const inGoals = goals.some((g) => g.text.toLowerCase() === ex.text.toLowerCase());
      chips.append(h('button', {
        type: 'button', class: 'chip chip--btn chip--act', 'data-example': ex.id, 'data-key': `ex-${ex.id}`,
        'aria-pressed': inGoals ? 'true' : 'false', 'aria-disabled': !inGoals && full ? 'true' : null,
        onclick: () => { if (!inGoals && !full) tryAdd(ex.text, `ex-${ex.id}`, false); },
      }, ex.text));
    }
    root.append(h('section', { class: 'card', 'aria-labelledby': 'goal-chips' }, h('h2', { class: 'card__title', id: 'goal-chips' }, m.chipsTitle), chips, h('p', { class: 'note' }, m.howHint)));

    const input = h('input', {
      type: 'text', id: 'goal-input', class: 'text-input', maxlength: String(GOAL_MAX), placeholder: m.customPlaceholder,
      autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'data-key': 'goal-input', 'aria-describedby': 'goal-hint',
    });
    input.value = draft;
    input.addEventListener('input', () => { draft = input.value; });
    const addBtn = h('button', { type: 'button', class: 'btn', id: 'goal-add', 'aria-disabled': full ? 'true' : null, onclick: () => { if (!full) tryAdd(draft, 'goal-input', true); } }, m.add);
    input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); addBtn.click(); } });
    root.append(h('section', { class: 'card', 'aria-labelledby': 'goal-custom' }, h('h2', { class: 'card__title', id: 'goal-custom' }, m.customTitle), h('label', { class: 'field-label', for: 'goal-input' }, m.customLabel), input, h('p', { class: 'note', id: 'goal-hint' }, m.customHint), addBtn));

    const pending = pendingLastWeek(weeks, today());
    root.append(h('a', { class: 'btn btn--main btn--primary', href: '#/week/review', id: 'week-to-review' }, m.toReview));
    if (pending) root.append(h('a', { class: 'btn btn--main', href: `#/week/review?week=${pending}`, id: 'week-to-review-last' }, m.toReviewPast));
    root.append(h('p', { class: 'note note--center' }, m.savedNote));

    if (focusKey) {
      const el = root.querySelector(`[data-key="${focusKey}"]`);
      if (el) el.focus();
    }
  }

  render();
  return root;
}
