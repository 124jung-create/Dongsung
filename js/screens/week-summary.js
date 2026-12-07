// 요약 미리보기·복사 (M8) — 학생이 묶음을 켜고 끄고 글을 고친 뒤, 켠 것만 복사한다. 앱은 아무것도 대신 보내지 않는다.
// 복사: navigator.clipboard.writeText → 안 되면 글을 선택(+ 옛 방식 복사) → 그래도 안 되면 "길게 눌러 복사" 안내.
// 글은 모두 textarea의 value / textContent로만 다룬다(HTML로 해석하지 않음).
import { h } from '../ui/dom.js';
import { messages } from '../../data/messages.js';
import { today } from '../core/clock.js';
import { weekRangeText, formatShort } from '../core/dates.js';
import { loadProfile } from '../core/store.js';
import { resolveHabits, labelForId } from '../core/habits.js';
import { loadDays } from '../core/days.js';
import { loadTasks } from '../core/tasks.js';
import { loadWeeks, applyAndSave, getWeek, setSent } from '../core/weeks.js';
import { setStatus } from '../ui/save-status.js';
import { buildSummary, composeSummary, SECTION_TEXT_MAX } from '../core/summary.js';
import { resolveWeekKey } from './week-review.js';
import { storageNote } from '../ui/storage-note.js';

/** 칸 높이(rows): 줄바꿈 수 + 긴 줄이 접혀서 생기는 줄까지 넉넉히(글자 크게·좁은 화면에서도 칸 안에서 스크롤이 생기지 않게) */
export function rowsFor(text, cap = 30) {
  const lines = String(text).split('\n').reduce((sum, l) => sum + Math.max(1, Math.ceil(Array.from(l).length / 14)), 0);
  return Math.min(cap, Math.max(3, lines + 1));
}

