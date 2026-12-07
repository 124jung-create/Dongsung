// 글자 정리 — 학생이 입력한 글(과제 내용·자습 계획)을 저장하기 전에 다듬는다. 순수 함수.
// 결과는 항상 "글자"일 뿐이다: HTML로 해석되지 않도록 화면에는 textContent로만 넣는다.

/**
 * 쓰는 도중 저장용: 제어문자(줄바꿈 포함)만 공백으로 바꾸고 max글자로 자른다. 공백은 그대로 둔다
 * (쓰는 중에 띄어쓰기가 지워지면 안 되므로). 읽거나 요약에 넣을 때 cleanText로 다듬는다.
 */
export function limitText(s, max) {
  if (typeof s !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return Array.from(s.replace(/[\u0000-\u001f\u007f]/g, ' ')).slice(0, max).join('');
}

/** 앞뒤 공백 제거, 연속 공백 하나로, 제어문자 제거, max글자(코드 포인트)로 자름. 문자열이 아니면 '' */
export function cleanText(s, max) {
  if (typeof s !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  const cleaned = s.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return Array.from(cleaned).slice(0, max).join('');
}
