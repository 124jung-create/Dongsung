// 날짜 계산 — 모든 날짜는 "YYYY-MM-DD" 문자열(기기 현지 날짜)이다.
// UTC 변환으로 하루가 밀리지 않도록, 계산은 Date.UTC + getUTC* 로만 한다.

const KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_DAY = 86400000;
export const WEEKDAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

function pad(n) {
  return String(n).padStart(2, '0');
}

function toUtcMs(key) {
  const m = KEY_RE.exec(key);
  if (!m) throw new Error('잘못된 날짜 키: ' + key);
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  // 2026-02-30 같은 값이 조용히 3/2로 넘어가지 않게, 되돌려서 같은지 확인한다
  if (fromUtcMs(ms) !== key) throw new Error('없는 날짜: ' + key);
  return ms;
}

function fromUtcMs(ms) {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** 실제로 있는 날짜인지(2026-02-30 같은 값은 false) */
export function isValidKey(key) {
  if (typeof key !== 'string') return false;
  const m = KEY_RE.exec(key);
  if (!m) return false;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return fromUtcMs(ms) === key;
}

/** Date 객체 → 기기 현지 날짜 키 (toISOString 사용 금지) */
export function keyFromLocalDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(key, n) {
  return fromUtcMs(toUtcMs(key) + n * MS_DAY);
}

/** b - a (일). 같은 날이면 0 */
export function diffDays(a, b) {
  return Math.round((toUtcMs(b) - toUtcMs(a)) / MS_DAY);
}

/** 0=일 … 6=토 */
export function weekdayOf(key) {
  return new Date(toUtcMs(key)).getUTCDay();
}

export function weekdayName(key) {
  return WEEKDAY_NAMES[weekdayOf(key)];
}

/** 평일(월~금)인가 */
export function isWeekday(key) {
  const w = weekdayOf(key);
  return w >= 1 && w <= 5;
}

/** 그 날짜가 속한 주의 월요일 키. 한 주 = 월~일, 주 키 = 월요일 날짜. 일요일은 직전 월요일에 속한다. */
export function mondayOf(key) {
  const w = weekdayOf(key);
  return addDays(key, -((w + 6) % 7));
}

/** 주 키(월요일)에서 월~금 5일 */
export function weekDays(mondayKey) {
  return [0, 1, 2, 3, 4].map((i) => addDays(mondayKey, i));
}

/** 월요일 키인가(주 키로 쓸 수 있는가). 없는 날짜·문자열이 아닌 값은 false */
export function isMondayKey(key) {
  return isValidKey(key) && weekdayOf(key) === 1;
}

/** 주 키(월요일)의 금요일 키. 한 주(학교 있는 날) = 월~금 */
export function fridayOf(mondayKey) {
  return addDays(mondayKey, 4);
}

/** 주 키에서 n주 뒤(음수면 앞)의 주 키 */
export function addWeeks(mondayKey, n) {
  return addDays(mondayKey, n * 7);
}

/** "11/30(월) ~ 12/4(금)" — 주 키(월요일) 기준 월~금 범위 글자 */
export function weekRangeText(mondayKey) {
  return `${formatShort(mondayKey)} ~ ${formatShort(fridayOf(mondayKey))}`;
}

/**
 * 오늘이 어떤 "요일 카드"의 날인가. 'goals'(목표 정하기) | 'review'(돌아보기) | null
 * goalWeekdays·reviewWeekdays는 0=일 … 6=토 (data/class-config.js). 둘 다에 들어 있으면 돌아보기가 우선.
 */
export function weekCardKind(todayKey, goalWeekdays, reviewWeekdays) {
  const w = weekdayOf(todayKey);
  if (Array.isArray(reviewWeekdays) && reviewWeekdays.includes(w)) return 'review';
  if (Array.isArray(goalWeekdays) && goalWeekdays.includes(w)) return 'goals';
  return null;
}

/** 오늘 이전 N일(오늘 제외 아님: 오늘 포함 N+1일) 목록 — 지난 6일 뒤늦게 기록용. 오래된 날짜부터. */
export function recentDays(todayKey, back = 6) {
  const out = [];
  for (let i = back; i >= 0; i--) out.push(addDays(todayKey, -i));
  return out;
}

/** 마감일까지 남은 날 수. 오늘 마감 0, 내일 1, 지났으면 음수 */
export function daysUntil(dueKey, todayKey) {
  return diffDays(todayKey, dueKey);
}

/** "D-3" / "D-day" / 지났으면 비난 없는 중립 문구 */
export function dDayLabel(dueKey, todayKey) {
  const n = daysUntil(dueKey, todayKey);
  if (n > 0) return `D-${n}`;
  if (n === 0) return 'D-day';
  return '마감일 지남';
}

/** "12/1(화)" */
export function formatShort(key) {
  const m = KEY_RE.exec(key);
  return `${Number(m[2])}/${Number(m[3])}(${weekdayName(key)})`;
}

/** "12/1" */
export function formatMonthDay(key) {
  const m = KEY_RE.exec(key);
  return `${Number(m[2])}/${Number(m[3])}`;
}

/** 그 달의 마지막 날(일) */
export function daysInMonth(year, month1) {
  return new Date(Date.UTC(year, month1, 0)).getUTCDate();
}