export function weekSummaryScreen(ctx) {
  const m = messages.weekSummary;
  const t = today();
  const weekKey = resolveWeekKey(ctx, t);
  const profile = loadProfile();
  let weeks = loadWeeks();
  const week = getWeek(weeks, weekKey);
  const summary = buildSummary({
    weekKey, week, days: loadDays(), tasks: loadTasks(), habitOrder: resolveHabits(profile).map((x) => x.id),
    labelFor: (id) => labelForId(profile, id), todayKey: t,
  });
  const enabled = {};
  const edits = {};

  const root = h('section', { class: 'screen' }, h('h1', { class: 'screen__title', tabindex: '-1' }, messages.screens.weekSummary), h('p', { class: 'week-range', id: 'week-range' }, weekRangeText(weekKey)));
  const note = storageNote();
  if (note) root.append(note);

  if (summary.sections.length === 0) {
    root.append(
      h('p', { class: 'card card--soft', id: 'summary-nothing' }, m.nothing),
      h('a', { class: 'btn btn--main btn--primary', href: `#/week/review?week=${weekKey}`, id: 'summary-to-review' }, m.toReview),
    );
    return root;
  }

  root.append(h('p', { class: 'lead' }, m.intro));

  const status = h('p', { class: 'note', id: 'summary-status', role: 'status', 'aria-live': 'polite' });
  const preview = h('textarea', { id: 'summary-text', class: 'text-input summary-preview', readonly: true, 'aria-label': m.previewLabel, spellcheck: 'false' });
  const copyBtn = h('button', { type: 'button', class: 'btn btn--main btn--primary', id: 'summary-copy' }, m.copy);

  const current = () => composeSummary(summary, { enabled, edits });
  function refresh() {
    const text = current();
    preview.value = text || m.previewEmpty;
    preview.setAttribute('rows', String(rowsFor(text || m.previewEmpty, 40)));
    if (text) copyBtn.removeAttribute('aria-disabled');
    else copyBtn.setAttribute('aria-disabled', 'true');
    status.textContent = '';
  }

  // 묶음마다 켜기/끄기 + 글 고치기
  const secBox = h('section', { class: 'card', id: 'summary-sections', 'aria-labelledby': 'summary-sections-title' }, h('h2', { class: 'card__title', id: 'summary-sections-title' }, m.sectionsTitle));
  for (const s of summary.sections) {
    const box = h('input', { type: 'checkbox', id: `sec-${s.id}`, class: 'sec-toggle__box', 'data-section': s.id, checked: true });
    const area = h('textarea', { id: `edit-${s.id}`, class: 'text-input', 'data-edit': s.id, maxlength: String(SECTION_TEXT_MAX), 'aria-label': m.editLabel(s.name), spellcheck: 'false', rows: String(rowsFor(s.text)) });
    area.value = s.text;
    box.addEventListener('change', () => { enabled[s.id] = box.checked; area.hidden = !box.checked; refresh(); });
    area.addEventListener('input', () => { edits[s.id] = area.value; area.setAttribute('rows', String(rowsFor(area.value))); refresh(); });
    secBox.append(h('div', { class: 'sec', 'data-sec': s.id }, h('label', { class: 'sec-toggle', for: `sec-${s.id}` }, box, h('span', { class: 'sec-toggle__name' }, s.name)), area));
  }
  root.append(secBox, h('p', { class: 'note', id: 'summary-privacy' }, m.privacyNote));

  // 복사 / 공유
  async function copy() {
    const text = current();
    if (!text) return;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        await navigator.clipboard.writeText(text);
        status.textContent = m.copied;
        return;
      }
    } catch (e) { /* 아래 대체 방식으로 */ }
    // 대체: 복사될 글을 통째로 선택해 둔다. 옛 방식 복사가 되면 "복사했어요", 아니면 길게 눌러 복사하도록 안내
    preview.focus();
    preview.select();
    preview.setSelectionRange(0, preview.value.length);
    let copied = false;
    try { copied = document.execCommand('copy') === true; } catch (e) { copied = false; }
    status.textContent = copied ? m.copied : m.selected;
  }
  copyBtn.addEventListener('click', copy);

  const canShare = typeof navigator.share === 'function';
  const shareBtn = canShare ? h('button', { type: 'button', class: 'btn btn--main', id: 'summary-share' }, m.share) : null;
  if (shareBtn) {
    shareBtn.addEventListener('click', async () => {
      const text = current();
      if (!text) return;
      try {
        await navigator.share({ text });
        status.textContent = m.shared;
      } catch (e) {
        // 취소든 실패든 자동으로 복사하지 않는다(학생이 [복사하기]를 직접 누른다)
        status.textContent = e && e.name === 'AbortError' ? m.shareCanceled : m.shareFailed;
      }
    });
  }

  root.append(
    h('section', { class: 'card', id: 'summary-preview', 'aria-labelledby': 'summary-preview-title' }, h('h2', { class: 'card__title', id: 'summary-preview-title' }, m.previewTitle), preview),
    copyBtn,
    shareBtn,
    status,
    h('p', { class: 'note', id: 'summary-classroom' }, m.classroomNote),
  );

  // 보냈어요 표시(학생이 직접)
  const sentBox = h('div', { class: 'card', id: 'summary-sent' });
  const sentStatus = h('p', { class: 'note', id: 'summary-sent-status', role: 'status', 'aria-live': 'polite' });
  /** 누르는 순간의 오늘(보낸 날짜)·최신 저장값으로 이 주의 보낸 표시만 바꾼다 */
  function markSent(clear) {
    const now = today();
    const out = applyAndSave((latest) => setSent({ weeks: latest, weekKey, sent: clear ? null : now, today: now }));
    weeks = out.weeks;
    if (out.rejected) setStatus(sentStatus, m.cannotSave, true);
    else setStatus(sentStatus, out.saved ? '' : messages.saveFailedNow, true);
    renderSent();
  }
  function renderSent() {
    while (sentBox.firstChild) sentBox.removeChild(sentBox.firstChild);
    const sentAt = getWeek(weeks, weekKey).review.sentAt;
    if (sentAt) {
      sentBox.append(
        h('p', { class: 'sent-done', id: 'summary-sent-text' }, m.sentDone(formatShort(sentAt))),
        h('button', { type: 'button', class: 'btn btn--small', id: 'summary-sent-clear', onclick: () => markSent(true) }, m.sentClear),
      );
    } else {
      sentBox.append(
        h('button', { type: 'button', class: 'btn', id: 'summary-sent-btn', onclick: () => markSent(false) }, m.sent),
        h('p', { class: 'note' }, m.sentHint),
      );
    }
    sentBox.append(sentStatus);
  }
  renderSent();
  root.append(sentBox,h('a', { class: 'btn', href: `#/week/review?week=${weekKey}`, id: 'summary-to-review' }, m.toReview));
  refresh();
  return root;
}
