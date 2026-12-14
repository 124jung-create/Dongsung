// 맞춤 칭찬 — 실제 한 일(facts)을 고르고, 좋아하는 말투를 배운다. 순수 함수이고 난수(rng)는 밖에서 넣는다.
import { praise } from '../../data/praise.js';
import { TONES } from './extras.js';
import { mondayOf, weekDays, formatShort } from './dates.js';
import { dayCount } from './days.js';
import { getPlan } from './plan.js';
import { planStatsInWeek, taskStatsForWeek } from './summary.js';

export const EXPLORE = 0.25; // 좋아하는 말투가 있어도 이만큼은 다른 말투를 섞는다

const pick = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

/**
 * 실제로 한 일(1 이상인 것만).
 *  - 대상 날: dateKey 하루의 체크 수.
 *  - 대상 주: 오늘이 속한 주(월~금, 과제는 월~일). 기준일: 오늘까지(그 뒤 날짜의 기록은 세지 않는다).
 *    dateKey가 지난 주면 "이번 주" 말은 하지 않는다(그 날의 체크 수만).
 * 주 단위 계산은 선생님께 내는 요약(summary.js)과 같은 함수를 쓴다(같은 계획은 한 번만 센다).
 */
export function praiseFacts({ days, tasks, dateKey, todayKey }) {
  const facts = [];
  if (dateKey > todayKey) return facts;
  const n = dayCount(days[dateKey]);
  if (n >= 1) facts.push(dateKey === todayKey ? { key: 'todayChecks', args: [n] } : { key: 'pastChecks', args: [n, formatShort(dateKey)] });

  const monday = mondayOf(todayKey);
  if (mondayOf(dateKey) !== monday) return facts;
  const week = weekDays(monday).filter((k) => k <= todayKey);
  const planDays = week.filter((k) => getPlan(days, k).length > 0).length;
  if (planDays >= 1) facts.push({ key: 'planDays', args: [planDays] });

  const planDone = planStatsInWeek(days, monday, todayKey).done;
  if (planDone >= 1) facts.push({ key: 'planDone', args: [planDone] });

  const checked = week.filter((k) => dayCount(days[k]) >= 1).length;
  if (checked >= 2) facts.push({ key: 'weekDays', args: [checked] });

  const finished = taskStatsForWeek(tasks, monday, todayKey).done;
  if (finished >= 1) facts.push({ key: 'tasksDone', args: [finished] });
  return facts;
}
export function likeCounts(likes) {
  const counts = Object.fromEntries(TONES.map((t) => [t, 0]));
  for (const t of Object.values(likes || {})) if (t in counts) counts[t]++;
  return counts;
}

/** 👍가 없으면 아무 말투나. 있으면 대부분 가장 많이 고른 말투, 가끔(EXPLORE) 다른 말투 */
export function chooseTone(likes, rng = Math.random) {
  const counts = likeCounts(likes);
  const top = Math.max(...TONES.map((t) => counts[t]));
  if (top === 0) return pick(TONES, rng);
  const favorites = TONES.filter((t) => counts[t] === top);
  const others = TONES.filter((t) => counts[t] !== top);
  if (others.length && rng() < EXPLORE) return pick(others, rng);
  return pick(favorites, rng);
}

/** 돌려주는 값: { tone, key, text } */
export function makePraise({ days, tasks, likes, dateKey, todayKey }, rng = Math.random) {
  const tone = chooseTone(likes, rng);
  const facts = praiseFacts({ days, tasks, dateKey, todayKey });
  if (!facts.length) return { tone, key: 'none', text: pick(praise[tone].none, rng) };
  const f = pick(facts, rng);
  return { tone, key: f.key, text: praise[tone][f.key](...f.args) };
}
