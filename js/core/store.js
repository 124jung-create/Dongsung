// 저장소 래퍼 — localStorage('dorm:v1:' 접두어). 서버로 보내는 것은 없다.
// 저장이 안 되는 기기(사생활 보호 모드·용량 초과)에서는 메모리로 계속 동작하고 failed 상태만 알린다.
import { sanitizeEntries } from './habits.js';

export const PREFIX = 'dorm:v1:';
export const SCHEMA_VERSION = 1;

/** storage: localStorage 호환 객체(getItem/setItem/removeItem/key/length). 테스트에서는 가짜를 넣는다. */
export function createStore(storage) {
  const memory = new Map(); // 저장 실패 시 대신 쓰는 메모리 사본
  let failed = false; // 한 번이라도 저장에 실패했는가
  const listeners = new Set();

  function markFailed() {
    if (!failed) {
      failed = true;
      listeners.forEach((fn) => fn());
    }
  }

  function get(name, fallback = null) {
    const k = PREFIX + name;
    if (memory.has(k)) return memory.get(k);
    try {
      const raw = storage ? storage.getItem(k) : null;
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch {
      return fallback; // 읽기 실패·깨진 JSON → 기본값 (기존 값은 덮어쓰지 않음)
    }
  }

  function set(name, value) {
    const k = PREFIX + name;
    try {
      if (!storage) throw new Error('no storage');
      storage.setItem(k, JSON.stringify(value));
      memory.delete(k);
      return true;
    } catch {
      memory.set(k, value);
      markFailed();
      return false;
    }
  }

  function remove(name) {
    const k = PREFIX + name;
    memory.delete(k);
    try {
      if (storage) storage.removeItem(k);
    } catch {
      /* 무시 */
    }
  }

  /** 이 앱의 키(dorm:v1:)만 모두 지운다. 개발용 날짜(dorm:dev:)는 건드리지 않는다. */
  function clearAll() {
    memory.clear();
    try {
      if (!storage) return;
      const keys = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k && k.startsWith(PREFIX)) keys.push(k);
      }
      keys.forEach((k) => storage.removeItem(k));
    } catch {
      /* 무시 */
    }
  }

  return {
    get,
    set,
    remove,
    clearAll,
    /** 저장에 실패한 적이 있으면 true → 화면에 "이 기기에서는 저장이 안 돼요" 한 줄 */
    hasFailed: () => failed,
    onFail: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

function browserStorage() {
  try {
    const s = globalThis.localStorage;
    if (!s) return null;
    const probe = PREFIX + '__probe';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

const hasStorage = browserStorage();
/** 앱이 쓰는 기본 저장소 */
export const store = createStore(hasStorage); // 저장소가 없으면 null → 메모리로 동작, 첫 set에서 failed 표시

export const DEFAULT_PROFILE = Object.freeze({
  version: SCHEMA_VERSION,
  onboarded: false,
  createdAt: null,
  habits: [],
  retired: [],
  accent: 'blue',
  theme: 'system',
  textSize: 'm',
  totalChecks: 0,
  milestonesShown: [],
});

export const ACCENTS = ['blue', 'green', 'purple', 'coral'];
export const THEMES = ['system', 'light', 'dark'];
export const TEXT_SIZES = ['m', 'l'];

/** 저장된 프로필을 읽는다. 값이 이상하면 기본값으로 보정한다. */
export function loadProfile(s = store) {
  const p = s.get('profile', null);
  const base = { ...DEFAULT_PROFILE, habits: [], retired: [], milestonesShown: [] };
  if (!p || typeof p !== 'object') return base;
  const out = { ...base, ...p };
  out.habits = sanitizeEntries(out.habits); // 알 수 없는 항목·중복 제거
  if (!Array.isArray(out.retired)) out.retired = [];
  if (!Array.isArray(out.milestonesShown)) out.milestonesShown = [];
  if (!Number.isFinite(out.totalChecks) || out.totalChecks < 0) out.totalChecks = 0;
  if (!ACCENTS.includes(out.accent)) out.accent = base.accent;
  if (!THEMES.includes(out.theme)) out.theme = base.theme;
  if (!TEXT_SIZES.includes(out.textSize)) out.textSize = base.textSize;
  return out;
}

export function saveProfile(profile, s = store) {
  return s.set('profile', { ...profile, version: SCHEMA_VERSION });
}
