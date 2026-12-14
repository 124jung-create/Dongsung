// 오래된 기록 정리 (PLAN 5.1) — 날짜별·주간 기록은 최근 200일만, 끝낸 과제는 끝낸 뒤 60일만 남긴다.
// 누적 체크 수(totalChecks)는 건드리지 않는다("누적은 줄지 않는다"). 안 끝낸 과제는 지우지 않는다.
// 기기 날짜가 갑자기 앞으로 크게 건너뛴 듯하면(가장 최근 기록보다 60일 넘게 뒤) 아무것도 지우지 않고 '멈춤' 상태를 저장한다(dorm:v1:hold).
// 멈춤 상태에서는 그 날짜로 새 기록이 생겨도 다시 지우지 않는다. 풀리는 경우는 둘:
//  ① 날짜가 멈추기 전 마지막 기록 근처(60일 안)로 돌아온 때  ② 학생이 설정에서 '날짜가 맞아요, 정리하기'를 확인한 때
import { isValidKey, diffDays, fridayOf, isMondayKey } from './dates.js';
import { sanitizeTasks } from './tasks.js';
import { loadExtras, pruneExtras } from './extras.js';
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
 * extras(AI 반응·칭찬 👍)의 날짜도 날짜 이상 판단에 쓴다 — 그것만 남은 기기에서도 같은 기준.
 * 돌려주는 값: { days, weeks, tasks, removed, skipped: null|'today'|'gap'|'hold', hold: 저장할 멈춤 상태|null }
 */
export function pruneRecords({ days, weeks, tasks, extras = null, todayKey, hold = null }) {
  const d = isPlain(days) ? days : {};
  const w = isPlain(weeks) ? weeks : {};
  const t = Array.isArray(tasks) ? tasks : [];
  const held = isPlain(hold) && isValidKey(hold.newest) && isValidKey(hold.at) ? hold : null;
  const none = { days: d, weeks: w, tasks: t, removed: { days: 0, weeks: 0, tasks: 0 }, hold: held };
  if (!isValidKey(todayKey)) return { ...none, skipped: 'today' };

  if (held) {
    if (Math.abs(ago(held.newest, todayKey)) > CLOCK_GAP_DAYS) return { ...none, skipped: 'hold' };
  } else {
    const x = isPlain(extras) ? extras : null;
    const stamps = [
      ...Object.keys(d), ...Object.keys(w), ...t.map(taskKey),
      ...(x ? [...Object.values(x.coach.feedback).map((f) => f.at), ...Object.keys(x.praise.likes)] : []),
    ].filter(isValidKey);
    const newest = stamps.sort().pop();
    if (newest && ago(newest, todayKey) > CLOCK_GAP_DAYS) return { ...none, skipped: 'gap', hold: { at: todayKey, newest } };
  }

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
    hold: null,
  };
}

/** 저장된 기록을 정리해서 바뀐 것만 저장한다. 앱을 열 때 한 번 부른다. */
export function pruneStore(todayKey, s = store) {
  const days = s.get('days', {});
  const weeks = s.get('weeks', {});
  const tasks = sanitizeTasks(s.get('tasks', []));
  const hasExtras = s.get('extras', null) !== null;
  const before = s.get('hold', null);
  const r = pruneRecords({ days, weeks, tasks, extras: hasExtras ? loadExtras(s) : null, todayKey, hold: before });
  if (r.skipped === 'gap') s.set('hold', r.hold);
  else if (r.skipped === null && before !== null) s.remove('hold');
  if (r.removed.days > 0) s.set('days', r.days);
  if (r.removed.weeks > 0) s.set('weeks', r.weeks);
  if (r.removed.tasks > 0) s.set('tasks', r.tasks);
  if (r.skipped === null && hasExtras) { // AI 반응·👍도 같은 200일
    const x = pruneExtras(loadExtras(s), todayKey, KEEP_DAYS);
    if (x.removed > 0) s.set('extras', x.extras);
  }
  return { removed: r.removed, skipped: r.skipped };
}

/** 멈춤 상태인가 */
export function pruneHeld(s = store) {
  const h = s.get('hold', null);
  return isPlain(h) && isValidKey(h.newest) && isValidKey(h.at);
}

/** 학생이 "날짜가 맞아요"를 확인했을 때: 멈춤을 풀고 지금 날짜로 바로 정리한다(날짜 이상 판단 없이) */
export function resumePruning(todayKey, s = store) {
  if (!isValidKey(todayKey) || !s.putRaw('hold', JSON.stringify({ at: todayKey, newest: todayKey }))) return { ok: false };
  const r = pruneStore(todayKey, s); // 멈춤의 기준 날짜를 오늘로 두면 ①에 의해 풀리면서 정리된다
  return { ok: r.skipped === null && !pruneHeld(s), removed: r.removed };
}
