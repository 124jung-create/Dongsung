// 과제·수행평가 목록 (M6) — 마감 순. 지난 마감은 중립 회색 "정리할 것"으로, 끝낸 것은 접어 둔다.
// 지우기는 같은 자리에서 한 번만 확인한다. 글은 모두 textContent로만 넣는다.
import { h, clear } from '../ui/dom.js';
import { messages } from '../../data/messages.js';
import { today } from '../core/clock.js';
import { formatShort, dDayLabel } from '../core/dates.js';
import { loadTasks, saveTasks, setDone, removeTask, partitionTasks, subjectLabel } from '../core/tasks.js';
import { storageNote } from '../ui/storage-note.js';

export function tasksScreen() {
  const m = messages.tasks;
  const t = today();
  let tasks = loadTasks();
  let confirmId = null; // 지우기 확인 중인 과제
  const root = h('section', { class: 'screen' });

  function commit(next, focusKey) {
    tasks = next;
    saveTasks(tasks);
    confirmId = null;
    render(focusKey);
  }

  function textOf(task) {
    return `${subjectLabel(task.subject)} ${task.title}`;
  }

  function row(task, kind) {
    const text = textOf(task);
    let dueText = m.noDue;
    if (task.due) dueText = kind === 'upcoming' ? m.dueLine(formatShort(task.due), dDayLabel(task.due, t)) : formatShort(task.due);
    const info = h(
      'a',
      { class: 'task__main', href: `#/tasks/${task.id}` },
      h('span', { class: 'task__title' }, text),
      h('span', { class: 'task__meta' }, `${m.kind[task.kind]} · ${dueText}`),
    );
    const actions = h('div', { class: 'task__actions' });
    if (task.done) {
      actions.append(h('button', { type: 'button', class: 'btn btn--small', 'data-key': `undo-${task.id}`, 'aria-label': m.undoLabel(text), onclick: () => commit(setDone(tasks, task.id, false, t), `undo-${task.id}`) }, m.undo));
    } else {
      actions.append(h('button', { type: 'button', class: 'btn btn--small', 'data-key': `done-${task.id}`, 'aria-label': m.markDoneLabel(text), onclick: () => commit(setDone(tasks, task.id, true, t), 'tasks-add') }, m.markDone));
    }
    if (kind === 'overdue') {
      if (confirmId === task.id) {
        actions.append(
          h('span', { class: 'task__confirm', role: 'group', 'aria-label': m.confirmRemove },
            h('span', null, m.confirmRemove),
            h('button', { type: 'button', class: 'btn btn--small', 'data-key': `yes-${task.id}`, onclick: () => commit(removeTask(tasks, task.id), 'tasks-add') }, m.confirmYes),
            h('button', { type: 'button', class: 'btn btn--small', onclick: () => { confirmId = null; render(`rm-${task.id}`); } }, m.confirmNo)),
        );
      } else {
        actions.append(h('button', { type: 'button', class: 'btn btn--small', 'data-key': `rm-${task.id}`, 'aria-label': m.removeLabel(text), onclick: () => { confirmId = task.id; render(`yes-${task.id}`); } }, m.remove));
      }
    }
    const li = h('li', { class: `task${kind === 'overdue' ? ' task--overdue' : ''}${task.done ? ' task--done' : ''}`, 'data-task': task.id }, info);
    if (kind === 'overdue') li.append(h('p', { class: 'task__ask' }, m.overdueAsk));
    li.append(actions);
    return li;
  }

  function render(focusKey) {
    clear(root);
    root.append(h('h1', { class: 'screen__title', tabindex: '-1' }, m.title));
    const note = storageNote();
    if (note) root.append(note);
    root.append(h('a', { class: 'btn btn--primary', href: '#/tasks/new', id: 'tasks-add', 'data-key': 'tasks-add' }, m.add));
    const p = partitionTasks(tasks, t);
    if (tasks.length === 0) {
      root.append(h('p', { class: 'card card--soft', id: 'tasks-empty' }, m.empty));
    }
    if (p.upcoming.length) {
      root.append(h('section', { class: 'card', 'aria-labelledby': 'tasks-up' }, h('h2', { class: 'card__title', id: 'tasks-up' }, m.upcomingTitle), h('ul', { class: 'task-list', id: 'task-upcoming' }, p.upcoming.map((x) => row(x, 'upcoming')))));
    }
    if (p.overdue.length) {
      root.append(h('section', { class: 'card card--quiet', 'aria-labelledby': 'tasks-over' }, h('h2', { class: 'card__title', id: 'tasks-over' }, m.overdueTitle), h('ul', { class: 'task-list', id: 'task-overdue' }, p.overdue.map((x) => row(x, 'overdue')))));
    }
    if (p.done.length) {
      root.append(h('details', { class: 'card task-done', id: 'task-done' }, h('summary', null, m.doneTitle(p.done.length)), h('ul', { class: 'task-list' }, p.done.map((x) => row(x, 'done')))));
    }
    if (focusKey) {
      const el = root.querySelector(`[data-key="${focusKey}"]`);
      if (el) el.focus();
    }
  }

  render();
  return root;
}
