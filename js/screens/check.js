// 하루 체크 (M3 생활 부분) — 한 화면. 누르면 즉시 저장. 안 누른 항목은 그냥 비어 있다(실패 표시 없음).
import { h } from '../ui/dom.js';
import { messages } from '../../data/messages.js';
import { classConfig } from '../../data/class-config.js';
import { store, loadProfile, saveProfile } from '../core/store.js';
import { today } from '../core/clock.js';
import { recentDays, formatShort, isValidKey, addDays } from '../core/dates.js';
import { planToReview, setPlanResult } from '../core/plan.js';
import { resolveHabits, groupByWhen } from '../core/habits.js';
import { loadDays, saveDays, toggleHabit, canEditDate } from '../core/days.js';
import { storageNote } from '../ui/storage-note.js';

function habitButton(hab, checked, onToggle) {
  const btn = h(
    'button',
    { type: 'button', class: 'habit', 'aria-pressed': checked ? 'true' : 'false', 'data-habit': hab.id },
    h('span', { class: 'habit__box', 'aria-hidden': 'true' }),
    h('span', { class: 'habit__label' }, hab.label),
  );
  btn.addEventListener('click', () => onToggle(btn));
  return btn;
}

export function checkScreen(ctx) {
  const m = messages.check;
  const t = today();
  const back = classConfig.backfillDays;
  // 쿼리의 날짜가 틀렸거나 범위 밖이면 오늘로
  const wanted = ctx && ctx.query ? ctx.query.date : null;
  const dateKey = wanted && isValidKey(wanted) && canEditDate(wanted, t, back) ? wanted : t;
  const isToday = dateKey === t;

  let profile = loadProfile();
  let days = loadDays();
  const habits = resolveHabits(profile);
  const groups = groupByWhen(habits);

  const root = h(
    'section',
    { class: 'screen' },
    h('h1', { class: 'screen__title', tabindex: '-1' }, isToday ? m.title : m.titlePast(formatShort(dateKey))),
  );
  const note = storageNote();
  if (note) root.append(note);
  if (!isToday) root.append(h('p', { class: 'card card--soft', id: 'past-note' }, m.pastNote(formatShort(dateKey))));

  if (habits.length === 0) {
    root.append(h('div', { class: 'card' }, h('p', null, m.empty), h('a', { class: 'btn', href: '#/settings' }, m.toSettings)));
  } else {
    root.append(h('p', { class: 'lead' }, m.hint));
    const onToggle = (btn) => {
      const id = btn.dataset.habit;
      const r = toggleHabit({ days, profile, dateKey, habitId: id, today: t, back });
      if (!r.changed) return;
      days = r.days;
      profile = r.profile;
      saveDays(days, store); // 누르는 즉시 저장
      saveProfile(profile, store);
      btn.setAttribute('aria-pressed', r.checked ? 'true' : 'false');
      const note2 = root.querySelector('.storage-note');
      if (store.hasFailed() && !note2) root.querySelector('.screen__title').after(storageNote());
    };
    const dayHabits = (days[dateKey] && days[dateKey].habits) || {};
    for (const [when, title] of [
      ['lastNight', isToday ? m.lastNight : m.lastNightPast],
      ['today', isToday ? m.today : m.todayPast],
    ]) {
      if (groups[when].length === 0) continue;
      root.append(
        h(
          'section',
          { class: 'check-group', 'aria-labelledby': `grp-${when}` },
          h('h2', { class: 'check-group__title', id: `grp-${when}` }, title),
          h('div', { class: 'check-group__items' }, groups[when].map((hab) => habitButton(hab, dayHabits[hab.id] === true, onToggle))),
        ),
      );
    }
    const review = reviewSection();
    if (review) root.append(review);
    root.append(
      isToday
        ? h('a', { class: 'btn btn--main btn--primary', href: '#/plan', id: 'check-finish' }, messages.checkNext.toPlan)
        : h('a', { class: 'btn btn--main btn--primary', href: `#/done?date=${dateKey}`, id: 'check-finish' }, m.finish),
      h('p', { class: 'note note--center' }, m.savedNote),
    );
  }

  // 어젯밤 자습 계획을 지켰는지 3단계로. 안 눌러도 된다(비어 있어도 실패 표시 없음).
  function reviewSection() {
    const rv = planToReview(days, dateKey);
    if (!rv) return null;
    const rm = messages.review;
    const title = rv.planDate === addDays(dateKey, -1) ? rm.titleLastNight : rm.titleOther(formatShort(rv.planDate));
    const sec = h('section', { class: 'check-group review', id: 'review', 'aria-labelledby': 'grp-review' }, h('h2', { class: 'check-group__title', id: 'grp-review' }, title), h('p', { class: 'note' }, rm.hint));
    for (const p of rv.items) {
      const row = h('div', { class: 'review-item', role: 'group', 'aria-label': rm.legend(p.text), 'data-plan': p.id }, h('p', { class: 'review-item__text' }, p.text));
      const btns = h('div', { class: 'review-item__choices' });
      for (const [val, label] of Object.entries(rm.choices)) {
        const b = h('button', { type: 'button', class: 'chip chip--btn', 'data-value': val, 'aria-pressed': rv.results[p.id] === val ? 'true' : 'false' }, label);
        b.addEventListener('click', () => {
          const was = b.getAttribute('aria-pressed') === 'true';
          const next = setPlanResult({ days, dateKey, planDate: rv.planDate, planId: p.id, value: was ? null : val, today: t, back });
          if (next === days) return;
          days = next;
          saveDays(days, store);
          for (const x of btns.children) x.setAttribute('aria-pressed', !was && x.dataset.value === val ? 'true' : 'false');
        });
        btns.append(b);
      }
      row.append(btns);
      sec.append(row);
    }
    return sec;
  }

  // 지난 6일 뒤늦게 기록 (접어 둔다)
  const chips = h('div', { class: 'chips' });
  for (const k of recentDays(t, back).reverse()) {
    const label = k === t ? m.chipLabel(formatShort(k), true) : formatShort(k);
    chips.append(
      h('a', { class: 'chip', href: k === t ? '#/check' : `#/check?date=${k}`, 'aria-current': k === dateKey ? 'date' : null, 'data-date': k }, label),
    );
  }
  root.append(
    h('details', { class: 'other-days', open: !isToday ? true : null }, h('summary', null, m.otherDays), h('p', { class: 'note' }, m.otherDaysNote), chips),
  );
  return root;
}
