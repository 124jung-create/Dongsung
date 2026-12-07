// 상단 바: 앱 이름 · 오늘 날짜 · 설정
import { h } from './dom.js';
import { messages } from '../../data/messages.js';
import { today } from '../core/clock.js';
import { formatShort } from '../core/dates.js';

export function createTopbar() {
  const dateEl = h('span', { class: 'topbar__date', id: 'topbar-date' });
  const el = h(
    'header',
    { class: 'topbar' },
    h('a', { class: 'topbar__brand', href: '#/' }, messages.appName),
    dateEl,
    h(
      'a',
      { class: 'topbar__settings', href: '#/settings', 'aria-label': messages.topbar.settingsLabel },
      h('span', { 'aria-hidden': 'true' }, '⚙'),
      h('span', { class: 'topbar__settings-text' }, messages.topbar.settings),
    ),
  );
  function update() {
    dateEl.textContent = formatShort(today());
  }
  update();
  return { el, update };
}
