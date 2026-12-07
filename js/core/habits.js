// 생활 항목 — 기본 목록(data/habits-default.js)과 학생이 직접 만든 항목을 합쳐서 다룬다. 모두 순수 함수.
//
// 프로필에 저장되는 모양:
//   profile.habits  = [ { id: 'wake' }, { id: 'c1', custom: true, label: '줄넘기 100번', when: 'today' } ]
//   profile.retired = [ { id: 'c2', label: '...' } ]   // 지운 직접 항목(지난 기록의 이름을 달력에 보여 주려고 남김)
import { habits as DEFAULTS } from '../../data/habits-default.js';

export const MIN_BASE = 3;
export const MAX_BASE = 6;
export const MAX_CUSTOM = 2;
export const CUSTOM_MAX_LEN = 20;
export const WHENS = ['lastNight', 'today'];

const baseById = new Map(DEFAULTS.map((h, i) => [h.id, { ...h, order: i }]));

/** 처음 시작할 때(또는 "건너뛰기") 미리 골라 두는 항목 */
export function recommendedHabits() {
  return DEFAULTS.filter((h) => h.recommended).map((h) => ({ id: h.id }));
}

export function baseHabitList() {
  return DEFAULTS.map((h) => ({ ...h }));
}

/** 글자 정리: 앞뒤 공백 제거, 연속 공백 하나로, 제어문자 제거, 길이 제한(글자 단위) */
export function normalizeLabel(s) {
  if (typeof s !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  const cleaned = s.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return Array.from(cleaned).slice(0, CUSTOM_MAX_LEN).join('');
}

/** 저장된 항목 한 개를 화면용으로 풀어 쓴다. 기본 목록에서 사라진 id는 null */
export function describeHabit(entry) {
  if (!entry || typeof entry.id !== 'string') return null;
  if (entry.custom) {
    const label = normalizeLabel(entry.label);
    if (!label) return null;
    return { id: entry.id, label, when: WHENS.includes(entry.when) ? entry.when : 'today', custom: true };
  }
  const b = baseById.get(entry.id);
  if (!b) return null;
  return { id: b.id, label: b.label, when: b.when, custom: false };
}

/** 지금 쓰는 항목 목록(화면 순서): 기본 항목은 목록 순서, 직접 항목은 그 뒤 */
export function resolveHabits(profile) {
  const entries = Array.isArray(profile && profile.habits) ? profile.habits : [];
  const seen = new Set();
  const base = [];
  const custom = [];
  for (const e of entries) {
    const d = describeHabit(e);
    if (!d || seen.has(d.id)) continue;
    seen.add(d.id);
    if (d.custom) custom.push(d);
    else base.push({ ...d, order: baseById.get(d.id).order });
  }
  base.sort((a, b) => a.order - b.order);
  return [...base.map(({ order, ...rest }) => rest), ...custom];
}

export function groupByWhen(list) {
  return {
    lastNight: list.filter((h) => h.when === 'lastNight'),
    today: list.filter((h) => h.when === 'today'),
  };
}

/** 어떤 id의 이름 — 지금 쓰는 항목 → 기본 목록 → 지운 직접 항목 순으로 찾는다. 못 찾으면 null */
export function labelForId(profile, id) {
  const cur = resolveHabits(profile).find((h) => h.id === id);
  if (cur) return cur.label;
  const b = baseById.get(id);
  if (b) return b.label;
  const r = (Array.isArray(profile && profile.retired) ? profile.retired : []).find((x) => x && x.id === id);
  return r && typeof r.label === 'string' ? normalizeLabel(r.label) || null : null;
}

export function countBase(entries) {
  return entries.filter((e) => !e.custom).length;
}
export function countCustom(entries) {
  return entries.filter((e) => e.custom).length;
}

/** 선택이 규칙(기본 3~6개, 직접 0~2개)에 맞는가 */
export function validateSelection(entries) {
  const base = countBase(entries);
  const custom = countCustom(entries);
  if (base < MIN_BASE) return { ok: false, reason: 'needMore', base, custom };
  if (base > MAX_BASE) return { ok: false, reason: 'tooMany', base, custom };
  if (custom > MAX_CUSTOM) return { ok: false, reason: 'tooManyCustom', base, custom };
  return { ok: true, reason: null, base, custom };
}

/** 기본 항목 켜기/끄기. 6개를 넘기게 켜는 것은 거절(그대로 돌려줌) */
export function toggleBase(entries, id) {
  if (!baseById.has(id)) return entries;
  if (entries.some((e) => !e.custom && e.id === id)) return entries.filter((e) => e.custom || e.id !== id);
  if (countBase(entries) >= MAX_BASE) return entries;
  return [...entries, { id }];
}

function nextCustomId(entries, retired) {
  const used = new Set([...entries, ...retired].map((e) => e.id));
  let n = 1;
  while (used.has('c' + n)) n++;
  return 'c' + n;
}

/** 직접 항목 추가. 결과: { ok, entries, error } — error: 'empty' | 'limit' | 'duplicate' | 'when' */
export function addCustom(entries, retired, rawLabel, when) {
  const label = normalizeLabel(rawLabel);
  if (!label) return { ok: false, entries, error: 'empty' };
  if (!WHENS.includes(when)) return { ok: false, entries, error: 'when' };
  if (countCustom(entries) >= MAX_CUSTOM) return { ok: false, entries, error: 'limit' };
  const lower = label.toLowerCase();
  const dup = entries.some((e) => {
    const d = describeHabit(e);
    return d && d.label.toLowerCase() === lower;
  });
  if (dup) return { ok: false, entries, error: 'duplicate' };
  const id = nextCustomId(entries, retired);
  return { ok: true, entries: [...entries, { id, custom: true, label, when }], error: null };
}

/** 직접 항목 지우기 → retired로 옮겨 지난 기록의 이름을 남긴다 */
export function removeCustom(entries, retired, id) {
  const target = entries.find((e) => e.custom && e.id === id);
  if (!target) return { entries, retired };
  const label = normalizeLabel(target.label);
  return {
    entries: entries.filter((e) => e !== target),
    retired: [...retired.filter((r) => r.id !== id), { id, label }].slice(-20),
  };
}

/** 저장된 profile.habits를 믿을 수 있는 모양으로 정리(알 수 없는 항목·중복 제거) */
export function sanitizeEntries(entries) {
  if (!Array.isArray(entries)) return [];
  const seen = new Set();
  const out = [];
  for (const e of entries) {
    const d = describeHabit(e);
    if (!d || seen.has(d.id)) continue;
    seen.add(d.id);
    out.push(d.custom ? { id: d.id, custom: true, label: d.label, when: d.when } : { id: d.id });
  }
  return out;
}
