// 도움이 필요할 때 (M10) — 정적 안내. 기록하지 않는다. 연락처는 data/help-contacts.js(교사 검토 필요).
import { h } from '../ui/dom.js';
import { messages } from '../../data/messages.js';
import { helpContacts, contactsReviewed } from '../../data/help-contacts.js';

export function helpScreen() {
  const m = messages.help;
  const root = h('section', { class: 'screen' }, h('h1', { class: 'screen__title', tabindex: '-1' }, messages.screens.help));
  root.append(
    h('p', { class: 'lead' }, m.intro),
    h('p', { class: 'card card--soft', id: 'help-urgent' }, m.urgent),
    h('section', { class: 'card', id: 'help-how', 'aria-labelledby': 'help-how-title' },
      h('h2', { class: 'card__title', id: 'help-how-title' }, m.howTitle),
      h('ul', { class: 'plain-list' }, m.howLines.map((l) => h('li', null, l)))),
  );
  const list = h('ul', { class: 'help-list', id: 'help-contacts' });
  for (const c of helpContacts) {
    const phone = typeof c.phone === 'string' && /^[0-9-]{3,20}$/.test(c.phone) ? c.phone : null;
    list.append(h('li', { class: 'help-item', 'data-contact': c.id },
      h('p', { class: 'help-item__name' }, c.name),
      h('p', { class: 'help-item__how' }, c.how),
      phone
        ? h('p', { class: 'help-item__phone' }, `${m.phoneLabel} `, h('a', { href: `tel:${phone}` }, phone))
        : h('p', { class: 'help-item__phone muted' }, m.phoneEmpty)));
  }
  root.append(h('section', { class: 'card', id: 'help-where', 'aria-labelledby': 'help-where-title' },
    h('h2', { class: 'card__title', id: 'help-where-title' }, m.contactsTitle),
    list,
    contactsReviewed ? null : h('p', { class: 'note', id: 'help-review' }, m.reviewNeeded)));
  root.append(h('p', { class: 'note' }, m.noRecord), h('a', { class: 'btn', href: '#/about', id: 'help-to-about' }, m.toAbout));
  return root;
}
