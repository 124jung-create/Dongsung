// 백업 내보내기·가져오기·모든 기록 지우기 (M9) — 순수 함수 + 저장소 다루기. 서버로 보내는 것은 없다.
// 백업 파일 = { app, schema, exportedAt, data: { profile, days, tasks, weeks, extras? } } (JSON). 파일 이름은 backup-YYYYMMDD.local.json.
// extras(AI 코치 반응·칭찬 👍·화분 스티커)는 나중에 더해진 값이라 없어도 된다. 예전 백업 파일도 그대로 읽는다.
// 가져오기는 형식·버전·값을 먼저 모두 검사하고, 하나라도 이상하면 아무것도 바꾸지 않는다.
// 바꾸기 직전의 기록은 'undo' 복사본으로 한 번분 남겨 두어 되돌릴 수 있다(모든 기록 지우기에서는 함께 지워진다).
import { isValidKey, isMondayKey } from './dates.js';
import { getPlan, RESULTS as PLAN_RESULTS } from './plan.js';
import { limitText } from './text.js';
import { sanitizeEntries, normalizeLabel, countBase, countCustom, MAX_BASE, MAX_CUSTOM } from './habits.js';
import { sanitizeTask } from './tasks.js';
import { getWeek, RESULTS as WEEK_RESULTS, TEXT_FIELDS } from './weeks.js';
import { sanitizeExtras } from './extras.js';
import { loadProfile, SCHEMA_VERSION, ACCENTS, THEMES, TEXT_SIZES, store } from './store.js';

export const BACKUP_APP = 'dorm-self-manage';
export const BACKUP_SCHEMA = SCHEMA_VERSION;
export const DATA_KEYS = ['profile', 'days', 'tasks', 'weeks', 'extras'];
export const MAX_BACKUP_CHARS = 2000000;
export const MAX_DAYS = 1000;
export const MAX_WEEKS = 300;
export const MAX_TASKS = 1000;

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function backupFileName(todayKey) {
  return `backup-${String(todayKey).replace(/-/g, '')}.local.json`;
}

/** 지금 저장된 기록(정리된 모양)을 백업 글자로 */
export function buildBackup({ profile, days, tasks, weeks, extras }, todayKey) {
  return JSON.stringify({ app: BACKUP_APP, schema: BACKUP_SCHEMA, exportedAt: todayKey, data: { profile, days, tasks, weeks, extras } }, null, 1);
}

