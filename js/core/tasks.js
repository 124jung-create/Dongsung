// 과제·수행평가 목록 (M6) — dorm:v1:tasks = [ { id, subject, title, kind, due, done, doneAt, createdAt } ]
// 모든 날짜는 "YYYY-MM-DD"(기기 현지 날짜). 함수는 새 배열을 돌려주는 순수 함수이고 저장은 호출한 쪽이 한다.
// 마감일(due)은 비워 둘 수 있다(null) — 계획 6.1의 모양에 없는 값은 아니며, 마감일을 모르는 과제를 위한 것.
import { subjects } from '../../data/subjects.js';
import { isValidKey, diffDays } from './dates.js';
import { cleanText } from './text.js';
import { store } from './store.js';

export const TITLE_MAX = 30;
export const KINDS = ['homework', 'performance'];
const SUBJECT_IDS = new Set(subjects.map((s) => s.id));

export function subjectLabel(id) {
  const s = subjects.find((x) => x.id === id);
  return s ? s.label : '기타';
}

/** 저장된 과제 한 개를 믿을 수 있는 모양으로. 쓸 수 없으면 null */
export function sanitizeTask(t) {
  if (!t || typeof t !== 'object' || typeof t.id !== 'string' || !t.id) return null;
  const title = cleanText(t.title, TITLE_MAX);
  if (!title) return null;
  const done = t.done === true;
  return {
    id: t.id,
    subject: SUBJECT_IDS.has(t.subject) ? t.subject : 'etc',
    title,
    kind: KINDS.includes(t.kind) ? t.kind : 'homework',
    due: isValidKey(t.due) ? t.due : null,
    done,
    doneAt: done && isValidKey(t.doneAt) ? t.doneAt : null,
    createdAt: isValidKey(t.createdAt) ? t.createdAt : null,
  };
}

export function sanitizeTasks(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    const t = sanitizeTask(raw);
    if (!t || seen.has(t.id)) continue;
    seen.add(t.id);
    out.push(t);
  }
  return out;
}

export function loadTasks(s = store) {
  return sanitizeTasks(s.get('tasks', []));
}
export function saveTasks(tasks, s = store) {
  return s.set('tasks', tasks);
}

function nextTaskId(tasks) {
  let max = 0;
  for (const t of tasks) {
    const m = /^t(\d+)$/.exec(t.id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return 't' + (max + 1);
}

/** 입력 검사. errors: { subject?: 'needSubject', title?: 'needTitle', due?: 'badDue' } */
export function validateTaskInput(input) {
  const errors = {};
  const subject = input && SUBJECT_IDS.has(input.subject) ? input.subject : null;
  if (!subject) errors.subject = 'needSubject';
  const title = cleanText(input && input.title, TITLE_MAX);
  if (!title) errors.title = 'needTitle';
  const kind = input && KINDS.includes(input.kind) ? input.kind : 'homework';
  let due = null;
  const rawDue = input && input.due;
  if (rawDue !== undefined && rawDue !== null && rawDue !== '') {
    if (isValidKey(rawDue)) due = rawDue;
    else errors.due = 'badDue';
  }
  return { ok: Object.keys(errors).length === 0, errors, value: { subject, title, kind, due } };
}

export function addTask(tasks, input, todayKey) {
  const v = validateTaskInput(input);
  if (!v.ok) return { ok: false, tasks, errors: v.errors, task: null };
  const task = { id: nextTaskId(tasks), ...v.value, done: false, doneAt: null, createdAt: todayKey };
  return { ok: true, tasks: [...tasks, task], errors: {}, task };
}

export function updateTask(tasks, id, input) {
  const cur = tasks.find((t) => t.id === id);
  if (!cur) return { ok: false, tasks, errors: { id: 'notFound' }, task: null };
  const v = validateTaskInput(input);
  if (!v.ok) return { ok: false, tasks, errors: v.errors, task: cur };
  const task = { ...cur, ...v.value };
  return { ok: true, tasks: tasks.map((t) => (t.id === id ? task : t)), errors: {}, task };
}

export function removeTask(tasks, id) {
  return tasks.filter((t) => t.id !== id);
}

/** 완료 / 되돌리기. 완료하면 완료한 날을 남기고, 되돌리면 지운다 */
export function setDone(tasks, id, done, todayKey) {
  return tasks.map((t) => (t.id === id ? { ...t, done: !!done, doneAt: done ? todayKey : null } : t));
}

/** 마감일 순(마감일 없는 것은 맨 뒤), 같으면 만든 날 → id 순 */
export function sortTasks(tasks) {
  const key = (t) => (t.due === null ? '9999-99-99' : t.due);
  return [...tasks].sort((a, b) => {
    const k = key(a).localeCompare(key(b));
    if (k !== 0) return k;
    const c = (a.createdAt || '').localeCompare(b.createdAt || '');
    return c !== 0 ? c : a.id.localeCompare(b.id, 'en', { numeric: true });
  });
}

/**
 * 목록 나누기: upcoming(안 끝났고 마감이 오늘 이후이거나 없음) · overdue(안 끝났고 마감이 지남) · done(끝낸 것, 최근 순)
 * 마감일 비교는 날짜 키로만 한다(시간대·UTC 변환 없음).
 */
export function partitionTasks(tasks, todayKey) {
  const open = tasks.filter((t) => !t.done);
  const upcoming = sortTasks(open.filter((t) => t.due === null || diffDays(todayKey, t.due) >= 0));
  const overdue = sortTasks(open.filter((t) => t.due !== null && diffDays(todayKey, t.due) < 0));
  const done = tasks.filter((t) => t.done).sort((a, b) => (b.doneAt || '').localeCompare(a.doneAt || '') || a.id.localeCompare(b.id, 'en', { numeric: true }));
  return { upcoming, overdue, done };
}

/** 마감이 가까운 순으로 n개(마감일이 있고 아직 안 지난 것만) — 홈 카드용 */
export function nearestUpcoming(tasks, todayKey, n) {
  return partitionTasks(tasks, todayKey).upcoming.filter((t) => t.due !== null).slice(0, n);
}
