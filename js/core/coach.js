// 「나를 알아가는 AI」 — 기기 안의 간단한 통계 학습. 모두 순수 함수이고 밖으로 보내는 것이 없다.
//
// 배우는 방법: "어떤 때"에 항목을 챙긴 횟수를 세고, 평활한 빈도 (k+1)/(n+2)로 바꿔 그 밖의 때와 견준다.
// 기록이 적으면 평활 때문에 가운데(반반) 쪽으로 눌리고, 최소 표본에 못 미치면 아예 말하지 않는다.
// 잘 되는 조건(더 자주 챙긴 때)만 고른다. 원인이 아니라 함께 나타난 경향이다.
//
// 날짜 맞추기: "어젯밤" 항목은 적은 날의 전날 밤에 한 일이므로, 요일·계획은 그 밤(적은 날 - 1)을 본다.
import { addDays, isValidKey, weekdayOf, diffDays } from './dates.js';
import { dayCount } from './days.js';
import { getPlan } from './plan.js';

export const MIN_DAYS = 7; // 전체 기록이 이만큼 모이기 전에는 "배우는 중"
export const MIN_GROUP = 4; // 견주는 양쪽에 각각 필요한 표본
export const MIN_HITS = 3; // 그 조건에서 실제로 챙긴 횟수
export const MIN_GAP = 0.15; // 평활 빈도 차이가 이보다 작으면 경향이라고 하지 않는다
export const OFTEN_RATE = 0.7;
export const MAX_SHOW = 3;

export const smooth = (k, n) => (k + 1) / (n + 2);

/** 배우는 데 쓰는 날: 오늘 이전의, 체크가 하나라도 있는 날(오늘은 아직 진행 중이라 뺀다) */
export function recordKeys(days, todayKey) {
  return Object.keys(days || {}).filter((k) => isValidKey(k) && diffDays(k, todayKey) > 0 && dayCount(days[k]) >= 1).sort();
}

function observations(days, keys, habit) {
  const done = (k) => !!(days[k] && days[k].habits && days[k].habits[habit.id] === true);
  const first = keys.find(done); // 항목을 처음 체크한 날부터(고르기 전의 날은 세지 않는다)
  if (!first) return [];
  return keys.filter((k) => k >= first).map((k) => {
    const when = habit.when === 'lastNight' ? addDays(k, -1) : k;
    return { record: k, when, done: done(k), weekday: weekdayOf(when), planned: getPlan(days, when).length > 0 };
  });
}

function contrast(obs, inGroup) {
  const a = obs.filter(inGroup);
  const b = obs.filter((o) => !inGroup(o));
  const k = a.filter((o) => o.done).length;
  const k2 = b.filter((o) => o.done).length;
  if (a.length < MIN_GROUP || b.length < MIN_GROUP || k < MIN_HITS) return null;
  const gap = smooth(k, a.length) - smooth(k2, b.length);
  if (gap < MIN_GAP) return null;
  return { n: a.length, k, n2: b.length, k2, score: gap * (a.length / (a.length + 4)), dates: a.filter((o) => o.done).map((o) => o.when) };
}

/**
 * habits: [{ id, label, when }] (resolveHabits 결과)
 * 돌려주는 값: { recorded, learning, insights: [{ id, type, habit, other?, weekday?, n, k, n2, k2, score, dates }] }
 */
