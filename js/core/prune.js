// 오래된 기록 정리 (PLAN 5.1) — 날짜별·주간 기록은 최근 200일만, 끝낸 과제는 끝낸 뒤 60일만 남긴다.
// 누적 체크 수(totalChecks)는 건드리지 않는다("누적은 줄지 않는다"). 안 끝낸 과제는 지우지 않는다.
// 기기 날짜가 갑자기 앞으로 크게 건너뛴 듯하면(가장 최근 기록보다 60일 넘게 뒤) 아무것도 지우지 않는다.
import { isValidKey, diffDays, fridayOf, isMondayKey } from './dates.js';
import { sanitizeTasks } from './tasks.js';
import { store } from './store.js';

export const KEEP_DAYS = 200;
export const KEEP_DONE_TASK_DAYS = 60;
export const CLOCK_GAP_DAYS = 60;

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const ago = (key, todayKey) => diffDays(key, todayKey); // 며칠 전인가(오늘이면 0)

/** 완료한 과제의 기준 날짜: 끝낸 날, 없으면 만든 날 */
const taskKey = (t) => (isValidKey(t.doneAt) ? t.doneAt : isValidKey(t.createdAt) ? t.createdAt : null);

/**
 * 정리할 것을 골라 돌려준다(저장은 하지 않는다).
 * 돌려주는 값: { days, weeks, tasks, removed: { days, weeks, tasks }, skipped: null | 'today' | 'gap' }
 */
export function pruneRecords({ days, weeks, tasks, todayKey }) {
  const d = isPlain(days) ? days : {};
  const w = isPlain(weeks) ? weeks : {};
  const t = Array.isArray(tasks) ? tasks : [];
  const none = { days: d, weeks: w, tasks: t, removed: { days: 0, weeks: 0, tasks: 0 } };
  if (!isValidKey(todayKey)) return { ...none, skipped: 'today' };

  const stamps = [...Object.keys(d), ...Object.keys(w), ...t.map(taskKey)].filter(isValidKey);
  const newest = stamps.sort().pop();
  if (newest && ago(newest, todayKey) > CLOCK_GAP_DAYS) return { ...none, skipped: 'gap' };

  const keepDays = {};
  for (const [k, v] of Object.entries(d)) if (!isValidKey(k) || ago(k, todayKey) < KEEP_DAYS) keepDays[k] = v;
  const keepWeeks = {};
  for (const [k, v] of Object.entries(w)) if (!isMondayKey(k) || ago(fridayOf(k), todayKey) < KEEP_DAYS) keepWeeks[k] = v;
  const keepTasks = t.filter((x) => {
    if (!x || x.done !== true) return true;
    const k = taskKey(x);
    return k === null || ago(k, todayKey) <= KEEP_DONE_TASK_DAYS;
  });
  return {
    days: keepDays,
    weeks: keepWeeks,
    tasks: keepTasks,
    removed: { days: Object.keys(d).length - Object.keys(keepDays).length, weeks: Object.keys(w).length - Object.keys(keepWeeks).length, tasks: t.length - keepTasks.length },
    skipped: null,
  };
}

/** 저장된 기록을 정리해서 바뀐 것만 저장한다. 앱을 열 때 한 번 부른다. */
export function pruneStore(todayKey, s = store) {
  const days = s.get('days', {});
  const weeks = s.get('weeks', {});
  const tasks = sanitizeTasks(s.get('tasks', []));
  const r = pruneRecords({ days, weeks, tasks, todayKey });
  if (r.removed.days > 0) s.set('days', r.days);
  if (r.removed.weeks > 0) s.set('weeks', r.weeks);
  if (r.removed.tasks > 0) s.set('tasks', r.tasks);
  return { removed: r.removed, skipped: r.skipped };
}
