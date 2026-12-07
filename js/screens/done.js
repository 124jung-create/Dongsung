// 끝 화면 — "오늘 것 끝!" + 누적 체크 수(줄지 않음) + 격려 한 줄(무작위) + 마일스톤(처음 넘을 때만, 나만 봄)
import { h } from '../ui/dom.js';
import { messages } from '../../data/messages.js';
import { classConfig } from '../../data/class-config.js';
import { store, loadProfile, saveProfile } from '../core/store.js';
import { today } from '../core/clock.js';
import { isValidKey } from '../core/dates.js';
import { loadDays, saveDays, markFinished, canEditDate } from '../core/days.js';
import { newMilestone } from '../core/stats.js';
import { storageNote } from '../ui/storage-note.js';

export function doneScreen(ctx, rng = Math.random) {
  const m = messages.done;
  const t = today();
  const wanted = ctx && ctx.query ? ctx.query.date : null;
  const dateKey = wanted && isValidKey(wanted) && canEditDate(wanted, t, classConfig.backfillDays) ? wanted : t;

  saveDays(markFinished(loadDays(), dateKey, t, classConfig.backfillDays), store);

  const profile = loadProfile();
  const ms = newMilestone(profile.totalChecks, profile.milestonesShown);
  if (ms.show !== null) saveProfile({ ...profile, milestonesShown: ms.shownAfter }, store);

  const line = m.encourage[Math.min(m.encourage.length - 1, Math.floor(rng() * m.encourage.length))];
  const root = h('section', { class: 'screen screen--done' }, h('h1', { class: 'screen__title', tabindex: '-1' }, messages.screens.done));
  const note = storageNote();
  if (note) root.append(note);
  root.append(h('p', { class: 'done__line', id: 'done-line' }, line));
  const card = h('div', { class: 'card' });
  if (profile.totalChecks >= 1) card.append(h('p', { class: 'done__total', id: 'done-total' }, m.total(profile.totalChecks)));
  if (ms.show !== null) card.append(h('p', { class: 'done__milestone', id: 'done-milestone' }, m.milestone(ms.show)));
  if (card.childNodes.length) root.append(card);
  root.append(
    h('a', { class: 'btn btn--main btn--primary', href: '#/' }, m.toHome),
    h('a', { class: 'btn btn--main', href: '#/calendar' }, m.toCalendar),
  );
  return root;
}