export function learn({ days, habits, todayKey }) {
  const keys = recordKeys(days, todayKey);
  if (keys.length < MIN_DAYS) return { recorded: keys.length, learning: true, insights: [] };
  const insights = [];
  const obsById = new Map(habits.map((h) => [h.id, observations(days, keys, h)]));

  for (const habit of habits) {
    const obs = obsById.get(habit.id);
    for (let w = 0; w < 7; w++) {
      const c = contrast(obs, (o) => o.weekday === w);
      if (c) insights.push({ id: `weekday:${habit.id}:${w}`, type: 'weekday', habit, weekday: w, ...c });
    }
    const p = contrast(obs, (o) => o.planned);
    if (p) insights.push({ id: `plan:${habit.id}`, type: 'plan', habit, ...p });

    const k = obs.filter((o) => o.done).length;
    if (obs.length >= MIN_DAYS && smooth(k, obs.length) >= OFTEN_RATE) {
      const score = (smooth(k, obs.length) - 0.5) * (obs.length / (obs.length + 4)) * 0.5; // 조건이 없는 말이라 뒤쪽에
      insights.push({ id: `often:${habit.id}`, type: 'often', habit, n: obs.length, k, n2: 0, k2: 0, score, dates: obs.filter((o) => o.done).map((o) => o.when) });
    }
  }

  // 함께 챙기는 항목: 같은 때(어젯밤끼리·오늘끼리)만, 두 방향 중 더 뚜렷한 쪽 하나
  for (let i = 0; i < habits.length; i++) {
    for (let j = i + 1; j < habits.length; j++) {
      if (habits[i].when !== habits[j].when) continue;
      let best = null;
      for (const [a, b] of [[habits[i], habits[j]], [habits[j], habits[i]]]) {
        const obsA = obsById.get(a.id);
        const withA = new Set(obsA.filter((o) => o.done).map((o) => o.record));
        // 두 항목을 모두 볼 수 있었던 날에서만 센다(나중에 추가한 항목이 있기 전의 날은 '안 챙긴 날'이 아니다)
        const bothSince = new Set(obsA.map((o) => o.record));
        const c = contrast(obsById.get(b.id).filter((o) => bothSince.has(o.record)), (o) => withA.has(o.record));
        if (c && (!best || c.score > best.score)) best = { id: `pair:${habits[i].id}:${habits[j].id}`, type: 'pair', habit: b, other: a, ...c };
      }
      if (best) insights.push(best);
    }
  }
  return { recorded: keys.length, learning: false, insights };
}

/**
 * 반응을 반영해 순서와 고르기를 정한다.
 * - '아니에요': 접어 둔다(hidden). 같은 종류의 다른 문장도 뒤로 밀린다.
 * - '맞아요': 앞쪽에 둔다. 같은 종류도 조금 앞으로 온다.
 * 종류 가중치 = 2 × (맞아요+1)/(반응 수+2) — 반응이 없으면 1.
 */
export function arrange(insights, feedback = {}, max = MAX_SHOW) {
  const votes = new Map();
  for (const [id, f] of Object.entries(feedback)) {
    const type = id.split(':')[0];
    const v = votes.get(type) || { yes: 0, all: 0 };
    votes.set(type, { yes: v.yes + (f.v === 'yes' ? 1 : 0), all: v.all + 1 });
  }
  const weight = (type) => (votes.has(type) ? 2 * smooth(votes.get(type).yes, votes.get(type).all) : 1);
  const mine = (id) => (Object.prototype.hasOwnProperty.call(feedback, id) ? feedback[id].v : null);
  const ranked = insights
    .map((x) => ({ ...x, reaction: mine(x.id), rank: x.score * weight(x.type) }))
    .sort((a, b) => (b.reaction === 'yes') - (a.reaction === 'yes') || b.rank - a.rank || (a.id < b.id ? -1 : 1));
  const open = ranked.filter((x) => x.reaction !== 'no');
  const shown = [];
  const used = new Set();
  for (const x of open) { // 먼저 서로 다른 항목에 대한 말을 고른다
    if (shown.length < max && !used.has(x.habit.id)) { shown.push(x); used.add(x.habit.id); }
  }
  for (const x of open) if (shown.length < max && !shown.includes(x)) shown.push(x);
  shown.sort((a, b) => open.indexOf(a) - open.indexOf(b));
  return { shown, hidden: ranked.filter((x) => x.reaction === 'no') };
}
