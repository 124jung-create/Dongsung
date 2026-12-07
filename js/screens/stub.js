// 아직 만들지 않은 화면의 자리표시. 단계가 진행되면 각 화면 파일로 교체된다.
import { h } from '../ui/dom.js';
import { messages } from '../../data/messages.js';

export function stubScreen(title) {
  return h(
    'section',
    { class: 'screen' },
    h('h1', { class: 'screen__title', tabindex: '-1' }, title),
    h('div', { class: 'card' }, h('p', null, messages.stub)),
  );
}
