// 저장 결과를 알리는 한 줄(상태 문구). 문구가 있으면 눈에 띄는 안내 줄, 없으면 보이지 않는 빈 줄.
export function setStatus(el, text, notice = false) {
  el.textContent = text || '';
  el.setAttribute('class', text && notice ? 'storage-note' : 'note');
}