// ---- 가져오기 전용 엄격 검사: 앱이 저장하는 모양에서 하나라도 벗어나면 파일 전체를 받지 않는다 ----
// (기기에 이미 있는 기록을 읽을 때는 loadProfile 등의 너그러운 보정을 그대로 쓴다)
const MAX_RETIRED = 20;
const MAX_MILESTONES = 50;
const CUSTOM_ID = /^[A-Za-z0-9_-]{1,40}$/;
const PROFILE_FIELDS = ['version', 'onboarded', 'createdAt', 'habits', 'retired', 'accent', 'theme', 'textSize', 'totalChecks', 'milestonesShown'];
const stable = (v) => JSON.stringify(v, (k, x) => (isPlain(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const same = (a, b) => stable(a) === stable(b);
const only = (o, fields) => isPlain(o) && Object.keys(o).every((k) => fields.includes(k));
const optional = (v, ok) => v === undefined || ok(v);
const count = (n) => Number.isSafeInteger(n) && n >= 0;
const idOk = (id) => typeof id === 'string' && id.length > 0 && id.length <= 40;

function profileOk(p) {
  if (!only(p, PROFILE_FIELDS) || p.version !== SCHEMA_VERSION || !Array.isArray(p.habits)) return false;
  if (!same(sanitizeEntries(p.habits), p.habits)) return false; // 모르는 항목·중복·모양이 다른 항목·남는 필드
  if (countBase(p.habits) > MAX_BASE || countCustom(p.habits) > MAX_CUSTOM) return false;
  if (!p.habits.every((e) => !e.custom || CUSTOM_ID.test(e.id))) return false;
  return optional(p.onboarded, (v) => typeof v === 'boolean')
    && optional(p.createdAt, (v) => v === null || isValidKey(v))
    && optional(p.retired, (v) => Array.isArray(v) && v.length <= MAX_RETIRED && v.every((r) => only(r, ['id', 'label']) && CUSTOM_ID.test(r.id) && typeof r.label === 'string' && r.label !== '' && normalizeLabel(r.label) === r.label))
    && optional(p.accent, (v) => ACCENTS.includes(v))
    && optional(p.theme, (v) => THEMES.includes(v))
    && optional(p.textSize, (v) => TEXT_SIZES.includes(v))
    && optional(p.totalChecks, count)
    && optional(p.milestonesShown, (v) => Array.isArray(v) && v.length <= MAX_MILESTONES && v.every((n) => count(n) && n > 0));
}

const checksOk = (m) => isPlain(m) && Object.entries(m).every(([id, v]) => idOk(id) && v === true);

function dayOk(k, v) {
  if (!isValidKey(k) || !only(v, ['habits', 'counted', 'finished', 'plan', 'planReview'])) return false;
  if (!optional(v.habits, checksOk) || !optional(v.counted, checksOk) || !optional(v.finished, (x) => typeof x === 'boolean')) return false;
  if (!optional(v.plan, (x) => Array.isArray(x) && same(getPlan({ [k]: v }, k), x))) return false;
  return optional(v.planReview, (rv) => only(rv, ['planDate', 'results']) && isValidKey(rv.planDate) && isPlain(rv.results)
    && Object.entries(rv.results).every(([id, val]) => idOk(id) && PLAN_RESULTS.includes(val)));
}

function weekOk(k, w) {
  if (!isMondayKey(k) || !only(w, ['goals', 'review'])) return false;
  if (!optional(w.goals, (g) => Array.isArray(g) && same(getWeek({ [k]: { goals: g } }, k).goals, g))) return false;
  const text = (max) => (s) => typeof s === 'string' && limitText(s, max) === s;
  return optional(w.review, (r) => only(r, ['results', 'good', 'change', 'toTeacher', 'sentAt'])
    && optional(r.results, (x) => isPlain(x) && Object.entries(x).every(([id, val]) => idOk(id) && WEEK_RESULTS.includes(val)))
    && Object.entries(TEXT_FIELDS).every(([field, max]) => optional(r[field], text(max)))
    && optional(r.sentAt, (x) => x === null || isValidKey(x)));
}

function tasksOk(list) {
  if (new Set(list.map((t) => (isPlain(t) ? t.id : t))).size !== list.length) return false;
  return list.every((t) => { const clean = sanitizeTask(t); return clean !== null && same(clean, t); });
}

function sanitizeProfile(raw) {
  const p = loadProfile({ get: () => raw }); // 검사를 통과한 값에 빠진 칸의 기본값만 채운다
  p.onboarded = p.onboarded === true;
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
  if (!only(obj, ['app', 'schema', 'exportedAt', 'data']) || obj.app !== BACKUP_APP || !isPlain(obj.data)) return { ok: false, error: 'format' };
  if (!optional(obj.exportedAt, isValidKey)) return { ok: false, error: 'format' };
  if (typeof obj.schema !== 'number' || !Number.isInteger(obj.schema)) return { ok: false, error: 'format' };
  if (obj.schema !== BACKUP_SCHEMA) return { ok: false, error: 'version' };
  const d = obj.data;
  if (!isPlain(d.profile) || !isPlain(d.days) || !Array.isArray(d.tasks) || !isPlain(d.weeks)) return { ok: false, error: 'format' };
  if (d.profile.version !== SCHEMA_VERSION || !Array.isArray(d.profile.habits)) return { ok: false, error: 'format' };
  if (Object.keys(d.days).length > MAX_DAYS || Object.keys(d.weeks).length > MAX_WEEKS || d.tasks.length > MAX_TASKS) return { ok: false, error: 'values' };

  const se = d.extras === undefined ? null : sanitizeExtras(d.extras);
  if (!only(d, DATA_KEYS) || !profileOk(d.profile) || !tasksOk(d.tasks) || (se && se.bad > 0)
    || !Object.entries(d.days).every(([k, v]) => dayOk(k, v)) || !Object.entries(d.weeks).every(([k, v]) => weekOk(k, v))) return { ok: false, error: 'values' };
  const sd = sanitizeDays(d.days);
  const sw = sanitizeWeeks(d.weeks);
  const tasks = d.tasks.map(sanitizeTask);
  const keys = Object.keys(sd.days).sort();
  const data = { profile: sanitizeProfile(d.profile), days: sd.days, tasks, weeks: sw.weeks };
  if (se) data.extras = se.extras; // 없는 파일이면 가져올 때 지금의 extras도 비운다(파일의 기록으로 바뀜, 되돌리기 가능)
  return {
    ok: true,
    data,
    counts: { days: keys.length, tasks: tasks.length, weeks: Object.keys(sw.weeks).length, first: keys[0] || null, last: keys[keys.length - 1] || null },
  };
}

const parseRaw = (raw) => {
  try { return raw === null ? null : JSON.parse(raw); } catch { return null; }
};

/**
 * 지금 기록을 target으로 바꾸고, 바꾸기 직전 기록을 되돌리기 복사본으로 남긴다.
 * 순서: 기록 버전 바꾸기 → 직전 기록을 임시 칸(undo_next)에 저장·확인 → 키마다 저장·확인 → undo에 옮긴 뒤에야 임시 칸 비우기.
 * 직전 기록은 어느 순간에도 undo_next나 undo 한 곳에는 남아 있고, 되돌리기는 남아 있는 undo_next를 먼저 읽는다(activeCopy).
 * 중간에 실패하면 직전 기록으로 돌려놓고(돌려놓은 것도 확인) 직전 복사본은 그대로 둔다.
 * 돌려주는 값: { ok: true } | { ok: false, error: 'save'(기록·복사본 그대로) | 'partial'(일부 바뀜, 직전 기록은 되돌리기에 남음) }
 */
function switchTo(s, target, todayKey) {
  const before = {};
  for (const k of DATA_KEYS) before[k] = s.getRaw(k);
  const data = {};
  for (const k of DATA_KEYS) data[k] = parseRaw(before[k]);
  const newUndo = JSON.stringify({ savedAt: todayKey, data });
  const drop = () => s.putRaw('undo_next', null);

  if (!s.bumpRev()) return { ok: false, error: 'save' };
  // 지난번에 임시 칸에 남은 복사본이 지금의 되돌리기라면, 덮어쓰기 전에 undo로 옮긴다
  if (activeCopy(s)?.name === 'undo_next') {
    const kept = s.getRaw('undo_next');
    // 자리가 모자라면 가려져 있던 더 옛 복사본을 비우고 다시 옮긴다(원본은 임시 칸에 그대로 있다)
    if (!s.putRaw('undo', kept) && !(s.putRaw('undo', null) && s.putRaw('undo', kept))) return { ok: false, error: 'save' };
  }
  if (!s.putRaw('undo_next', newUndo)) { drop(); return { ok: false, error: 'save' }; }

  const touched = [];
  const fail = () => {
    let restored = true;
    for (const k of touched) if (s.getRaw(k) !== before[k] && !s.putRaw(k, before[k])) restored = false;
    if (!restored) return { ok: false, error: 'partial' }; // 임시 칸의 직전 기록을 지우지 않는다
    drop();
    return { ok: false, error: 'save' };
  };
  for (const k of DATA_KEYS) {
    touched.push(k);
    const v = target[k];
    if (!s.putRaw(k, v === null || v === undefined ? null : JSON.stringify(v))) return fail();
  }
  // undo에 옮기지 못해도 임시 칸에 남아 있으면 되돌리기가 그것을 읽으므로 바꾸기는 끝난 것이다
  if (s.putRaw('undo', newUndo)) drop();
  return { ok: true };
}
/** 검사를 통과한 기록으로 바꾼다 */
export function applyImport(data, todayKey, s = store) {
  return switchTo(s, data, todayKey);
}

/** 되돌리기 복사본을 믿을 수 있는가. 필수 키가 있어야 하고(값 null은 "그때 없었음"), extras는 예전 복사본에는 없을 수 있다 */
function readCopy(s, name) {
  const u = parseRaw(s.getRaw(name));
  if (!isPlain(u) || !isPlain(u.data) || !isValidKey(u.savedAt)) return null;
  const shape = { profile: isPlain, days: isPlain, tasks: Array.isArray, weeks: isPlain, extras: isPlain };
  for (const [k, ok] of Object.entries(shape)) {
    if (!Object.prototype.hasOwnProperty.call(u.data, k)) {
      if (k !== 'extras') return null;
    } else if (u.data[k] !== null && !ok(u.data[k])) return null;
  }
  return u;
}

/**
 * 지금의 되돌리기 복사본 → { name, copy } | null.
 * 임시 칸(undo_next)이 남아 있고 지금 기록과 다르면(바꾸다 앱이 닫힘·일부만 바뀜·undo에 못 옮김) 그것이 직전 기록이다.
 * 지금 기록과 같으면 바뀐 것이 없으므로 원래의 undo를 쓴다.
 */
function activeCopy(s) {
  const next = readCopy(s, 'undo_next');
  if (next && DATA_KEYS.some((k) => JSON.stringify(next.data[k] ?? null) !== JSON.stringify(parseRaw(s.getRaw(k))))) return { name: 'undo_next', copy: next };
  const copy = readCopy(s, 'undo');
  return copy ? { name: 'undo', copy } : null;
}

/** 되돌리기 복사본이 있는가 → { savedAt } | null */
export function undoInfo(s = store) {
  const a = activeCopy(s);
  return a ? { savedAt: a.copy.savedAt } : null;
}

/** 가져오기 직전 기록으로 되돌린다. 지금 기록은 새 복사본이 되어 한 번 더 누르면 다시 돌아온다(맞바꾸기). */
export function restoreUndo(todayKey, s = store) {
  const a = activeCopy(s);
  if (!a) return { ok: false, error: 'none' };
  return switchTo(s, a.copy.data, todayKey);
}

/** 복사본 지우기(두 칸 모두). 실제로 지워졌을 때만 true */
export function discardUndo(s = store) {
  return s.putRaw('undo', null) && s.putRaw('undo_next', null);
}
/** 모든 기록(이 앱의 dorm:v1: 기록 키 전부, 되돌리기 복사본 포함)을 지운다. 실제로 사라진 것을 확인한 때만 ok */
export function clearAllRecords(s = store) {
  return { ok: s.clearAll() };
}
/** 미리 보기에 쓸 한 줄 요약 숫자(0개는 알리지 않으므로 호출한 쪽에서 0을 건너뛴다) */
export function describeRecords({ days, tasks, weeks }) {
  const keys = Object.keys(days || {}).sort();
  return { days: keys.length, tasks: (tasks || []).length, weeks: Object.keys(weeks || {}).length, first: keys[0] || null, last: keys[keys.length - 1] || null };
}
