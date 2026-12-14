// 저장소 래퍼 — localStorage('dorm:v1:' 접두어). 서버로 보내는 것은 없다.
// 저장이 안 되는 기기(사생활 보호 모드·용량 초과)에서는 메모리로 계속 동작하고 failed 상태만 알린다.
import { sanitizeEntries } from './habits.js';

export const PREFIX = 'dorm:v1:';
export const SCHEMA_VERSION = 1;

// 기록 버전(dorm:v1:rev): 모든 기록 지우기·가져오기·되돌리기를 하면 새 값으로 바꾼다. 이 화면(탭)이 처음 읽은 값과
// 달라졌으면 옛 기록을 들고 있다는 뜻이므로 저장하지 않는다(지운 기록이 되살아나지 않게). 값 자체에는 정보가 없다.
export const REV_NAME = 'rev';

/**
 * storage: localStorage 호환 객체(getItem/setItem/removeItem/key/length). 테스트에서는 가짜를 넣는다.
 * writable=false: 읽기·지우기는 되지만 새 값을 못 쓰는 상태(용량 가득 등) — 처음부터 안내를 띄운다.
 */
export function createStore(storage, { writable = true } = {}) {
  const memory = new Map(); // 저장 실패 시 대신 쓰는 메모리 사본
  let failed = !writable; // 한 번이라도 저장에 실패했는가
  const listeners = new Set();
  const staleListeners = new Set();

  function readRaw(k) {
    try {
      return storage ? storage.getItem(k) : null;
    } catch {
      return null;
    }
  }
  let knownRev = readRaw(PREFIX + REV_NAME);

  /** 다른 탭이 지우기·가져오기·되돌리기를 했는가 */
  const isStale = () => !!storage && readRaw(PREFIX + REV_NAME) !== knownRev;

  function refuseStale() {
    if (!isStale()) return false;
    staleListeners.forEach((fn) => fn());
    return true;
  }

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
    if (refuseStale()) return false;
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
    if (refuseStale()) return;
    const k = PREFIX + name;
    memory.delete(k);
    try {
      if (storage) storage.removeItem(k);
    } catch {
      /* 무시 */
    }
  }

  /** 저장된 글자 그대로(없으면 null) — 가져오기·되돌리기의 원상 복구용 */
  function getRaw(name) {
    const k = PREFIX + name;
    return memory.has(k) ? JSON.stringify(memory.get(k)) : readRaw(k);
  }

  /** 실제 저장소에 쓰고(null이면 지우고) 다시 읽어 확인한다. 메모리로 대신하지 않는다. 돌려주는 값: 확인되면 true */
  function putRaw(name, raw) {
    const k = PREFIX + name;
    try {
      if (!storage) return false;
      if (raw === null) storage.removeItem(k);
      else storage.setItem(k, raw);
      if (storage.getItem(k) !== raw) return false;
      memory.delete(k);
      return true;
    } catch {
      return false;
    }
  }

  /** 기록 버전을 새 값으로(이 화면은 새 값을 알게 된다) */
  function bumpRev() {
    const value = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    if (!putRaw(REV_NAME, value)) return false;
    knownRev = value;
    return true;
  }

  /**
   * 이 앱의 기록 키(dorm:v1:, 기록 버전 제외)를 모두 지운다. 개발용 날짜(dorm:dev:)는 건드리지 않는다.
   * 실제 저장소를 다시 읽어 남은 키가 없을 때만 true. 저장소를 읽을 수 없으면 확인할 수 없으므로 false.
   */
  function clearAll() {
    memory.clear();
    if (!storage) return false;
    const recordKeys = () => {
      const keys = [];
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k && k.startsWith(PREFIX) && k !== PREFIX + REV_NAME) keys.push(k);
      }
      return keys;
    };
    try {
      for (const k of recordKeys()) {
        try { storage.removeItem(k); } catch { /* 아래에서 남았는지 확인 */ }
      }
      const gone = recordKeys().length === 0;
      if (!bumpRev()) { // 새 값을 못 쓰면 옛 값을 지워서라도 다른 탭이 알아차리게
        try { storage.removeItem(PREFIX + REV_NAME); knownRev = null; } catch { /* 무시 */ }
      }
      return gone;
    } catch {
      return false;
    }
  }

  return {
    get,
    set,
    remove,
    getRaw,
    putRaw,
    bumpRev,
    clearAll,
    isStale,
    /** 저장에 실패한 적이 있으면 true → 화면에 "이 기기에서는 저장이 안 돼요" 한 줄 */
    hasFailed: () => failed,
    onFail: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    onStale: (fn) => {
      staleListeners.add(fn);
      return () => staleListeners.delete(fn);
    },
  };
}

/** 브라우저 저장소를 열어 본다. 읽기가 되면 그 저장소를 쓰고(지우기도 실제로 해야 하므로), 쓰기 가능 여부는 따로 알린다 */
export function openStorage(candidate) {
  try {
    if (!candidate) return { storage: null, writable: false };
    candidate.getItem(PREFIX + '__probe');
  } catch {
    return { storage: null, writable: false };
  }
  try {
    candidate.setItem(PREFIX + '__probe', '1');
    candidate.removeItem(PREFIX + '__probe');
    return { storage: candidate, writable: true };
  } catch {
    return { storage: candidate, writable: false };
  }
}

function browserStorage() {
  try {
    return openStorage(globalThis.localStorage);
  } catch {
    return { storage: null, writable: false };
  }
}

const opened = browserStorage();
/** 앱이 쓰는 기본 저장소 */
export const store = createStore(opened.storage, { writable: opened.writable || !opened.storage }); // 저장소가 없으면 메모리로 동작, 첫 set에서 failed 표시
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

export const BASE_ACCENTS = ['blue', 'green', 'purple', 'coral']; // 처음부터 쓰는 색(잠그지 않는다)
export const ACCENTS = [...BASE_ACCENTS, 'teal', 'plum', 'ocher']; // 뒤의 3색은 화분이 자라면 열린다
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
