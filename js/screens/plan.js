// 오늘 밤 자습 계획 (M5) — 1~3개. 과제에서 고르기 / 추천 칩(과목 × 활동) / 직접 쓰기(30자).
// 누르는 즉시 저장한다. 글은 모두 textContent로만 넣는다(학생 입력을 HTML로 해석하지 않음).
import { h, clear } from '../ui/dom.js';
import { messages } from '../../data/messages.js';
import { subjects } from '../../data/subjects.js';
import { activities } from '../../data/study-chips.js';
import { classConfig } from '../../data/class-config.js';
import { today } from '../core/clock.js';
import { dDayLabel } from '../core/dates.js';
import { loadDays, saveDays } from '../core/days.js';
import { loadTasks, subjectLabel, partitionTasks } from '../core/tasks.js';
import { getPlan, addPlanItem, removePlanItem, MAX_PLAN, PLAN_TEXT_MAX } from '../core/plan.js';
import { storageNote } from '../ui/storage-note.js';

export function planScreen() {
  const m = messages.plan;
  const t = today();
  const back = classConfig.backfillDays;
  let days = loadDays();
  const tasks = loadTasks();
  let subjectId = null; // 추천 칩의 과목(안 골라도 됨)
  let draft = '';
  let error = '';
  const root = h('section', { class: 'screen' });

  function commit(next, focusKey) {
    days = next;
    saveDays(days);
    error = '';
    render(focusKey);
  }

  function tryAdd(text, taskId, focusKey, clearDraft) {
    const r = addPlanItem({ days, dateKey: t, text, taskId, today: t, back });
    if (!r.ok) {
      error = m.errors[r.error] || '';
      render('plan-error');
      return false;
    }
    if (clearDraft) draft = ''; // 다시 그리기 전에 비워야 새 입력칸이 비어서 나온다
    commit(r.days, focusKey);
    return true;
  }

  function render(focusKey) {
    clear(root);
    const items = getPlan(days, t);
    const full = items.length >= MAX_PLAN;
    root.append(h('h1', { class: 'screen__title', tabindex: '-1' }, m.title));
    const note = storageNote();
    if (note) root.append(note);
    root.append(h('p', { class: 'lead' }, m.hint));

    // 지금 정한 계획
    const list = h('ul', { class: 'plan-list', id: 'plan-list' });
    for (const p of items) {
      list.append(
        h(
          'li',
          { class: 'plan-item', 'data-plan': p.id },
          h('span', { class: 'plan-item__text' }, p.text),
          h('button', { type: 'button', class: 'btn btn--small', 'aria-label': m.removeLabel(p.text), 'data-key': `rm-${p.id}`, onclick: () => commit(removePlanItem({ days, dateKey: t, planId: p.id, today: t, back }), 'plan-input') }, m.remove),
        ),
      );
    }
    root.append(h('div', { class: 'card' }, h('h2', { class: 'card__title' }, m.listTitle), items.length ? list : h('p', { class: 'muted', id: 'plan-empty' }, m.listEmpty)));
    if (full) root.append(h('p', { class: 'note', id: 'plan-full' }, m.full));
    root.append(h('p', { class: 'form-error', id: 'plan-error', 'data-key': 'plan-error', role: 'alert', tabindex: '-1' }, error));

    // 1) 과제에서 고르기
    const open = partitionTasks(tasks, t);
    const pickable = [...open.upcoming, ...open.overdue].slice(0, 8);
    const taskBox = h('section', { class: 'card', 'aria-labelledby': 'plan-from-tasks' }, h('h2', { class: 'card__title', id: 'plan-from-tasks' }, m.fromTasksTitle));
    if (pickable.length === 0) {
      taskBox.append(h('p', { class: 'muted' }, m.fromTasksEmpty), h('a', { class: 'btn btn--small', href: '#/tasks/new' }, m.addTask));
    } else {
      for (const task of pickable) {
        const inPlan = items.some((p) => p.taskId === task.id);
        const label = `${subjectLabel(task.subject)} ${task.title}`;
        const due = task.due ? dDayLabel(task.due, t) : messages.tasks.noDue;
        taskBox.append(
          h(
            'button',
            {
              type: 'button', class: 'pick-task', 'data-task': task.id, 'data-key': `task-${task.id}`,
              'aria-pressed': inPlan ? 'true' : 'false', 'aria-disabled': !inPlan && full ? 'true' : null,
              onclick: () => { if (!inPlan && !full) tryAdd(label, task.id, `task-${task.id}`); },
            },
            h('span', { class: 'pick-task__text' }, label),
            h('span', { class: 'pick-task__due' }, inPlan ? m.taskInPlan : due),
          ),
        );
      }
    }
    root.append(taskBox);

    // 2) 추천 칩
    const chipBox = h('section', { class: 'card', 'aria-labelledby': 'plan-chips' }, h('h2', { class: 'card__title', id: 'plan-chips' }, m.chipsTitle));
    const subjRow = h('div', { class: 'chips', role: 'group', 'aria-label': m.chipsSubjectLegend });
    for (const s of subjects.filter((x) => x.study)) {
      subjRow.append(
        h('button', {
          type: 'button', class: 'chip chip--btn', 'data-subject': s.id, 'aria-pressed': subjectId === s.id ? 'true' : 'false',
          onclick: () => { subjectId = subjectId === s.id ? null : s.id; render(`subj-${s.id}`); },
          'data-key': `subj-${s.id}`,
        }, s.label),
      );
    }
    const actRow = h('div', { class: 'chips', role: 'group', 'aria-label': m.chipsActivityLegend });
    for (const a of activities) {
      const text = a.subject && subjectId ? `${subjectLabel(subjectId)} ${a.label}` : a.label;
      actRow.append(
        h('button', {
          type: 'button', class: 'chip chip--btn chip--act', 'data-activity': a.id, 'aria-disabled': full ? 'true' : null, 'data-key': `act-${a.id}`,
          onclick: () => { if (!full) tryAdd(text, null, `act-${a.id}`); },
        }, text),
      );
    }
    chipBox.append(h('p', { class: 'chip-legend' }, m.chipsSubjectLegend), subjRow, h('p', { class: 'chip-legend' }, m.chipsActivityLegend), actRow);
    root.append(chipBox);

    // 3) 직접 쓰기
    const input = h('input', {
      type: 'text', id: 'plan-input', class: 'text-input', maxlength: String(PLAN_TEXT_MAX), placeholder: m.customPlaceholder,
      autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'data-key': 'plan-input', 'aria-describedby': 'plan-hint',
    });
    input.value = draft;
    input.addEventListener('input', () => { draft = input.value; });
    const addBtn = h('button', {
      type: 'button', class: 'btn', id: 'plan-add', 'aria-disabled': full ? 'true' : null,
      onclick: () => {
        if (full) return;
        tryAdd(draft, null, 'plan-input', true);
      },
    }, m.add);
    input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); addBtn.click(); } });
    root.append(
      h('section', { class: 'card', 'aria-labelledby': 'plan-custom' }, h('h2', { class: 'card__title', id: 'plan-custom' }, m.customTitle), h('label', { class: 'field-label', for: 'plan-input' }, m.customLabel), input, h('p', { class: 'note', id: 'plan-hint' }, m.customHint), addBtn),
    );

    root.append(
      h('a', { class: 'btn btn--main btn--primary', href: '#/done', id: 'plan-finish' }, m.finish),
      h('p', { class: 'note note--center' }, m.savedNote),
    );

    if (focusKey) {
      const el = root.querySelector(`[data-key="${focusKey}"]`);
      if (el) el.focus({ preventScroll: false });
    }
  }

  render();
  return root;
}
