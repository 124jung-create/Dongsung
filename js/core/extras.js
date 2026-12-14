// 덧붙인 기록 — dorm:v1:extras. AI 코치 반응, 칭찬 말투 👍, 화분 스티커. 모두 기기 안에만 있고 요약에는 넣지 않는다.
//   { coach: { feedback: { <id>: { v: 'yes'|'no', at: 날짜 } } }, praise: { likes: { 날짜: 말투 } }, garden: { sticker: id|null } }
import { isValidKey, diffDays } from './dates.js';
import { STICKERS } from '../../data/plant.js';
import { store } from './store.js';

export const TONES = ['calm', 'bright', 'short']; // 칭찬 말투(문장은 data/praise.js — 키가 이 목록과 같아야 함, tests/growth.test.js)
export const MAX_FEEDBACK = 500;
export const MAX_LIKES = 1000;
// 반응을 남길 수 있는 경향은 4종류뿐: weekday:항목:요일(0~6) · plan:항목 · often:항목 · pair:항목:항목
const H = '[A-Za-z0-9_-]{1,40}';
const ID_RE = new RegExp(`^(weekday:${H}:[0-6]|(plan|often):${H}|pair:${H}:${H})$`);

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

export function emptyExtras() {
  return { coach: { feedback: {} }, praise: { likes: {} }, garden: { sticker: null } };
}

/** 믿을 수 있는 모양으로 정리한다. 쓸 수 없는 값의 수를 bad로 센다 */
export function sanitizeExtras(raw) {
  const out = emptyExtras();
  let bad = 0;
  if (!isPlain(raw)) return { extras: out, bad: 1 };
  const known = (obj, names) => { for (const k of Object.keys(obj)) if (!names.includes(k)) bad++; return obj; }; // 모르는 칸
  known(raw, ['coach', 'praise', 'garden']);
  for (const [name, field] of [['coach', 'feedback'], ['praise', 'likes'], ['garden', 'sticker']]) if (isPlain(raw[name])) known(raw[name], [field]);
  const part = (name) => {
    if (raw[name] === undefined) return {};
    if (isPlain(raw[name])) return raw[name];
    bad++;
    return {};
  };
  const sub = (obj, name) => {
    if (obj[name] === undefined) return {};
    if (isPlain(obj[name])) return obj[name];
    bad++;
    return {};
  };
  for (const [id, f] of Object.entries(sub(part('coach'), 'feedback'))) {
    if (ID_RE.test(id) && isPlain(f) && Object.keys(f).every((k) => k === 'v' || k === 'at') && (f.v === 'yes' || f.v === 'no') && isValidKey(f.at)) out.coach.feedback[id] = { v: f.v, at: f.at };
    else bad++;
  }
  for (const [k, tone] of Object.entries(sub(part('praise'), 'likes'))) {
    if (isValidKey(k) && TONES.includes(tone)) out.praise.likes[k] = tone;
    else bad++;
  }
  const sticker = part('garden').sticker;
  if (sticker !== undefined && sticker !== null) {
    if (typeof sticker === 'string' && has(STICKERS, sticker)) out.garden.sticker = sticker;
    else bad++;
  }
  if (Object.keys(out.coach.feedback).length > MAX_FEEDBACK || Object.keys(out.praise.likes).length > MAX_LIKES) bad++;
  return { extras: out, bad };
}

export function loadExtras(s = store) {
  return sanitizeExtras(s.get('extras', {})).extras;
}

/** 가장 최근 값을 읽어서 바꾼 뒤 저장한다(탭 두 개가 서로 덮어쓰지 않게). 돌려주는 값: { extras, saved } */
export function updateExtras(change, s = store) {
  const extras = loadExtras(s);
  change(extras);
  return { extras, saved: s.set('extras', extras) };
}

/** keepDays일보다 오래된 반응·👍를 뺀다(저장은 하지 않는다) */
export function pruneExtras(extras, todayKey, keepDays) {
  const fresh = (k) => diffDays(k, todayKey) < keepDays;
  const feedback = Object.fromEntries(Object.entries(extras.coach.feedback).filter(([, f]) => fresh(f.at)));
  const likes = Object.fromEntries(Object.entries(extras.praise.likes).filter(([k]) => fresh(k)));
  const removed = Object.keys(extras.coach.feedback).length - Object.keys(feedback).length + (Object.keys(extras.praise.likes).length - Object.keys(likes).length);
  return { extras: { coach: { feedback }, praise: { likes }, garden: { ...extras.garden } }, removed };
}
