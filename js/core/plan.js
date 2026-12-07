// 오늘 밤 자습 계획 (M5) + 다음 날 실천 체크 — 날짜별 기록(days) 안에 저장한다.
//   days[기록일].plan       = [ { id, text, taskId|null } ]            (최대 3개)
//   days[기록일].planReview = { planDate, results: { 계획id: 'done'|'some'|'later' } }
// 기록일 = 화면을 연 날짜 키. 밤 계획도 계획을 세운 날짜 키로 저장하고, 다음 날 체크 화면이 "어젯밤"이라고 보여 줄 뿐이다.
// 날짜 계산은 모두 dates.js(UTC 변환 없음). 함수는 새 객체를 돌려주는 순수 함수다.
import { isValidKey, diffDays } from './dates.js';
import { canEditDate } from './days.js';
import { cleanText } from './text.js';

export const MAX_PLAN = 3;
export const PLAN_TEXT_MAX = 30; // 직접 쓰거나 칩으로 만든 계획의 글자 수
export const TASK_PLAN_TEXT_MAX = 40; // 과제에서 고른 계획("과목 내용")은 과목 이름이 더해지므로 조금 더 길 수 있다
export const REVIEW_MAX_GAP = 4; // 4일 넘게 체크하지 않은 계획은 조용히 넘긴다
export const RESULTS = ['done', 'some', 'later'];

/** 그날의 계획 목록(저장값이 이상해도 안전하게). 최대 3개 */
export function getPlan(days, dateKey) {
  const raw = days && days[dateKey] && days[dateKey].plan;
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const out = [];
  for (const p of raw) {
    if (!p || typeof p.id !== 'string' || seen.has(p.id)) continue;
    const text = cleanText(p.text, TASK_PLAN_TEXT_MAX);
    if (!text) continue;
    seen.add(p.id);
    out.push({ id: p.id, text, taskId: typeof p.taskId === 'string' ? p.taskId : null });
    if (out.length === MAX_PLAN) break;
  }
  return out;
}

function nextPlanId(items) {
  const used = new Set(items.map((p) => p.id));
  let n = 1;
  while (used.has('p' + n)) n++;
  return 'p' + n;
}

function withDay(days, dateKey, patch) {
  const day = days[dateKey] || {};
  return { ...days, [dateKey]: { habits: {}, counted: {}, finished: false, ...day, ...patch } };
}

/**
 * 계획 한 줄 추가. 돌려주는 값: { ok, days, item, error }
 * error: 'empty' | 'limit' | 'duplicate' | 'range'
 * taskId가 있으면 과제에서 고른 것(같은 과제는 한 번만).
 */
export function addPlanItem({ days, dateKey, text, taskId = null, today, back }) {
  if (!canEditDate(dateKey, today, back)) return { ok: false, days, item: null, error: 'range' };
  const items = getPlan(days, dateKey);
  const clean = cleanText(text, taskId ? TASK_PLAN_TEXT_MAX : PLAN_TEXT_MAX);
  if (!clean) return { ok: false, days, item: null, error: 'empty' };
  if (items.length >= MAX_PLAN) return { ok: false, days, item: null, error: 'limit' };
  const lower = clean.toLowerCase();
  if (items.some((p) => p.text.toLowerCase() === lower || (taskId && p.taskId === taskId))) {
    return { ok: false, days, item: null, error: 'duplicate' };
  }
  const item = { id: nextPlanId(items), text: clean, taskId };
  return { ok: true, days: withDay(days, dateKey, { plan: [...items, item] }), item, error: null };
}

export function removePlanItem({ days, dateKey, planId, today, back }) {
  if (!canEditDate(dateKey, today, back)) return days;
  const items = getPlan(days, dateKey);
  if (!items.some((p) => p.id === planId)) return days;
  return withDay(days, dateKey, { plan: items.filter((p) => p.id !== planId) });
}

function cleanResults(results, items) {
  const out = {};
  if (!results || typeof results !== 'object') return out;
  for (const p of items) if (RESULTS.includes(results[p.id])) out[p.id] = results[p.id];
  return out;
}

/**
 * dateKey(체크하는 날)에 보여 줄 "어젯밤 계획". 없으면 null(아무것도 보이지 않음).
 *  - 그날 이미 실천 체크를 시작했다면 그 계획을 계속 보여 준다.
 *  - 아니면 dateKey보다 앞선 가장 최근 계획 중, 1~maxGap일 전이고, 다른 날 이미 체크하지 않은 것.
 * 4일(maxGap)을 넘긴 계획은 조용히 사라진다(기록 없음) — 화면에 아무 말도 하지 않는다.
 */
export function planToReview(days, dateKey, maxGap = REVIEW_MAX_GAP) {
  const here = days[dateKey] && days[dateKey].planReview;
  if (here && isValidKey(here.planDate)) {
    const items = getPlan(days, here.planDate);
    if (items.length) return { planDate: here.planDate, items, results: cleanResults(here.results, items) };
  }
  let best = null;
  for (const k of Object.keys(days)) {
    if (!isValidKey(k)) continue;
    const gap = diffDays(k, dateKey);
    if (gap < 1 || gap > maxGap) continue;
    if (getPlan(days, k).length === 0) continue;
    if (best === null || k > best) best = k;
  }
  if (best === null) return null;
  for (const [k, day] of Object.entries(days)) {
    if (k !== dateKey && day && day.planReview && day.planReview.planDate === best) return null; // 이미 다른 날 체크함
  }
  return { planDate: best, items: getPlan(days, best), results: {} };
}

/** 실천 체크 한 줄 저장(value=null이면 지움). 바꿀 수 없으면 days를 그대로 돌려준다 */
export function setPlanResult({ days, dateKey, planDate, planId, value, today, back }) {
  if (!canEditDate(dateKey, today, back)) return days;
  if (value !== null && !RESULTS.includes(value)) return days;
  const items = getPlan(days, planDate);
  if (!items.some((p) => p.id === planId)) return days;
  const here = days[dateKey] && days[dateKey].planReview;
  const base = here && here.planDate === planDate ? cleanResults(here.results, items) : {};
  const results = { ...base };
  if (value === null) delete results[planId];
  else results[planId] = value;
  return withDay(days, dateKey, { planReview: { planDate, results } });
}
