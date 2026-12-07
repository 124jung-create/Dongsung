// DOM 도우미 — 문자열은 항상 textContent로만 넣는다. 학생 입력을 innerHTML에 넣지 않기 위한 규칙.
// h('button', { class: 'btn', onclick: fn, 'aria-label': '...' }, '글자', 다른요소)
export function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      // CSP(style-src 'self')가 인라인 style을 막는다. 모양은 CSS 클래스로만 바꾼다.
      if (k === 'style' || k === 'innerHTML' || k === 'outerHTML') throw new Error('h(): ' + k + ' 속성은 쓰지 않아요');
      if (k.startsWith('on') && typeof v === 'function') {
        el.addEventListener(k.slice(2), v);
      } else if (k === 'class') {
        el.className = v;
      } else if (k === 'text') {
        el.textContent = v;
      } else if (v === true) {
        el.setAttribute(k, '');
      } else {
        el.setAttribute(k, String(v));
      }
    }
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
}
