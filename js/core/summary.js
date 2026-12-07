// 요약 글 만들기(PLAN 3.3) — 순수 함수. 학생이 직접 고르고 고쳐서 클래스룸에 붙여넣는 글이다.
// 원칙: 한 것만 센다(0일·0개·퍼센트 없음), 평가 문구 없음, 이름·학번 없음(날짜와 학생이 쓴 글만).
// 문구는 모두 data/messages.js(summary)에 있다.
import { messages } from '../../data/messages.js';
import { addDays, weekDays, weekRangeText, formatMonthDay } from './dates.js';
import { getPlan } from './plan.js';
import { nearestUpcoming, subjectLabel } from './tasks.js';

export const SECTION_IDS = ['goals', 'habits', 'plan', 'tasks', 'good', 'change', 'teacher'];
export const SECTION_TEXT_MAX = 600; // 학생이 고친 묶음 글의 최대 길이

/** 기록·완료한 날이 오늘까지인가(todayKey가 없으면 상한 없음) */
const upTo = (key, todayKey) => !todayKey || (typeof key === 'string' && key <= todayKey);

/** 그 주(월~금)에 항목별로 체크한 날 수. 1일 이상인 것만. [{ id, days }] — habitOrder(지금 쓰는 항목 순서)가 앞, 나머지는 id 순 */
export function habitDaysInWeek(days, weekKey, habitOrder = [], todayKey = null) {
  const counts = new Map();
  for (const k of weekDays(weekKey)) {
    if (!upTo(k, todayKey)) continue; // 오지 않은 날의 기록은 세지 않는다
    const h = days && days[k] && days[k].habits;
    if (!h || typeof h !== 'object') continue;
    for (const [id, v] of Object.entries(h)) if (v === true) counts.set(id, (counts.get(id) || 0) + 1);
  }
  const rank = (id) => { const i = habitOrder.indexOf(id); return i === -1 ? habitOrder.length : i; };
  return [...counts.entries()].map(([id, n]) => ({ id, days: n })).sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));
}

/**
 * 그 주(월~금)에 세운 자습 계획 수와, 그중 "했어요"로 체크한 수.
 * 실천 체크는 계획 다음 날 등 다른 날에 저장되므로 모든 날의 planReview를 본다(같은 계획은 한 번만 센다).
 */
export function planStatsInWeek(days, weekKey, todayKey = null) {
  const dates = weekDays(weekKey);
  let total = 0;
  for (const k of dates) if (upTo(k, todayKey)) total += getPlan(days, k).length;
  const done = new Set();
  for (const [dayKey, day] of Object.entries(days || {})) {
    if (!upTo(dayKey, todayKey)) continue; // 오지 않은 날에 저장된 실천 체크는 세지 않는다
    const rv = day && day.planReview;
    if (!rv || !dates.includes(rv.planDate) || !upTo(rv.planDate, todayKey) || !rv.results || typeof rv.results !== 'object') continue;
    const ids = new Set(getPlan(days, rv.planDate).map((p) => p.id));
    for (const [id, v] of Object.entries(rv.results)) if (v === 'done' && ids.has(id)) done.add(`${rv.planDate}:${id}`);
  }
  return { total, done: done.size };
}

/** 과제 요약: 그 주(월~일)에 끝낸 수, 아직 안 끝낸 수, 오늘 이후 가장 가까운 마감 { due, subject } | null */
export function taskStatsForWeek(tasks, weekKey, todayKey) {
  const list = Array.isArray(tasks) ? tasks : [];
  const end = addDays(weekKey, 6);
  const done = list.filter((t) => t.done && typeof t.doneAt === 'string' && t.doneAt >= weekKey && t.doneAt <= end && upTo(t.doneAt, todayKey)).length;
  const left = list.filter((t) => !t.done).length;
  const near = nearestUpcoming(list, todayKey, 1)[0] || null;
  return { done, left, nearest: near ? { due: near.due, subject: near.subject } : null };
}

