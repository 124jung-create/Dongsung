// 화분 그림 — 저장소 안의 자체 SVG(assets/plant/). 붙인 스티커는 그림 위에 겹친다.
import { h } from './dom.js';
import { STICKERS } from '../../data/plant.js';

export function plantArt(stage, stickerId, extraClass = '') {
  return h('div', { class: `plant ${extraClass}`.trim() },
    h('img', { class: 'plant__img', src: `assets/plant/${stage.id}.svg`, alt: stage.alt, width: '160', height: '160', 'data-stage': stage.id }),
    stickerId ? h('img', { class: 'plant__sticker', src: `assets/plant/sticker-${stickerId}.svg`, alt: STICKERS[stickerId].alt, width: '48', height: '48', 'data-sticker': stickerId }) : null);
}
