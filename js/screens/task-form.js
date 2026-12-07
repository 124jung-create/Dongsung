// 과제 추가·고치기. <form>을 쓰지 않고(CSP form-action 'none') 버튼으로 저장한다.
import { h } from '../ui/dom.js';
import { messages } from '../../data/messages.js';
import { subjects } from '../../data/subjects.js';
import { today } from '../core/clock.js';
import { addDays } from '../core/dates.js';
import { loadTasks, saveTasks, addTask, updateTask, removeTask, validateTaskInput, subjectLabel, TITLE_MAX } from '../core/tasks.js';
import { storageNote } from '../ui/storage-note.js';

export function taskFormScreen(ctx) {
  const m = messages.taskForm;
  const t = today();
  const id = ctx && ctx.params ? ctx.params.id : null;
  const isNew = !id || id === 'new';
  let tasks = loadTasks();
  const cur = isNew ? null : tasks.find((x) => x.id === id);

  const root = h('section', { class: 'screen' });
  if (!isNew && !cur) {
    root.append(
      h('h1', { class: 'screen__title', tabindex: '-1' }, m.editTitle),
      h('p', { class: 'card card--soft', id: 'task-notfound' }, m.notFound),
      h('a', { class: 'btn', href: '#/tasks' }, m.backToList),
    );
    return root;
  }

  const state = cur
    ? { subject: cur.subject, title: cur.title, kind: cur.kind, due: cur.due || '' }
    : { subject: '', title: '', kind: 'homework', due: '' };

  const subjectSel = h('select', { id: 'task-subject', class: 'text-input', 'aria-describedby': 'err-subject' },
    h('option', { value: '' }, m.subjectPlaceholder),
    subjects.map((s) => h('option', { value: s.id }, s.label)));
  subjectSel.value = state.subject;
  subjectSel.addEventListener('change', () => { state.subject = subjectSel.value; });

  const titleIn = h('input', {
    type: 'text', id: 'task-title', class: 'text-input', maxlength: String(TITLE_MAX), placeholder: m.titlePlaceholder,
    autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', 'aria-describedby': 'task-title-hint err-title',
  });
  titleIn.value = state.title;
  titleIn.addEventListener('input', () => { state.title = titleIn.value; });

  const dueIn = h('input', { type: 'date', id: 'task-due', class: 'text-input', 'aria-describedby': 'task-due-hint err-due' });
  dueIn.value = state.due;
  dueIn.addEventListener('input', () => { state.due = dueIn.value; });
  const setDue = (v) => { state.due = v; dueIn.value = v; };

  const kindRow = h('div', { class: 'chips', role: 'group', 'aria-label': m.kind });
  const kindBtns = Object.entries(messages.tasks.kind).map(([k, label]) => {
    const b = h('button', { type: 'button', class: 'chip chip--btn', 'data-kind': k, 'aria-pressed': state.kind === k ? 'true' : 'false' }, label);
    b.addEventListener('click', () => {
      state.kind = k;
      for (const x of kindBtns) x.setAttribute('aria-pressed', x.dataset.kind === k ? 'true' : 'false');
    });
    return b;
  });
  kindRow.append(...kindBtns);

  const quick = h('div', { class: 'chips' },
    h('button', { type: 'button', class: 'chip chip--btn', onclick: () => setDue(addDays(t, 1)) }, m.dueQuick.tomorrow),
    h('button', { type: 'button', class: 'chip chip--btn', onclick: () => setDue(addDays(t, 2)) }, m.dueQuick.dayAfter),
    h('button', { type: 'button', class: 'chip chip--btn', onclick: () => setDue(addDays(t, 7)) }, m.dueQuick.nextWeek),
    h('button', { type: 'button', class: 'chip chip--btn', onclick: () => setDue('') }, m.dueClear),
  );

  const errEls = {
    subject: h('p', { class: 'form-error', id: 'err-subject' }),
    title: h('p', { class: 'form-error', id: 'err-title' }),
    due: h('p', { class: 'form-error', id: 'err-due' }),
  };
  const save = () => {
    const input = { subject: state.subject, title: state.title, kind: state.kind, due: state.due };
    const v = validateTaskInput(input);
    for (const k of Object.keys(errEls)) errEls[k].textContent = v.errors[k] ? m.errors[v.errors[k]] : '';
    if (!v.ok) {
      const first = v.errors.subject ? subjectSel : v.errors.title ? titleIn : dueIn;
      first.focus();
      return;
    }
    const r = cur ? updateTask(tasks, cur.id, input) : addTask(tasks, input, t);
    if (!r.ok) return;
    tasks = r.tasks;
    saveTasks(tasks);
    location.hash = '#/tasks';
  };

  root.append(h('h1', { class: 'screen__title', tabindex: '-1' }, cur ? m.editTitle : m.newTitle));
  const note = storageNote();
  if (note) root.append(note);
  root.append(
    h('div', { class: 'card' },
      h('label', { class: 'field-label', for: 'task-subject' }, m.subject), subjectSel, errEls.subject,
      h('label', { class: 'field-label', for: 'task-title' }, m.titleLabel), titleIn,
      h('p', { class: 'note', id: 'task-title-hint' }, m.titleHint), errEls.title,
      h('p', { class: 'field-label' }, m.kind), kindRow,
      h('label', { class: 'field-label', for: 'task-due' }, m.due), dueIn, quick,
      h('p', { class: 'note', id: 'task-due-hint' }, m.dueHint), errEls.due,
    ),
    h('button', { type: 'button', class: 'btn btn--main btn--primary', id: 'task-save', onclick: save }, m.save),
    h('a', { class: 'btn', href: '#/tasks', id: 'task-cancel' }, m.cancel),
  );
  if (cur) {
    // 지우기는 같은 자리에서 한 번만 확인한다
    const tm = messages.tasks;
    const confirmBox = h('div', { class: 'task__confirm', id: 'task-confirm', role: 'group', 'aria-label': tm.confirmRemove, hidden: true },
      h('span', null, tm.confirmRemove),
      h('button', { type: 'button', class: 'btn btn--small', id: 'task-remove-yes', onclick: () => { saveTasks(removeTask(tasks, cur.id)); location.hash = '#/tasks'; } }, tm.confirmYes),
      h('button', { type: 'button', class: 'btn btn--small', id: 'task-remove-no', onclick: () => { confirmBox.hidden = true; removeBtn.hidden = false; removeBtn.focus(); } }, tm.confirmNo));
    const removeBtn = h('button', { type: 'button', class: 'btn btn--small', id: 'task-remove', 'aria-label': tm.removeLabel(`${subjectLabel(cur.subject)} ${cur.title}`), onclick: () => { removeBtn.hidden = true; confirmBox.hidden = false; document.getElementById('task-remove-yes').focus(); } }, tm.remove);
    root.append(h('div', { class: 'form-remove' }, removeBtn, confirmBox));
  }
  return root;
}
