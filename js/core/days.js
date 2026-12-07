// 날짜별 기록 — dorm:v1:days = { "YYYY-MM-DD": { habits: {id:true}, counted: {id:true}, finished: bool } }
// - habits: 체크한 항목만 true로 저장한다(안 한 것은 키 자체가 없다).
// - counted: 누적 체크 수에 이미 센 항목. 해제했다가 다시 눌러도 두 번 세지 않고, 해제해도 누적은 줄지 않는다.
// 아래 함수는 모두 새 객체를 돌려주는 순수 함수다(저장은 호출한 쪽에서 한다).
import { isValidKey, diffDays } from './dates.js';
import { resolveHabits } from './habits.js';
import { store } from './store.js';

/** 기록일을 고칠 수 있는가: 올바른 날짜 · 오늘보다 미래가 아님 · 오늘 포함 back일 전까지 */
export function canEditDate(dateKey, todayKey, back) {
  if (!isValidKey(dateKey) || !isValidKey(todayKey)) return false;
  const ago = diffDays(dateKey, todayKey);
  return ago >= 0 && ago <= back;
}

export function dayCount(day) {
  if (!day || typeof day.habits !== 'object' || !day.habits) return 0;
  return Object.values(day.habits).filter((v) => v === true).length;
}

/**
 * 항목 하나 누르기/해제.
 * 돌려주는 값: { days, profile, checked, changed }
 * changed=false: 바꿀 수 없는 경우(날짜 범위 밖, 지금 쓰지 않는 항목)
 */
export function toggleHabit({ days, profile, dateKey, habitId, today, back }) {
  const unchanged = { days, profile, checked: false, changed: false };
  if (!canEditDate(dateKey, today, back)) return unchanged;
  if (!resolveHabits(profile).some((h) => h.id === habitId)) return unchanged;

  const day = days[dateKey] || {};
  const habits = { ...(day.habits || {}) };
  const counted = { ...(day.counted || {}) };
  const wasChecked = habits[habitId] === true;
  let total = Number.isFinite(profile.totalChecks) ? profile.totalChecks : 0;

  if (wasChecked) {
    delete habits[habitId]; // 해제: 누적은 줄이지 않는다
  } else {
    habits[habitId] = true;
    if (!counted[habitId]) {
      counted[habitId] = true;
      total += 1;
    }
  }
  return {
    days: { ...days, [dateKey]: { ...day, habits, counted, finished: day.finished === true } },
    profile: { ...profile, totalChecks: total },
    checked: !wasChecked,
    changed: true,
  };
}

/** "다 했어요"를 누른 날 표시 → 홈에서 "오늘 것 끝 ✓" */
export function markFinished(days, dateKey, today, back) {
  if (!canEditDate(dateKey, today, back)) return days;
  const day = days[dateKey] || {};
  if (day.finished === true) return days;
  return { ...days, [dateKey]: { habits: {}, counted: {}, ...day, finished: true } };
}

export function isFinished(days, dateKey) {
  return !!(days[dateKey] && days[dateKey].finished === true);
}

/** 저장된 값이 이상해도 앱이 멈추지 않게 days를 읽는다 */
export function loadDays(s = store) {
  const d = s.get('days', {});
  return d && typeof d === 'object' && !Array.isArray(d) ? d : {};
}

export function saveDays(days, s = store) {
  return s.set('days', days);
}
