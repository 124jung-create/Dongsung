// 홈(오늘) — 단계 1: 큰 버튼 1개 + 이번 주 카드 + (오래 쉬었다 왔을 때) 다시 왔네요
import { h } from '../ui/dom.js';
import { messages } from '../../data/messages.js';
import { classConfig } from '../../data/class-config.js';
import { loadProfile } from '../core/store.js';
import { today } from '../core/clock.js';
import { mondayOf, dDayLabel, weekCardKind } from '../core/dates.js';
import { loadWeeks, getWeek } from '../core/weeks.js';
import { loadTasks, nearestUpcoming, subjectLabel } from '../core/tasks.js';
import { getPlan } from '../core/plan.js';
import { loadDays, isFinished } from '../core/days.js';
import { weekDaysDone, shouldWelcomeBack } from '../core/stats.js';
import { storageNote } from '../ui/storage-note.js';
import { footerLinks } from '../ui/footer-links.js';

export function homeScreen() {
  const m = messages.home;
  const profile = loadProfile();
  const days = loadDays();
  const t = today();
  const finished = isFinished(days, t);
  const root = h('section', { class: 'screen' }, h('h1', { class: 'screen__title', tabindex: '-1' }, messages.screens.home));

  const note = storageNote();
  if (note) root.append(note);

  // 3일 이상 쉬었다 왔을 때: 밀린 기록을 요구하지 않고 오늘 것만 권한다
  const welcome = !finished && shouldWelcomeBack({ days, todayKey: t, createdAt: profile.createdAt, threshold: classConfig.welcomeBackMissedSchoolDays });
  if (welcome) {
    root.append(h('p', { class: 'card card--soft welcome-back', id: 'welcome-back' }, m.welcomeBack));
  }

  // 요일 카드(월=목표 정하기, 목·금=돌아보기)는 그 요일에 한 장만. 이미 정했거나 보냈으면 안 보이고,
  // "다시 왔네요"가 뜬 날은 오늘 것만 권하려고 보이지 않는다(홈 카드는 최대 4장).
  const weekKey = mondayOf(t);
  const weeks = loadWeeks();
  const thisWeek = getWeek(weeks, weekKey);
  const kind = weekCardKind(t, classConfig.goalWeekdays, classConfig.reviewWeekdays);
  const dayCard = welcome ? null : kind === 'goals' && thisWeek.goals.length === 0 ? messages.homeCards.weekdayGoals : kind === 'review' && !thisWeek.review.sentAt ? messages.homeCards.weekdayReview : null;
  if (dayCard) {
    root.append(
      h('section', { class: 'card card--soft', id: 'home-weekday', 'data-kind': kind, 'aria-labelledby': 'home-weekday-title' },
        h('h2', { class: 'card__title', id: 'home-weekday-title' }, dayCard.title),
        h('p', null, dayCard.text),
        h('a', { class: 'btn btn--small', href: kind === 'goals' ? '#/week' : '#/week/review', id: 'home-weekday-go' }, dayCard.button)),
    );
  }

  root.append(
    h(
      'a',
      { class: finished ? 'btn btn--main btn--done' : 'btn btn--main btn--primary', href: '#/check', id: 'home-check' },
      finished ? m.checked : m.check,
    ),
  );
  if (finished) root.append(h('p', { class: 'note note--center' }, m.checkedSub));

  const n = weekDaysDone(days, weekKey);
  const weekCard = h(
    'div',
    { class: 'card', id: 'home-weekcard' },
    n >= 1
      ? h('p', { class: 'week-days', id: 'home-week' }, m.weekDays(n))
      : h('p', { class: 'muted' }, m.weekEmpty),
    h('a', { class: 'btn btn--small', href: '#/calendar' }, m.toCalendar),
  );
  if (thisWeek.goals.length) {
    weekCard.append(
      h('h2', { class: 'card__title card__title--sub', id: 'home-goals-title' }, messages.homeCards.goalsTitle),
      h('ul', { class: 'mini-list', id: 'home-goals' }, thisWeek.goals.map((g) => h('li', null, h('span', { class: 'mini-list__text' }, g.text)))),
      h('a', { class: 'btn btn--small', href: '#/week', id: 'home-goals-go' }, messages.homeCards.goalsAll),
    );
  }
  // AI 코치·화분 진입: 카드를 늘리지 않고(홈 카드 최대 4장) "이번 주" 카드 안에 작은 링크로 둔다
  weekCard.append(
    h('p', { class: 'home-more', id: 'home-more' },
      h('a', { class: 'linkbtn', href: '#/coach', id: 'link-coach' }, messages.homeLinks.coach),
      h('a', { class: 'linkbtn', href: '#/garden', id: 'link-garden' }, messages.homeLinks.garden)),
  );
  root.append(weekCard);

  // 마감이 가까운 과제 2개
  const near = nearestUpcoming(loadTasks(), t, 2);
  const taskCard = h('section', { class: 'card', id: 'home-tasks', 'aria-labelledby': 'home-tasks-title' }, h('h2', { class: 'card__title', id: 'home-tasks-title' }, messages.homeCards.tasksTitle));
  if (near.length) {
    taskCard.append(h('ul', { class: 'mini-list' }, near.map((x) => h('li', null, h('span', { class: 'mini-list__text' }, `${subjectLabel(x.subject)} ${x.title}`), h('span', { class: 'mini-list__meta' }, dDayLabel(x.due, t))))));
  } else {
    taskCard.append(h('p', { class: 'muted' }, messages.tasks.empty));
  }
  taskCard.append(h('a', { class: 'btn btn--small', href: '#/tasks' }, near.length ? messages.homeCards.tasksAll : messages.tasks.add));
  root.append(taskCard);

  // 오늘 밤 계획
  const plan = getPlan(days, t);
  const planCard = h('section', { class: 'card', id: 'home-plan', 'aria-labelledby': 'home-plan-title' }, h('h2', { class: 'card__title', id: 'home-plan-title' }, messages.homeCards.planTitle));
  if (plan.length) planCard.append(h('ul', { class: 'mini-list' }, plan.map((p) => h('li', null, h('span', { class: 'mini-list__text' }, p.text)))));
  else planCard.append(h('p', { class: 'muted' }, messages.plan.listEmpty));
  planCard.append(h('a', { class: 'btn btn--small', href: '#/plan' }, plan.length ? messages.homeCards.planEdit : messages.plan.title));
  root.append(planCard, footerLinks());
  return root;
}
