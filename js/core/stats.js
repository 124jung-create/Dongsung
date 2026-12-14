// 통계 — 모두 순수 함수. 원칙: 해낸 것만 센다(퍼센트·연속 기록·순위 없음).
import { addDays, diffDays, mondayOf, weekDays, weekdayOf, isWeekday, daysInMonth } from './dates.js';
import { dayCount } from './days.js';
import { STAGES } from '../../data/plant.js';

// 누적 마일스톤 = 화분이 자라는 숫자(10·30·50·100·200·300). 축하가 두 번 나지 않게 하나로 쓴다.
export const MILESTONES = STAGES.slice(1).map((s) => s.min);

const has = (days, key) => dayCount(days[key]) >= 1;

/** 그 주(월~금)에서 체크를 한 날 수 */
export function weekDaysDone(days, mondayKey) {
  return weekDays(mondayKey).filter((k) => has(days, k)).length;
}

/** 항목 하나의 월~금 5칸(true=했음) */
export function habitWeek(days, habitId, mondayKey) {
  const cells = weekDays(mondayKey).map((k) => !!(days[k] && days[k].habits && days[k].habits[habitId] === true));
  return { cells, count: cells.filter(Boolean).length };
}

/** 그 주(월~금)에 한 번이라도 체크된 항목 id 모음(지난 항목 표시용) */
export function habitIdsInWeek(days, mondayKey) {
  const ids = new Set();
  for (const k of weekDays(mondayKey)) {
    const h = days[k] && days[k].habits;
    if (h) for (const [id, v] of Object.entries(h)) if (v === true) ids.add(id);
  }
  return [...ids];
}

/** 그 달에 체크를 한 날 수(주말 포함, 기록한 날만) */
export function monthDaysDone(days, year, month1) {
  let n = 0;
  const last = daysInMonth(year, month1);
  for (let d = 1; d <= last; d++) {
    const key = `${year}-${String(month1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    if (has(days, key)) n++;
  }
  return n;
}

/** 체크 수 → 농도 단계 0~4 (그날 쓰는 항목 수 대비. 화면에는 숫자·퍼센트로 보이지 않는다) */
export function densityLevel(count, habitCount) {
  if (!(count > 0)) return 0;
  const denom = Math.max(1, habitCount);
  return Math.min(4, Math.max(1, Math.ceil((count / denom) * 4)));
}

/**
 * 월 보기 칸. 월요일 시작, 7열. 첫 주 앞·마지막 주 뒤는 null.
 * 칸: { key, day, count, level, future, today, weekend }
 */
export function monthCells(days, year, month1, habitCount, todayKey) {
  const first = `${year}-${String(month1).padStart(2, '0')}-01`;
  const lead = (weekdayOf(first) + 6) % 7; // 월=0 … 일=6
  const total = daysInMonth(year, month1);
  const cells = Array(lead).fill(null);
  for (let d = 1; d <= total; d++) {
    const key = `${year}-${String(month1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const count = dayCount(days[key]);
    cells.push({
      key,
      day: d,
      count,
      level: densityLevel(count, habitCount),
      future: diffDays(todayKey, key) > 0,
      today: key === todayKey,
      weekend: !isWeekday(key),
    });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** 마지막 기록일(체크가 있거나, 자습 계획을 세웠거나, "다 했어요"를 누른 날). 없으면 null */
export function lastRecordDate(days) {
  let last = null;
  for (const [key, day] of Object.entries(days)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) continue;
    const planned = !!day && Array.isArray(day.plan) && day.plan.length > 0;
    if (dayCount(day) >= 1 || planned || (day && day.finished === true)) if (!last || key > last) last = key;
  }
  return last;
}

/** 두 날짜 사이(양 끝 제외)의 평일 수 */
export function weekdaysBetween(fromKey, toKey) {
  let n = 0;
  for (let k = addDays(fromKey, 1); diffDays(k, toKey) > 0; k = addDays(k, 1)) if (isWeekday(k)) n++;
  return n;
}

/**
 * "다시 왔네요"를 보여 줄까. 기준일 = 마지막 기록일(없으면 시작한 날).
 * 쉰 평일이 threshold 이상이고 오늘 아직 끝내지 않았을 때만. 밀린 기록을 요구하지는 않는다.
 */
export function shouldWelcomeBack({ days, todayKey, createdAt, threshold }) {
  const base = lastRecordDate(days) || createdAt;
  if (!base || diffDays(base, todayKey) <= 0) return false;
  return weekdaysBetween(base, todayKey) >= threshold;
}

/** 새로 넘은 누적 마일스톤. { show: 가장 큰 새 마일스톤|null, shownAfter: 표시한 것 목록 } */
export function newMilestone(total, shown) {
  const done = Array.isArray(shown) ? shown : [];
  const passed = MILESTONES.filter((m) => total >= m);
  const fresh = passed.filter((m) => !done.includes(m));
  if (fresh.length === 0) return { show: null, shownAfter: done };
  return { show: Math.max(...fresh), shownAfter: [...new Set([...done, ...passed])].sort((a, b) => a - b) };
}

/** 이번 주 월요일 키 (편의) */
export function thisMonday(todayKey) {
  return mondayOf(todayKey);
}
