// 주간 돌아보기 (M8) — 목표별 3단계, 잘한 점·바꿀 한 가지(한 줄), 선생님께(선택, 100자). 쓰는 대로 바로 저장한다.
// 안 누른 목표·안 쓴 칸은 그냥 비어 있다(실패 표시 없음). 글은 모두 textContent/value로만 다룬다.
import { h } from '../ui/dom.js';
import { messages } from '../../data/messages.js';
import { today } from '../core/clock.js';
import { mondayOf, addWeeks, weekRangeText, formatShort } from '../core/dates.js';
import {
  loadWeeks, applyAndSave, getWeek, getReviewDraft, canEditReview, setGoalResult, setReviewText, GOOD_MAX, CHANGE_MAX, TEACHER_MAX, REVIEW_WEEKS_BACK,
} from '../core/weeks.js';
import { storageNote } from '../ui/storage-note.js';
import { setStatus } from '../ui/save-status.js';

/** 쿼리의 week가 돌아볼 수 있는 주면 그 주, 아니면 이번 주 */
export function resolveWeekKey(ctx, todayKey) {
  const wanted = ctx && ctx.query ? ctx.query.week : null;
  return wanted && canEditReview(wanted, todayKey) ? wanted : mondayOf(todayKey);
}

export function weekReviewScreen(ctx) {
  const m = messages.weekReview;
  const t = today();
  const weekKey = resolveWeekKey(ctx, t);
  let weeks = loadWeeks();
  const w = getWeek(weeks, weekKey);
  const root = h('section', { class: 'screen' }, h('h1', { class: 'screen__title', tabindex: '-1' }, messages.screens.weekReview), h('p', { class: 'week-range', id: 'week-range' }, weekRangeText(weekKey)));
  const note = storageNote();
  if (note) root.append(note);

  // 이번 주·지난주·2주 전 고르기(날짜로 보여 준다). 홈 카드는 늘리지 않는다.
  const pick = h('nav', { class: 'card', id: 'review-pick', 'aria-labelledby': 'review-pick-title' }, h('h2', { class: 'card__title', id: 'review-pick-title' }, m.pickTitle));
  const picks = h('div', { class: 'chips', role: 'group', 'aria-labelledby': 'review-pick-title' });
  for (let i = 0; i <= REVIEW_WEEKS_BACK; i++) {
    const key = addWeeks(mondayOf(t), -i);
    picks.append(h('a', { class: 'chip chip--btn chip--act', href: `#/week/review?week=${key}`, 'data-week': key, 'aria-current': key === weekKey ? 'page' : null }, m.pickLabel(m.pickWeeks[i], weekRangeText(key))));
  }
  pick.append(picks);
  root.append(pick);
  if (w.review.sentAt) root.append(h('p', { class: 'card card--soft', id: 'review-sent' }, messages.weekSummary.sentDone(formatShort(w.review.sentAt))));

  // 저장 결과 한 줄(저장 실패는 바로 여기에 나온다)
  const status = h('p', { class: 'note', id: 'review-status', role: 'status', 'aria-live': 'polite' });
  root.append(status);

  /**
   * 누르는 순간의 오늘·최신 저장값을 다시 읽어 학생이 바꾼 것만 적용한다(화면을 연 때의 값으로 통째로 덮어쓰지 않음).
   * 날이 바뀌어 이 주를 더는 고칠 수 없으면 저장하지 않고 알린다.
   */
  function save(run) {
    const now = today();
    const out = applyAndSave((latest) => run(latest, now));
    weeks = out.weeks;
    if (out.rejected) { setStatus(status, m.cannotSave, true); return false; }
    if (!out.saved) setStatus(status, messages.saveFailedNow, true);
    else setStatus(status, mondayOf(now) !== mondayOf(t) ? m.weekChanged : '', true);
    return true;
  }

  // 목표별 3단계
  const goalBox = h('section', { class: 'card', id: 'review-goals', 'aria-labelledby': 'review-goals-title' }, h('h2', { class: 'card__title', id: 'review-goals-title' }, m.goalsTitle));
  if (w.goals.length === 0) goalBox.append(h('p', { class: 'muted', id: 'review-nogoals' }, m.noGoals));
  for (const g of w.goals) {
    const row = h('div', { class: 'review-item', role: 'group', 'aria-label': m.legend(g.text), 'data-goal': g.id }, h('p', { class: 'review-item__text' }, g.text));
    const btns = h('div', { class: 'review-item__choices' });
    for (const [val, label] of Object.entries(m.choices)) {
      const b = h('button', { type: 'button', class: 'chip chip--btn', 'data-value': val, 'aria-pressed': w.review.results[g.id] === val ? 'true' : 'false' }, label);
      b.addEventListener('click', () => {
        const was = b.getAttribute('aria-pressed') === 'true';
        if (!save((latest, now) => setGoalResult({ weeks: latest, weekKey, goalId: g.id, value: was ? null : val, today: now }))) return;
        for (const x of btns.children) x.setAttribute('aria-pressed', !was && x.dataset.value === val ? 'true' : 'false');
      });
      btns.append(b);
    }
    row.append(btns);
    goalBox.append(row);
  }
  root.append(goalBox);

  // 글 세 칸
  const field = (id, field_, label, max, multiline, placeholder, optionalNote) => {
    const attrs = { id, class: 'text-input', maxlength: String(max), autocomplete: 'off', spellcheck: 'false', 'data-field': field_, 'aria-describedby': 'review-text-hint' };
    if (placeholder) attrs.placeholder = placeholder;
    const el = multiline ? h('textarea', { ...attrs, rows: '3' }) : h('input', { ...attrs, type: 'text', autocapitalize: 'off' });
    el.value = getReviewDraft(weeks, weekKey, field_);
    el.addEventListener('input', () => {
      save((latest, now) => setReviewText({ weeks: latest, weekKey, field: field_, value: el.value, today: now }));
    });
    return h('div', { class: 'field' }, h('label', { class: 'field-label', for: id }, label, optionalNote ? ` ${optionalNote}` : ''), el);
  };
  root.append(
    h('section', { class: 'card', id: 'review-texts' },
      field('review-good', 'good', m.goodLabel, GOOD_MAX, false, m.goodPlaceholder),
      field('review-change', 'change', m.changeLabel, CHANGE_MAX, false, m.changePlaceholder),
      field('review-teacher', 'toTeacher', m.teacherLabel, TEACHER_MAX, true, '', m.teacherOptional),
      h('p', { class: 'note', id: 'review-text-hint' }, m.textHint)),
    h('a', { class: 'btn btn--main btn--primary', href: `#/week/summary?week=${weekKey}`, id: 'review-to-summary' }, m.toSummary),
    h('p', { class: 'note note--center' }, m.savedNote),
  );
  return root;
}
