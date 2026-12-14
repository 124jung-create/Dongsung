// 앱 시작: 설정 적용 → 상단 바·하단 탭 → 라우터
import { h } from './ui/dom.js';
import { messages } from '../data/messages.js';
import { store, loadProfile } from './core/store.js';
import { applySettings } from './ui/theme.js';
import { createTopbar } from './ui/topbar.js';
import { createTabbar } from './ui/tabbar.js';
import { createRouter, parseHash } from './router.js';
import { onboardingGuard } from './core/flow.js';
import { stubScreen } from './screens/stub.js';
import { settingsScreen } from './screens/settings.js';
import { welcomeScreen } from './screens/welcome.js';
import { homeScreen } from './screens/home.js';
import { checkScreen } from './screens/check.js';
import { calendarScreen } from './screens/calendar.js';
import { planScreen } from './screens/plan.js';
import { tasksScreen } from './screens/tasks.js';
import { taskFormScreen } from './screens/task-form.js';
import { weekScreen } from './screens/week.js';
import { weekReviewScreen } from './screens/week-review.js';
import { weekSummaryScreen } from './screens/week-summary.js';
import { helpScreen } from './screens/help.js';
import { aboutScreen } from './screens/about.js';
import { lazyScreen } from './ui/lazy-screen.js';
import { pruneStore } from './core/prune.js';
import { requestPersist } from './core/persist.js';
import { today } from './core/clock.js';

applySettings(loadProfile(store));
// 예시 체험 주소(#/coach?sample=1)로 바로 연 때는 아무것도 쓰지 않는다: 이번에는 정리·요청을 건너뛰고 다음에 열 때 한다.
const first = parseHash(window.location.hash);
if (!(first.path === '/coach' && first.query.sample === '1')) {
  pruneStore(today()); // 오래된 기록 정리(최근 200일 · 끝낸 과제 60일). 바뀐 것만 저장한다.
  if (loadProfile(store).onboarded) requestPersist(); // 지원하는 기기에서만 "기록을 지우지 말아 달라"고 요청(거절돼도 그대로 동작)
}

const s = messages.screens;
const stub = (title) => () => stubScreen(title);
// 끝·AI 코치·화분 화면은 들어갈 때 불러온다(홈을 열 때의 파일 수를 공개본 수준으로 유지). 설정·백업·정리는 즉시 불러오는 가벼운 코드만 쓴다.
const doneLoad = () => import('./screens/done.js');
const lazyDone = lazyScreen({ load: doneLoad, pick: 'doneScreen', title: s.done });
const lazyCoach = lazyScreen({ load: () => import('./screens/coach.js'), pick: 'coachScreen', title: s.coach });
const lazyGarden = lazyScreen({ load: () => import('./screens/garden.js'), pick: 'gardenScreen', title: s.garden });

// 경로 목록(PLAN 3.2). 구현된 화면부터 stub을 교체한다.
const routes = [
  { path: '/', title: s.home, render: homeScreen },
  { path: '/welcome', title: s.welcome, render: welcomeScreen },
  { path: '/check', title: s.check, render: checkScreen },
  { path: '/plan', title: s.plan, render: planScreen },
  { path: '/done', title: s.done, render: lazyDone },
  { path: '/tasks', title: s.tasks, render: tasksScreen },
  { path: '/tasks/new', title: s.taskNew, render: taskFormScreen },
  { path: '/tasks/:id', title: s.taskEdit, render: taskFormScreen },
  { path: '/week', title: s.week, render: weekScreen },
  { path: '/week/review', title: s.weekReview, render: weekReviewScreen },
  { path: '/week/summary', title: s.weekSummary, render: weekSummaryScreen },
  { path: '/calendar', title: s.calendar, render: calendarScreen },
  { path: '/coach', title: s.coach, render: lazyCoach },
  { path: '/garden', title: s.garden, render: lazyGarden },
  { path: '/settings', title: s.settings, render: settingsScreen },
  { path: '/help', title: s.help, render: helpScreen },
  { path: '/about', title: s.about, render: aboutScreen },
];

const topbar = createTopbar();
const tabbar = createTabbar();
const main = h('main', { class: 'main', id: 'main' });
const app = document.getElementById('app');
app.append(topbar.el, main, tabbar.el);

const router = createRouter({
  routes,
  outlet: main,
  guard: (ctx) => onboardingGuard(loadProfile(store), ctx.path), // 첫 실행 전에는 안내 화면으로
  onRoute(ctx, route) {
    if (store.isStale()) { showStale(); return; } // 옛 기록을 들고 있는 화면은 새로 불러오기 전에는 쓰지 않는다
    topbar.update();
    tabbar.setActive(ctx.path);
    app.classList.toggle('app--focus', ctx.path === '/welcome');
    document.title = `${route.title} · ${messages.appName}`;
    window.scrollTo(0, 0);
    const heading = main.querySelector('h1');
    if (heading) heading.focus({ preventScroll: true }); // 화면이 바뀐 것을 보조 기술에 알림
  },
});
router.start();

// 다른 탭에서 지우기·가져오기·되돌리기를 한 뒤 이 탭이 저장하려 하면: 저장하지 않고(store) 화면을 안내로 바꾼다
function showStale() {
  if (main.querySelector('#stale-notice')) return;
  const title = h('h1', { class: 'screen__title', tabindex: '-1' }, messages.stale.title);
  main.replaceChildren(h('section', { class: 'screen', id: 'stale-notice' }, title,
    h('p', { class: 'card card--soft', role: 'alert' }, messages.stale.text),
    h('button', { type: 'button', class: 'btn btn--main btn--primary', id: 'stale-reload', onclick: () => window.location.reload() }, messages.stale.reload)));
  title.focus({ preventScroll: true });
}
store.onStale(() => setTimeout(showStale, 0));
// 첫 화면이 그려진 뒤 한가할 때 끝 화면 모듈을 미리 받아 둔다(홈 → 끝 화면에서 기다리지 않게). 실패해도 괜찮고, 들어갈 때 다시 시도한다.
setTimeout(() => { doneLoad().catch(() => {}); }, 1500);

// 화면을 열어 둔 채 저장이 처음 안 되었을 때, 그 화면에 바로 한 줄 알린다(화면이 이미 알린 경우는 건너뜀)
store.onFail(() => {
  setTimeout(() => {
    if (main.querySelector('.storage-note')) return;
    const heading = main.querySelector('h1');
    if (heading) heading.after(h('p', { class: 'storage-note', id: 'global-save-note', role: 'status' }, messages.saveFailedNow));
  }, 0);
});

// 오래 열어 둔 화면이 다음 날이 되었을 때 날짜를 다시 맞춘다
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') topbar.update();
});
