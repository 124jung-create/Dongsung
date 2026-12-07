// 홈 아래·설정 아래의 작은 링크(도움이 필요할 때 · 개인정보·정보). 카드가 아니라 글 링크라서 홈 카드 수(최대 4장)에 들어가지 않는다.
import { h } from './dom.js';
import { messages } from '../../data/messages.js';

export function footerLinks() {
  const m = messages.homeLinks;
  return h('p', { class: 'footer-links', id: 'footer-links' },
    h('a', { class: 'linkbtn', href: '#/help', id: 'link-help' }, m.help),
    h('a', { class: 'linkbtn', href: '#/about', id: 'link-about' }, m.about));
}
