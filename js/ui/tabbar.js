// 하단 탭 4개 — 위치 고정, 현재 탭은 aria-current="page" + 굵은 글씨 + 윗줄(색에만 의존하지 않음)
import { h } from './dom.js';
import { messages } from '../../data/messages.js';

export const TABS = [
  { id: 'home', href: '#/', icon: '🏠', label: messages.tabs.home, match: (p) => p === '/' || p === '/check' || p === '/plan' || p === '/done' },
  { id: 'tasks', href: '#/tasks', icon: '📚', label: messages.tabs.tasks, match: (p) => p === '/tasks' || p.startsWith('/tasks/') },
  { id: 'week', href: '#/week', icon: '🎯', label: messages.tabs.week, match: (p) => p === '/week' || p.startsWith('/week/') },
  { id: 'calendar', href: '#/calendar', icon: '📅', label: messages.tabs.calendar, match: (p) => p === '/calendar' },
];

/** 경로 → 활성 탭 id (없으면 null) */
export function activeTabId(path) {
  const t = TABS.find((tab) => tab.match(path));
  return t ? t.id : null;
}

export function createTabbar() {
  const links = new Map();
  const el = h(
    'nav',
    { class: 'tabbar', 'aria-label': '주요 화면' },
    TABS.map((tab) => {
      const a = h(
        'a',
        { class: 'tabbar__item', href: tab.href, 'data-tab': tab.id },
        h('span', { class: 'tabbar__icon', 'aria-hidden': 'true' }, tab.icon),
        h('span', { class: 'tabbar__label' }, tab.label),
      );
      links.set(tab.id, a);
      return a;
    }),
  );
  function setActive(path) {
    const active = activeTabId(path);
    for (const [id, a] of links) {
      if (id === active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
  }
  return { el, setActive };
}
