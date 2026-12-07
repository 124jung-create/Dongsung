// 주간 목표(M7)와 주간 돌아보기(M8) — dorm:v1:weeks = { "주 월요일 키": { goals, review } }
//   goals:  [ { id: 'g1', text } ]                         (최대 3개)
//   review: { results: { 목표id: 'done'|'some'|'later' }, good, change, toTeacher, sentAt: 'YYYY-MM-DD'|null }
// 한 주 = 월~금, 주 키 = 그 주 월요일. 날짜는 모두 dates.js(UTC 변환 없음). 함수는 새 객체를 돌려주는 순수 함수다.
import { isValidKey, isMondayKey, mondayOf, diffDays, addWeeks } from './dates.js';
import { cleanText, limitText } from './text.js';
import { store } from './store.js';

export const MAX_GOALS = 3;
export const GOAL_MAX = 30;
export const GOOD_MAX = 50;
export const CHANGE_MAX = 50;
export const TEACHER_MAX = 100;
export const REVIEW_WEEKS_BACK = 2; // 이번 주 + 지난 2주까지 돌아보기를 고칠 수 있다
export const RESULTS = ['done', 'some', 'later'];
export const TEXT_FIELDS = { good: GOOD_MAX, change: CHANGE_MAX, toTeacher: TEACHER_MAX };

/** 한 주의 목표·돌아보기(저장값이 이상해도 안전하게, 항상 같은 모양으로) */
export function getWeek(weeks, weekKey) {
  const raw = weeks && typeof weeks === 'object' ? weeks[weekKey] : null;
  const w = raw && typeof raw === 'object' ? raw : {};
  const seen = new Set();
  const goals = [];
  for (const g of Array.isArray(w.goals) ? w.goals : []) {
    if (!g || typeof g.id !== 'string' || seen.has(g.id)) continue;
    const text = cleanText(g.text, GOAL_MAX);
    if (!text) continue;
    seen.add(g.id);
    goals.push({ id: g.id, text });
    if (goals.length === MAX_GOALS) break;
  }
  const r = w.review && typeof w.review === 'object' ? w.review : {};
  const results = {};
  if (r.results && typeof r.results === 'object') for (const g of goals) if (RESULTS.includes(r.results[g.id])) results[g.id] = r.results[g.id];
  return {
    goals,
    review: {
      results,
      good: cleanText(r.good, GOOD_MAX),
      change: cleanText(r.change, CHANGE_MAX),
      toTeacher: cleanText(r.toTeacher, TEACHER_MAX),
      sentAt: isValidKey(r.sentAt) ? r.sentAt : null,
    },
  };
}

/** 쓰는 중인 글(공백 그대로) — 입력칸에 되돌려 줄 때 쓴다. 정리되지 않은 저장값 */
export function getReviewDraft(weeks, weekKey, field) {
  const r = weeks && weeks[weekKey] && weeks[weekKey].review;
  return r && typeof r[field] === 'string' ? limitText(r[field], TEXT_FIELDS[field]) : '';
}

function rawWeek(weeks, weekKey) {
  const w = weeks && weeks[weekKey];
  return w && typeof w === 'object' ? w : {};
}

function put(weeks, weekKey, patch) {
  const cur = rawWeek(weeks, weekKey);
  return { ...weeks, [weekKey]: { ...cur, ...patch } };
}

function putReview(weeks, weekKey, patch) {
  const cur = rawWeek(weeks, weekKey);
  const base = cur.review && typeof cur.review === 'object' ? cur.review : {};
  return put(weeks, weekKey, { review: { results: {}, good: '', change: '', toTeacher: '', sentAt: null, ...base, ...patch } });
}

/** 목표는 이번 주 것만 고칠 수 있다 */
export function canEditGoals(weekKey, todayKey) {
  return isMondayKey(weekKey) && isValidKey(todayKey) && weekKey === mondayOf(todayKey);
}

/** 돌아보기는 이번 주와 지난 REVIEW_WEEKS_BACK주까지, 미래 주는 안 된다 */
export function canEditReview(weekKey, todayKey) {
  if (!isMondayKey(weekKey) || !isValidKey(todayKey)) return false;
  const ago = diffDays(weekKey, mondayOf(todayKey)) / 7;
  return Number.isInteger(ago) && ago >= 0 && ago <= REVIEW_WEEKS_BACK;
}

function nextGoalId(goals) {
  const used = new Set(goals.map((g) => g.id));
  let n = 1;
  while (used.has('g' + n)) n++;
  return 'g' + n;
}

