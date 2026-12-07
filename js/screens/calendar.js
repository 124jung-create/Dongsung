// 습관 달력 (M4) — 주 보기(항목별 월~금 점) / 월 보기(날짜 칸 농도).
// 해낸 것만 보여 준다: 빈 칸은 그냥 비어 있고, 퍼센트·연속 기록·"0일"은 어디에도 없다.
import { h } from '../ui/dom.js';
import { messages } from '../../data/messages.js';
import { loadProfile } from '../core/store.js';
import { today } from '../core/clock.js';
import { addDays, mondayOf, weekDays, weekdayOf, formatMonthDay, isValidKey, diffDays } from '../core/dates.js';
import { resolveHabits, labelForId } from '../core/habits.js';
import { loadDays } from '../core/days.js';
import { weekDaysDone, habitWeek, habitIdsInWeek, monthDaysDone, monthCells } from '../core/stats.js';
import { storageNote } from '../ui/storage-note.js';

const m = messages.calendar;

function link(view, anchor) {
  return `#/calendar?view=${view}&d=${anchor}`;
}

function earliestKey(days, createdAt) {
  let first = createdAt && isValidKey(createdAt) ? createdAt : null;
  for (const k of Object.keys(days)) if (isValidKey(k) && (!first || k < first)) first = k;
  return first;
}

function navButton({ href, text, label, enabled }) {
  if (!enabled) return h('span', { class: 'btn btn--small btn--off', 'aria-hidden': 'true' }, text);
  return h('a', { class: 'btn btn--small', href, 'aria-label': label }, text);
}

function viewSwitch(view, anchor) {
  const wrap = h('div', { class: 'seg', role: 'group', 'aria-label': m.viewLabel });
  for (const [v, text] of [['week', m.viewWeek], ['month', m.viewMonth]]) {
    wrap.append(h('a', { class: 'seg__item', href: link(v, anchor), 'aria-current': v === view ? 'true' : null }, text));
  }
  return wrap;
}

function dot(done, weekdayName) {
  return h('td', { class: 'cal__dotcell' }, h('span', { class: done ? 'dot dot--on' : 'dot', 'aria-hidden': 'true' }), h('span', { class: 'visually-hidden' }, m.cellLabel(weekdayName, done)));
}

function weekView({ days, profile, t, anchor, first }) {
  const monday = mondayOf(anchor);
  const thisMonday = mondayOf(t);
  const dates = weekDays(monday);
  const n = weekDaysDone(days, monday);
  const isThis = monday === thisMonday;
  const canPrev = !!first && monday > mondayOf(first);
  const canNext = monday < thisMonday;
  const current = resolveHabits(profile);
  const currentIds = new Set(current.map((x) => x.id));
  const pastIds = habitIdsInWeek(days, monday).filter((id) => !currentIds.has(id));

  const root = h('div', null);
  root.append(
    h(
      'div',
      { class: 'cal__nav' },
      navButton({ href: link('week', addDays(monday, -7)), text: m.prev, label: m.prevWeekLabel, enabled: canPrev }),
      h('p', { class: 'cal__range', id: 'cal-range' }, isThis ? `${m.thisWeek} · ` : '', m.weekRange(formatMonthDay(dates[0]), formatMonthDay(dates[4]))),
      navButton({ href: link('week', addDays(monday, 7)), text: m.next, label: m.nextWeekLabel, enabled: canNext }),
    ),
  );
  root.append(n >= 1 ? h('p', { class: 'week-days', id: 'cal-week-days' }, isThis ? m.thisWeekDays(n) : m.pastWeekDays(n)) : h('p', { class: 'muted', id: 'cal-week-days' }, m.weekEmpty));

  if (current.length === 0 && pastIds.length === 0) {
    root.append(h('div', { class: 'card' }, h('p', null, m.noHabits), h('a', { class: 'btn', href: '#/settings' }, messages.check.toSettings)));
    return root;
  }

  const head = h('tr', null, h('th', { scope: 'col', class: 'cal__corner' }, h('span', { class: 'visually-hidden' }, messages.check.today)));
  dates.forEach((k) => {
    head.append(h('th', { scope: 'col', class: k === t ? 'cal__wd cal__wd--today' : 'cal__wd' }, m.weekdayShort[weekdayOf(k)], k === t ? h('span', { class: 'visually-hidden' }, ` (${m.today})`) : null));
  });
  const body = h('tbody', null);
  // showTag: 이름을 아는 지난 항목에만 "(지난 항목)" 꼬리표를 붙인다. 이름을 모르면 대체 문구 "지난 항목"이 곧 꼬리표라 중복하지 않는다.
  const addRow = (label, retired, id, showTag = retired) => {
    const wk = habitWeek(days, id, monday);
    const tr = h('tr', { 'data-habit': id });
    tr.append(
      h(
        'th',
        { scope: 'row', class: retired ? 'cal__rowhead cal__rowhead--retired' : 'cal__rowhead' },
        h('span', { class: 'cal__label' }, label),
        showTag ? h('span', { class: 'cal__tag' }, ` (${m.retired})`) : null,
        wk.count >= 1 ? h('span', { class: 'cal__count' }, m.rowDays(wk.count)) : null,
      ),
    );
    wk.cells.forEach((done, i) => tr.append(dot(done, m.weekdayShort[weekdayOf(dates[i])])));
    body.append(tr);
  };
  current.forEach((x) => addRow(x.label, false, x.id));
  pastIds.forEach((id) => {
    const known = labelForId(profile, id);
    addRow(known || m.retired, true, id, !!known);
  });
  root.append(h('div', { class: 'card card--table' }, h('table', { class: 'cal__table', id: 'cal-week' }, h('thead', null, head), body)));
  return root;
}

