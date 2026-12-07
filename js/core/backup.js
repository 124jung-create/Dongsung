// 백업 내보내기·가져오기·모든 기록 지우기 (M9) — 순수 함수 + 저장소 다루기. 서버로 보내는 것은 없다.
// 백업 파일 = { app, schema, exportedAt, data: { profile, days, tasks, weeks } } (JSON). 파일 이름은 backup-YYYYMMDD.local.json.
// 가져오기는 형식·버전·값을 먼저 모두 검사하고, 하나라도 이상하면 아무것도 바꾸지 않는다.
// 바꾸기 직전의 기록은 'undo' 복사본으로 한 번분 남겨 두어 되돌릴 수 있다(모든 기록 지우기에서는 함께 지워진다).
import { isValidKey, isMondayKey } from './dates.js';
import { getPlan, RESULTS as PLAN_RESULTS } from './plan.js';
import { sanitizeTasks } from './tasks.js';
import { getWeek } from './weeks.js';
import { loadProfile, SCHEMA_VERSION, store } from './store.js';

export const BACKUP_APP = 'dorm-self-manage';
export const BACKUP_SCHEMA = SCHEMA_VERSION;
export const DATA_KEYS = ['profile', 'days', 'tasks', 'weeks'];
export const MAX_BACKUP_CHARS = 2000000;
export const MAX_DAYS = 1000;
export const MAX_WEEKS = 300;
export const MAX_TASKS = 1000;

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function backupFileName(todayKey) {
  return `backup-${String(todayKey).replace(/-/g, '')}.local.json`;
}

/** 지금 저장된 기록(정리된 모양)을 백업 글자로 */
export function buildBackup({ profile, days, tasks, weeks }, todayKey) {
  return JSON.stringify({ app: BACKUP_APP, schema: BACKUP_SCHEMA, exportedAt: todayKey, data: { profile, days, tasks, weeks } }, null, 1);
}

function sanitizeProfile(raw) {
  const p = loadProfile({ get: () => raw });
  p.onboarded = p.onboarded === true;
  p.createdAt = isValidKey(p.createdAt) ? p.createdAt : null;
  p.totalChecks = Math.floor(p.totalChecks);
  p.milestonesShown = p.milestonesShown.filter((n) => Number.isInteger(n) && n > 0);
  p.version = SCHEMA_VERSION;
  return p;
}

const trueMap = (o) => {
  const out = {};
  if (isPlain(o)) for (const [id, v] of Object.entries(o)) if (v === true && id.length > 0 && id.length <= 40) out[id] = true;
  return out;
};

/** 날짜별 기록을 믿을 수 있는 모양으로. 쓸 수 없는 항목 수를 bad로 센다 */
export function sanitizeDays(raw) {
  const out = {};
  let bad = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (!isValidKey(k) || !isPlain(v)) { bad++; continue; }
    const day = { habits: trueMap(v.habits), counted: trueMap(v.counted), finished: v.finished === true };
    const plan = getPlan({ [k]: v }, k);
    if (plan.length) day.plan = plan;
    const rv = v.planReview;
    if (isPlain(rv) && isValidKey(rv.planDate) && isPlain(rv.results)) {
      const results = {};
      for (const [id, val] of Object.entries(rv.results)) if (PLAN_RESULTS.includes(val)) results[id] = val;
      day.planReview = { planDate: rv.planDate, results };
    }
    out[k] = day;
  }
  return { days: out, bad };
}

/** 주간 기록 */
export function sanitizeWeeks(raw) {
  const out = {};
  let bad = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (!isMondayKey(k) || !isPlain(v)) { bad++; continue; }
    out[k] = getWeek(raw, k);
  }
  return { weeks: out, bad };
}

/**
 * 백업 글자 검사. 돌려주는 값:
 *   { ok: true, data, counts: { days, tasks, weeks, first, last } }
 *   { ok: false, error: 'empty' | 'tooBig' | 'format' | 'version' | 'values' }
 */