/** 목표 추가. 돌려주는 값: { ok, weeks, goal, error } — error: 'empty' | 'limit' | 'duplicate' | 'range' */
export function addGoal({ weeks, weekKey, text, today }) {
  if (!canEditGoals(weekKey, today)) return { ok: false, weeks, goal: null, error: 'range' };
  const goals = getWeek(weeks, weekKey).goals;
  const clean = cleanText(text, GOAL_MAX);
  if (!clean) return { ok: false, weeks, goal: null, error: 'empty' };
  if (goals.length >= MAX_GOALS) return { ok: false, weeks, goal: null, error: 'limit' };
  if (goals.some((g) => g.text.toLowerCase() === clean.toLowerCase())) return { ok: false, weeks, goal: null, error: 'duplicate' };
  const goal = { id: nextGoalId(goals), text: clean };
  return { ok: true, weeks: put(weeks, weekKey, { goals: [...goals, goal] }), goal, error: null };
}

/** 목표 빼기(그 목표의 돌아보기 결과도 함께 정리). 바꿀 수 없거나 없는 id면 그대로 */
export function removeGoal({ weeks, weekKey, goalId, today }) {
  if (!canEditGoals(weekKey, today)) return weeks;
  const w = getWeek(weeks, weekKey);
  if (!w.goals.some((g) => g.id === goalId)) return weeks;
  const results = { ...w.review.results };
  delete results[goalId];
  const next = put(weeks, weekKey, { goals: w.goals.filter((g) => g.id !== goalId) });
  return rawWeek(weeks, weekKey).review ? putReview(next, weekKey, { results }) : next;
}

/** 목표별 3단계 저장(value=null이면 지움). 바꿀 수 없으면 그대로 */
export function setGoalResult({ weeks, weekKey, goalId, value, today }) {
  if (!canEditReview(weekKey, today)) return weeks;
  if (value !== null && !RESULTS.includes(value)) return weeks;
  const w = getWeek(weeks, weekKey);
  if (!w.goals.some((g) => g.id === goalId)) return weeks;
  const results = { ...w.review.results };
  if (value === null) delete results[goalId];
  else results[goalId] = value;
  return putReview(weeks, weekKey, { results });
}

/** 잘한 점·바꿀 한 가지·선생님께 글 저장(쓰는 대로). field: 'good' | 'change' | 'toTeacher' */
export function setReviewText({ weeks, weekKey, field, value, today }) {
  if (!canEditReview(weekKey, today)) return weeks;
  if (!Object.prototype.hasOwnProperty.call(TEXT_FIELDS, field)) return weeks;
  return putReview(weeks, weekKey, { [field]: limitText(value, TEXT_FIELDS[field]) });
}

/** [보냈어요] 표시(보낸 날짜 키) — null이면 지움 */
export function setSent({ weeks, weekKey, sent, today }) {
  if (!canEditReview(weekKey, today)) return weeks;
  const key = sent === null ? null : isValidKey(sent) ? sent : undefined;
  if (key === undefined) return weeks;
  return putReview(weeks, weekKey, { sentAt: key });
}

/** 지난주에 정한 "다음 주에 바꿀 한 가지"(없으면 빈 글자) */
export function lastWeekChange(weeks, weekKey) {
  return getWeek(weeks, addWeeks(weekKey, -1)).review.change;
}

/** 돌아보기에 쓸 내용이 하나라도 있는가(목표 결과·글) */
export function hasReviewContent(w) {
  const r = w.review;
  return Object.keys(r.results).length > 0 || !!(r.good || r.change || r.toTeacher);
}

/** 지난주를 아직 안 보냈고 돌아볼 거리(목표 또는 글)가 있는가 — 이번 주 화면에서 "지난주 돌아보기" 링크용 */
export function pendingLastWeek(weeks, todayKey) {
  const last = addWeeks(mondayOf(todayKey), -1);
  if (!canEditReview(last, todayKey)) return null;
  const w = getWeek(weeks, last);
  if (w.review.sentAt) return null;
  return w.goals.length > 0 || hasReviewContent(w) ? last : null;
}

export function loadWeeks(s = store) {
  const w = s.get('weeks', {});
  return w && typeof w === 'object' && !Array.isArray(w) ? w : {};
}
export function saveWeeks(weeks, s = store) {
  return s.set('weeks', weeks);
}

/**
 * 저장 직전에 최신 weeks를 읽어, 학생이 바꾼 것(op)만 그 위에 다시 적용해 저장한다.
 * 다른 탭·창이 그 사이에 저장한 다른 주·다른 칸을 열어 둔 화면의 옛 값으로 덮어쓰지 않기 위해서다.
 * op(최신 weeks) → 새 weeks. op가 같은 객체를 돌려주면(바꿀 수 없음·할 일 없음) 저장하지 않고 rejected.
 * 돌려주는 값: { weeks: 지금 값, saved: 저장 성공 여부, rejected }
 */
export function applyAndSave(op, s = store) {
  const latest = loadWeeks(s);
  const next = op(latest);
  if (next === latest) return { weeks: latest, saved: false, rejected: true };
  return { weeks: next, saved: saveWeeks(next, s) === true, rejected: false };
}