function monthView({ days, profile, t, anchor, first }) {
  const [y, mo] = anchor.split('-').map(Number);
  const [ty, tm] = t.split('-').map(Number);
  const isThis = y === ty && mo === tm;
  const prev = mo === 1 ? [y - 1, 12] : [y, mo - 1];
  const next = mo === 12 ? [y + 1, 1] : [y, mo + 1];
  const keyOf = (yy, mm) => `${yy}-${String(mm).padStart(2, '0')}-01`;
  const canPrev = !!first && (y > Number(first.slice(0, 4)) || (y === Number(first.slice(0, 4)) && mo > Number(first.slice(5, 7))));
  const canNext = !isThis && (y < ty || (y === ty && mo < tm));
  const n = monthDaysDone(days, y, mo);
  const habitCount = Math.max(1, resolveHabits(profile).length);
  const weeks = monthCells(days, y, mo, habitCount, t);

  const root = h('div', null);
  root.append(
    h(
      'div',
      { class: 'cal__nav' },
      navButton({ href: link('month', keyOf(...prev)), text: m.prev, label: m.prevMonthLabel, enabled: canPrev }),
      h('p', { class: 'cal__range', id: 'cal-range' }, m.monthTitle(y, mo)),
      navButton({ href: link('month', keyOf(...next)), text: m.next, label: m.nextMonthLabel, enabled: canNext }),
    ),
  );
  root.append(n >= 1 ? h('p', { class: 'week-days', id: 'cal-month-days' }, m.monthDays(n)) : h('p', { class: 'muted', id: 'cal-month-days' }, m.monthEmpty));

  const head = h('tr', null, m.weekdayHeadsMon.map((w, i) => h('th', { scope: 'col', class: i >= 5 ? 'cal__wd cal__wd--weekend' : 'cal__wd' }, w)));
  const body = h('tbody', null);
  for (const wk of weeks) {
    const tr = h('tr', null);
    for (const c of wk) {
      if (!c) {
        tr.append(h('td', { class: 'cal__cell cal__cell--blank' }));
        continue;
      }
      const cls = ['cal__cell', `lv${c.level}`];
      if (c.today) cls.push('cal__cell--today');
      if (c.future) cls.push('cal__cell--future');
      if (c.weekend) cls.push('cal__cell--weekend');
      const [, cm, cd] = c.key.split('-').map(Number);
      tr.append(
        h(
          'td',
          { class: cls.join(' '), 'data-date': c.key, 'data-level': String(c.level) },
          h('span', { class: 'cal__num', 'aria-hidden': 'true' }, String(c.day)),
          h('span', { class: 'visually-hidden' }, m.dayLabel(cm, cd, c.count)),
        ),
      );
    }
    body.append(tr);
  }
  root.append(
    h('div', { class: 'card card--table' }, h('table', { class: 'cal__month', id: 'cal-month' }, h('thead', null, head), body)),
    h('p', { class: 'note' }, m.legend),
  );
  return root;
}

export function calendarScreen(ctx) {
  const t = today();
  const q = (ctx && ctx.query) || {};
  const view = q.view === 'month' ? 'month' : 'week';
  let anchor = q.d && isValidKey(q.d) ? q.d : t;
  if (diffDays(anchor, t) < 0) anchor = t; // 미래는 보지 않는다
  const profile = loadProfile();
  const days = loadDays();
  const first = earliestKey(days, profile.createdAt);

  const root = h('section', { class: 'screen' }, h('h1', { class: 'screen__title', tabindex: '-1' }, messages.screens.calendar));
  const note = storageNote();
  if (note) root.append(note);
  root.append(viewSwitch(view, anchor));
  root.append(view === 'month' ? monthView({ days, profile, t, anchor, first }) : weekView({ days, profile, t, anchor, first }));
  return root;
}
