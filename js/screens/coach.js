// 「나를 알아가는 AI」 (M12) — 잘 되는 때를 보여 주고 반응을 배운다. 예시 체험(?sample=1)은 아무것도 저장하지 않는다.
import { h, clear } from '../ui/dom.js';
import { messages } from '../../data/messages.js';
import { store, loadProfile } from '../core/store.js';
import { today } from '../core/clock.js';
import { formatShort, WEEKDAY_NAMES } from '../core/dates.js';
import { loadDays } from '../core/days.js';
import { resolveHabits } from '../core/habits.js';
import { learn, arrange, MIN_DAYS } from '../core/coach.js';
import { buildSample } from '../core/coach-sample.js';
import { loadExtras, updateExtras } from '../core/extras.js';
import { storageNote } from '../ui/storage-note.js';

const SHOW_DATES = 8;

function sentence(x) {
  const m = messages.coach;
  const night = x.habit.when === 'lastNight';
  if (x.type === 'weekday') return (night ? m.weekdayNight : m.weekday)(WEEKDAY_NAMES[x.weekday], x.habit.label);
  if (x.type === 'plan') return (night ? m.planNight : m.plan)(x.habit.label);
  if (x.type === 'pair') return m.pair(x.other.label, x.habit.label);
  return m.often(x.habit.label);
}

function whyLines(x) {
  const m = messages.coach;
  const night = x.habit.when === 'lastNight';
  const group = x.type === 'weekday' ? (night ? m.whyGroup.weekdayNight : m.whyGroup.weekday)(WEEKDAY_NAMES[x.weekday])
    : x.type === 'pair' ? m.whyGroup.pair(x.other.label)
      : m.whyGroup[x.type];
  const lines = [m.whyCount(group, x.n, x.k)];
  if (x.n2 > 0) lines.push(x.k2 > 0 ? m.whyOther(x.n2, x.k2) : m.whyOtherNone(x.n2));
  const recent = x.dates.slice(-SHOW_DATES).map(formatShort).join(', ');
  const list = x.dates.length > SHOW_DATES ? m.whyMore(recent) : recent;
  lines.push(night ? m.whyNights(list) : m.whyDates(list));
  return lines;
}

export function coachScreen(ctx) {
  const m = messages.coach;
  const sample = !!(ctx && ctx.query && ctx.query.sample === '1');
  const t = today();
  const data = sample ? buildSample(t) : { days: loadDays(), habits: resolveHabits(loadProfile()) };
  const result = learn({ days: data.days, habits: data.habits, todayKey: t });
  const memory = {}; // 예시 체험의 반응은 이 화면에만 둔다

  const root = h('section', { class: 'screen screen--coach' }, h('h1', { class: 'screen__title', tabindex: '-1' }, messages.screens.coach));
  const note = storageNote();
  if (note) root.append(note);
  if (sample) {
    root.append(h('div', { class: 'card card--soft coach-banner', id: 'coach-sample-banner' },
      h('p', null, m.sampleBanner),
      h('a', { class: 'btn btn--small', href: '#/coach', id: 'coach-sample-exit' }, m.sampleExit)));
  }
  const status = h('p', { class: 'note coach-status', id: 'coach-status', role: 'status', 'aria-live': 'polite', tabindex: '-1' });
  const body = h('div', { id: 'coach-body' });
  root.append(h('p', { class: 'coach-intro' }, m.intro), status, body);

  const feedback = () => (sample ? memory : loadExtras().coach.feedback);

  function react(id, v) {
    const clearIt = feedback()[id] && feedback()[id].v === v;
    const change = (f) => { if (clearIt) delete f[id]; else f[id] = { v, at: today() }; }; // 누른 순간의 날짜
    let saved = true;
    if (sample) change(memory);
    else saved = updateExtras((x) => change(x.coach.feedback), store).saved;
    draw();
    status.textContent = !saved ? messages.saveFailedNow : clearIt ? m.afterClear : v === 'yes' ? m.afterYes : m.afterNo;
    status.focus({ preventScroll: false });
  }

  function insightCard(x) {
    const why = h('div', { class: 'insight__why', hidden: true }, whyLines(x).map((line) => h('p', null, line)));
    const whyButton = h('button', {
      type: 'button', class: 'linkbtn insight__whybtn', 'aria-expanded': 'false',
      onclick: () => {
        why.hidden = !why.hidden;
        whyButton.setAttribute('aria-expanded', why.hidden ? 'false' : 'true');
      },
    }, m.why);
    const choice = (v, label) => h('button', { type: 'button', class: `chip chip--btn insight__${v}`, 'aria-pressed': x.reaction === v ? 'true' : 'false', onclick: () => react(x.id, v) }, label);
    return h('article', { class: 'card insight', 'data-id': x.id },
      sample ? h('p', { class: 'insight__badge' }, m.sampleBadge) : null,
      h('p', { class: 'insight__text' }, sentence(x)),
      h('div', { class: 'insight__choices' }, choice('yes', m.yes), choice('no', m.no)),
      whyButton, why);
  }

  function draw() {
    clear(body);
    if (result.learning) {
      body.append(h('p', { class: 'card', id: 'coach-learning' }, result.recorded === 0 ? m.learningEmpty : m.learning(result.recorded, MIN_DAYS)));
      return;
    }
    const { shown, hidden } = arrange(result.insights, feedback());
    if (!shown.length) body.append(h('p', { class: 'card', id: 'coach-none' }, hidden.length ? m.allHidden : m.noInsight));
    else body.append(...shown.map(insightCard), h('p', { class: 'note', id: 'coach-tendency' }, m.tendency));
    if (hidden.length) {
      body.append(h('details', { class: 'task-done', id: 'coach-hidden' },
        h('summary', null, m.hiddenTitle(hidden.length)),
        h('ul', { class: 'plan-list' }, hidden.map((x) => h('li', { class: 'plan-item', 'data-id': x.id },
          h('span', { class: 'plan-item__text' }, sentence(x)),
          h('button', { type: 'button', class: 'btn btn--small coach-restore', onclick: () => react(x.id, 'no') }, m.restore))))));
    }
  }
  draw();

  if (!sample) root.append(h('a', { class: 'btn btn--main', href: '#/coach?sample=1', id: 'coach-sample-start' }, m.sampleStart));
  root.append(
    h('section', { class: 'card', id: 'coach-how', 'aria-labelledby': 'coach-how-title' },
      h('h2', { class: 'card__title', id: 'coach-how-title' }, m.howTitle),
      h('ul', { class: 'plain-list' }, m.howLines.map((line) => h('li', null, line)))),
    h('a', { class: 'btn btn--main', href: '#/' }, messages.done.toHome));
  return root;
}
