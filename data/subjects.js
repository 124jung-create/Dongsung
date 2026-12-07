// 과목 목록 — 과제·수행평가의 과목 선택과 자습 계획 추천 칩에서 쓴다. (교사 검토 필요)
// id는 한 번 정하면 바꾸지 않는다(저장된 과제가 id로 남는다). label은 자유롭게 고쳐도 된다.
// study: true인 과목만 자습 계획 추천 칩의 과목 줄에 나온다.
export const subjects = [
  { id: 'korean',  label: '국어',     study: true },
  { id: 'math',    label: '수학',     study: true },
  { id: 'english', label: '영어',     study: true },
  { id: 'social',  label: '사회',     study: true },
  { id: 'history', label: '역사',     study: true },
  { id: 'science', label: '과학',     study: true },
  { id: 'moral',   label: '도덕',     study: false },
  { id: 'tech',    label: '기술·가정', study: false },
  { id: 'info',    label: '정보',     study: false },
  { id: 'pe',      label: '체육',     study: false },
  { id: 'music',   label: '음악',     study: false },
  { id: 'art',     label: '미술',     study: false },
  { id: 'etc',     label: '기타',     study: false },
];