export function parseBackup(text) {
  if (typeof text !== 'string' || text.trim() === '') return { ok: false, error: 'empty' };
  if (text.length > MAX_BACKUP_CHARS) return { ok: false, error: 'tooBig' };
  let obj;
  try { obj = JSON.parse(text); } catch { return { ok: false, error: 'format' }; }
  if (!isPlain(obj) || obj.app !== BACKUP_APP || !isPlain(obj.data)) return { ok: false, error: 'format' };
  if (typeof obj.schema !== 'number' || !Number.isInteger(obj.schema)) return { ok: false, error: 'format' };
  if (obj.schema !== BACKUP_SCHEMA) return { ok: false, error: 'version' };
  const d = obj.data;
  if (!isPlain(d.profile) || !isPlain(d.days) || !Array.isArray(d.tasks) || !isPlain(d.weeks)) return { ok: false, error: 'format' };
  if (d.profile.version !== SCHEMA_VERSION || !Array.isArray(d.profile.habits)) return { ok: false, error: 'format' };
  if (Object.keys(d.days).length > MAX_DAYS || Object.keys(d.weeks).length > MAX_WEEKS || d.tasks.length > MAX_TASKS) return { ok: false, error: 'values' };

  const sd = sanitizeDays(d.days);
  const sw = sanitizeWeeks(d.weeks);
  const tasks = sanitizeTasks(d.tasks);
  if (sd.bad > 0 || sw.bad > 0 || tasks.length !== d.tasks.length) return { ok: false, error: 'values' };
  const keys = Object.keys(sd.days).sort();
  return {
    ok: true,
    data: { profile: sanitizeProfile(d.profile), days: sd.days, tasks, weeks: sw.weeks },
    counts: { days: keys.length, tasks: tasks.length, weeks: Object.keys(sw.weeks).length, first: keys[0] || null, last: keys[keys.length - 1] || null },
  };
}

/** 지금 저장된 값 그대로(없으면 null) — 되돌리기 복사본용 */
function snapshot(s) {
  const out = {};
  for (const k of DATA_KEYS) out[k] = s.get(k, null);
  return out;
}

function writeAll(s, data) {
  const done = [];
  for (const k of DATA_KEYS) {
    const v = data[k];
    if (v === null || v === undefined) s.remove(k);
    else if (!s.set(k, v)) return { ok: false, done };
    done.push(k);
  }
  return { ok: true, done };
}

/**
 * 검사를 통과한 기록으로 바꾼다. 바꾸기 전에 지금 기록을 undo 복사본으로 저장하고,
 * 복사본을 저장할 수 없으면 아무것도 바꾸지 않는다. 쓰는 도중 저장이 안 되면 원래대로 돌려놓는다.
 * 돌려주는 값: { ok, error?: 'save' }
 */
export function applyImport(data, todayKey, s = store) {
  const before = snapshot(s);
  if (!s.set('undo', { savedAt: todayKey, data: before })) { s.remove('undo'); return { ok: false, error: 'save' }; }
  const w = writeAll(s, data);
  if (!w.ok) { writeAll(s, before); return { ok: false, error: 'save' }; }
  return { ok: true };
}

/** 되돌리기 복사본이 있는가 → { savedAt } | null */
export function undoInfo(s = store) {
  const u = s.get('undo', null);
  if (!isPlain(u) || !isPlain(u.data) || !isValidKey(u.savedAt)) return null;
  return { savedAt: u.savedAt };
}

/** 가져오기 직전 기록으로 되돌린다. 지금 기록은 새 복사본이 되어 한 번 더 누르면 다시 돌아온다(맞바꾸기). */
export function restoreUndo(todayKey, s = store) {
  const u = s.get('undo', null);
  if (!undoInfo(s)) return { ok: false, error: 'none' };
  const before = snapshot(s);
  if (!s.set('undo', { savedAt: todayKey, data: before })) { s.set('undo', u); return { ok: false, error: 'save' }; }
  const w = writeAll(s, u.data);
  if (!w.ok) { writeAll(s, before); s.set('undo', u); return { ok: false, error: 'save' }; }
  return { ok: true };
}

export function discardUndo(s = store) {
  s.remove('undo');
}

/** 모든 기록(이 앱의 dorm:v1: 키 전부, 되돌리기 복사본 포함)을 지운다. 개발용 날짜는 남긴다. */
export function clearAllRecords(s = store) {
  s.clearAll();
  return { ok: DATA_KEYS.every((k) => s.get(k, null) === null) && s.get('undo', null) === null };
}

/** 미리 보기에 쓸 한 줄 요약 숫자(0개는 알리지 않으므로 호출한 쪽에서 0을 건너뛴다) */
export function describeRecords({ days, tasks, weeks }) {
  const keys = Object.keys(days || {}).sort();
  return { days: keys.length, tasks: (tasks || []).length, weeks: Object.keys(weeks || {}).length, first: keys[0] || null, last: keys[keys.length - 1] || null };
}
