// 개인정보·정보 (M11) — 무엇이 어디에 저장되는지, 선생님이 보는 것, 지우는 법. 문장은 모두 data/messages.js(about).
import { h } from '../ui/dom.js';
import { messages } from '../../data/messages.js';

export function aboutScreen() {
  const m = messages.about;
  const root = h('section', { class: 'screen' }, h('h1', { class: 'screen__title', tabindex: '-1' }, messages.screens.about), h('p', { class: 'lead' }, m.intro));
  for (const s of m.sections) {
    root.append(h('section', { class: 'card', id: `about-${s.id}`, 'aria-labelledby': `about-${s.id}-title` },
      h('h2', { class: 'card__title', id: `about-${s.id}-title` }, s.title),
      h('ul', { class: 'plain-list' }, s.lines.map((l) => h('li', null, l)))));
  }
  root.append(h('a', { class: 'btn', href: '#/help', id: 'about-to-help' }, m.toHelp));
  return root;
}
