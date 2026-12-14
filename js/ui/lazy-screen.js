// 지연 불러오기 — 그 화면에 들어갈 때에만 화면 모듈을 불러온다(홈을 열 때의 파일 수를 줄이려고).
// 불러오는 동안은 제목만 있는 틀을 보여 주고, 불러오지 못하면 짧은 안내와 [다시 시도]를 보여 준다(빈 화면으로 멈추지 않음).
import { h, clear } from './dom.js';
import { messages } from '../../data/messages.js';

/**
 * load: () => import('...')  (각 호출은 새로 시도한다) · pick: 모듈에서 꺼낼 화면 함수 이름 · title: 제목
 * 돌려주는 값: 라우터의 render(ctx)
 */
export function lazyScreen({ load, pick, title }) {
  return function render(ctx) {
    const root = h('section', { class: 'screen screen--loading' }, h('h1', { class: 'screen__title', tabindex: '-1' }, title));
    const box = h('div', { id: 'lazy-box' });
    root.append(box);

    async function run() {
      // 현재 초점이 이 화면 안(또는 아무 곳도 아님)일 때만 옮긴다 — 상단 바·탭 등으로 옮겨 간 초점은 빼앗지 않는다
      const ownsFocus = () => root.contains(document.activeElement) || document.activeElement === document.body;
      const retrying = ownsFocus(); // 다시 시도 버튼을 지우기 전에 확인
      clear(box);
      let mod;
      try {
        mod = await load();
      } catch {
        if (!root.isConnected) return; // 그 사이 다른 화면으로 갔으면 아무것도 하지 않는다
        const hadFocus = retrying && ownsFocus();
        box.append(
          h('p', { class: 'card card--soft', id: 'lazy-failed', role: 'alert' }, messages.loadFailed.text),
          h('button', { type: 'button', class: 'btn btn--main', id: 'lazy-retry', onclick: run }, messages.loadFailed.retry),
        );
        if (hadFocus) box.querySelector('#lazy-retry').focus({ preventScroll: true });
        return;
      }
      if (!root.isConnected) return;
      const hadFocus = ownsFocus();
      const real = mod[pick](ctx);
      root.replaceWith(real);
      const heading = real.querySelector('h1');
      if (heading && hadFocus) heading.focus({ preventScroll: true });
    }
    run();
    return root;
  };
}