/**
 * 요약 재료 만들기. 내용이 없는 묶음은 만들지 않는다(빈 묶음·"0개"를 보이지 않기 위해).
 * 입력: { weekKey, week(getWeek 결과), days, tasks, habitOrder, labelFor(id)→이름|null, todayKey }
 * 돌려주는 값: { header, sections: [{ id, name, group, text }] } — group은 같은 문단에 붙는 묶음 번호
 */
export function buildSummary({ weekKey, week, days, tasks, habitOrder = [], labelFor = () => null, todayKey }) {
  const m = messages.summary;
  const sections = [];
  const add = (id, group, text) => sections.push({ id, name: m.names[id], group, text });

  if (week.goals.length) {
    const lines = week.goals.map((g, i) => {
      const r = week.review.results[g.id];
      return r ? m.goalLineWithResult(i + 1, g.text, m.results[r]) : m.goalLine(i + 1, g.text);
    });
    add('goals', 1, [m.goalsTitle, ...lines].join('\n'));
  }

  const habits = habitDaysInWeek(days, weekKey, habitOrder, todayKey);
  if (habits.length) add('habits', 2, [m.habitsTitle, ...habits.map((x) => m.habitLine(labelFor(x.id) || m.retiredHabit, x.days))].join('\n'));

  const plan = planStatsInWeek(days, weekKey, todayKey);
  if (plan.total > 0) add('plan', 3, plan.done > 0 ? m.planDone(plan.total, plan.done) : m.planMade(plan.total));

  const ts = taskStatsForWeek(tasks, weekKey, todayKey);
  const parts = [];
  const counts = [];
  if (ts.done > 0) counts.push(m.tasksDone(ts.done));
  if (ts.left > 0) counts.push(m.tasksLeft(ts.left));
  if (counts.length) parts.push(counts.join(' / '));
  if (ts.nearest) parts.push(`(${m.tasksNearest(formatMonthDay(ts.nearest.due), subjectLabel(ts.nearest.subject))})`);
  if (parts.length) add('tasks', 3, m.tasksLine(parts.join(' ')));

  if (week.review.good) add('good', 4, m.good(week.review.good));
  if (week.review.change) add('change', 4, m.change(week.review.change));
  if (week.review.toTeacher) add('teacher', 4, m.teacher(week.review.toTeacher));

  return { header: m.header(weekRangeText(weekKey)), sections };
}

/** 학생이 고친 글 한 묶음을 정리: 제어문자(줄바꿈 제외)는 공백으로, 줄 끝 공백 제거, 앞뒤 빈 줄 제거, 길이 제한 */
export function cleanBlock(s, max = SECTION_TEXT_MAX) {
  if (typeof s !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  const lines = s.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').split('\n').map((l) => l.replace(/\s+$/, ''));
  return Array.from(lines.join('\n').trim()).slice(0, max).join('');
}

/**
 * 최종 글. enabled[id] === false인 묶음은 뺀다(기본은 모두 켜짐). edits[id]가 있으면 학생이 고친 글을 쓴다.
 * 고친 글이 비면 그 묶음은 빠진다. 켜진 묶음이 하나도 없으면 빈 글자('') — 머리말만 복사되지 않는다.
 */
export function composeSummary(summary, { enabled = {}, edits = {} } = {}) {
  const groups = [];
  for (const s of summary.sections) {
    if (enabled[s.id] === false) continue;
    const text = cleanBlock(Object.prototype.hasOwnProperty.call(edits, s.id) ? edits[s.id] : s.text);
    if (!text) continue;
    const last = groups[groups.length - 1];
    if (last && last.group === s.group) last.texts.push(text);
    else groups.push({ group: s.group, texts: [text] });
  }
  if (groups.length === 0) return '';
  return [summary.header, ...groups.map((g) => g.texts.join('\n'))].join('\n\n');
}
