// 끝 화면 — "오늘 것 끝!" + 실제 한 일을 짚는 칭찬(👍로 말투를 배움) + 누적 체크 수(줄지 않음) + 나의 화분
// 누적 마일스톤 = 화분이 자라는 순간. 축하는 한 번만(처음 넘을 때, 나만 봄).
import { h } from '../ui/dom.js';
import { messages } from '../../data/messages.js';
import { classConfig } from '../../data/class-config.js';
import { store, loadProfile, saveProfile } from '../core/store.js';
import { today } from '../core/clock.js';
import { isValidKey } from '../core/dates.js';
import { loadDays, saveDays, markFinished, canEditDate } from '../core/days.js';
import { loadTasks } from '../core/tasks.js';
import { newMilestone } from '../core/stats.js';
import { makePraise } from '../core/praise.js';
import { plantState, stageAt, unlocked } from '../core/plant.js';
import { loadExtras, updateExtras } from '../core/extras.js';
import { plantArt } from '../ui/plant-art.js';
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

  const extras = loadExtras();
  const line = makePraise({ days: loadDays(), tasks: loadTasks(), likes: extras.praise.likes, dateKey, todayKey: t }, rng);

  const root = h('section', { class: 'screen screen--done' }, h('h1', { class: 'screen__title', tabindex: '-1' }, messages.screens.done));
  const note = storageNote();
  if (note) root.append(note);
  root.append(h('p', { class: 'done__line', id: 'done-line', 'data-tone': line.tone, 'data-fact': line.key }, line.text));

  // 👍는 선택. 하루에 하나만 남기고, 다시 누르면 지운다.
  const likeStatus = h('p', { class: 'note', id: 'done-like-status', role: 'status', 'aria-live': 'polite' });
  const like = h('button', { type: 'button', class: 'chip chip--btn done__like', id: 'done-like', 'aria-pressed': extras.praise.likes[t] === line.tone ? 'true' : 'false' }, m.like);
  like.addEventListener('click', () => {
    const on = like.getAttribute('aria-pressed') !== 'true';
    const now = today(); // 화면을 오래 열어 두었어도 누른 날로 남긴다
    const r = updateExtras((x) => { if (on) x.praise.likes[now] = line.tone; else delete x.praise.likes[now]; }, store);
    like.setAttribute('aria-pressed', on ? 'true' : 'false');
    likeStatus.textContent = !r.saved ? messages.saveFailedNow : on ? m.liked : m.unliked;
  });
  root.append(like, likeStatus);

  const card = h('div', { class: 'card done__card' });
  if (profile.totalChecks >= 1) card.append(h('p', { class: 'done__total', id: 'done-total' }, m.total(profile.totalChecks)));
  if (ms.show !== null) card.append(h('p', { class: 'done__milestone', id: 'done-milestone' }, m.milestone(ms.show, stageAt(ms.show).name)));
  const sticker = unlocked(profile.totalChecks, 'sticker').includes(extras.garden.sticker) ? extras.garden.sticker : null;
  card.append(
    plantArt(plantState(profile.totalChecks).stage, sticker, 'plant--small'),
    h('a', { class: 'btn btn--small', href: '#/garden', id: 'done-garden' }, m.toGarden));
  root.append(card);

  root.append(
    h('a', { class: 'btn btn--main btn--primary', href: '#/' }, m.toHome),
    h('a', { class: 'btn btn--main', href: '#/calendar' }, m.toCalendar),
    h('p', { class: 'footer-links' }, h('a', { class: 'linkbtn', href: '#/coach', id: 'done-coach' }, m.toCoach)),
  );
  return root;
}
