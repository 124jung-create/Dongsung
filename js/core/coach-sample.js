// 예시 기록 만들기(저장하지 않음) — 지난 몇 주(이번 주 앞까지 온전한 주)의 평일에 지어낸 기록을 만든다. 어느 요일에 열어도 같은 모양이 나온다.
import { sampleHabits, samplePlanWeekdays, sampleSkip, sampleWeeks } from '../../data/coach-sample.js';
import { addDays, isWeekday, mondayOf, weekdayOf } from './dates.js';
import { resolveHabits } from './habits.js';

export function buildSample(todayKey) {
  const days = {};
  const at = (k) => days[k] || (days[k] = { habits: {}, counted: {}, finished: true });
  const habits = resolveHabits({ habits: sampleHabits });
  const end = mondayOf(todayKey);
  const start = addDays(end, -7 * sampleWeeks);
  let n = 0;
  for (let k = start; k < end; k = addDays(k, 1)) {
    const planNight = (key) => isWeekday(key) && samplePlanWeekdays.includes(weekdayOf(key));
    if (planNight(k)) at(k).plan = [{ id: 'p1', text: '예시 계획', taskId: null }];
    if (!isWeekday(k)) continue;
    for (const h of habits) {
      const night = h.when === 'lastNight' ? addDays(k, -1) : k;
      if (!sampleSkip[h.id](weekdayOf(night), n, planNight(night))) {
        at(k).habits[h.id] = true;
        at(k).counted[h.id] = true;
      }
    }
    n++;
  }
  return { days, habits };
}
