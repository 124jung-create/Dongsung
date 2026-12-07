// 시계 — 앱 어디서든 "오늘"은 today() 하나만 쓴다.
// 개발·점검용: localStorage['dorm:dev:today'] 에 'YYYY-MM-DD'를 넣으면 그 날짜를 오늘로 본다.
import { isValidKey, keyFromLocalDate } from './dates.js';

export const DEV_TODAY_KEY = 'dorm:dev:today';

/** 순수 함수: 덮어쓰기 값이 올바르면 그것, 아니면 현지 날짜 */
export function resolveToday(now, override) {
  if (typeof override === 'string' && isValidKey(override)) return override;
  return keyFromLocalDate(now);
}

function readOverride() {
  try {
    return globalThis.localStorage ? globalThis.localStorage.getItem(DEV_TODAY_KEY) : null;
  } catch {
    return null; // 저장소 접근 불가(사생활 보호 모드 등)
  }
}

export function today() {
  return resolveToday(new Date(), readOverride());
}

/** 개발용: 오늘 날짜 덮어쓰기. null이면 해제 */
export function setDevToday(key) {
  try {
    if (key == null) globalThis.localStorage.removeItem(DEV_TODAY_KEY);
    else if (isValidKey(key)) globalThis.localStorage.setItem(DEV_TODAY_KEY, key);
  } catch {
    /* 무시 */
  }
}
