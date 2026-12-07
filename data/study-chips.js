// 자습 계획 추천 칩 — "과목 × 활동". 학생은 과목을 고르고(안 골라도 됨) 활동 칩을 누르면
// "수학 문제집 풀기"처럼 계획이 한 줄 만들어진다. (교사 검토 필요)
// subject: false 인 활동은 과목을 붙이지 않는다(예: 독서).
// 계획 글은 30자 이내여야 한다(과목 이름 + 활동 이름).
export const activities = [
  { id: 'textbook', label: '교과서 복습',   subject: true },
  { id: 'workbook', label: '문제집 풀기',   subject: true },
  { id: 'vocab',    label: '단어 외우기',   subject: true },
  { id: 'perf',     label: '수행평가 준비', subject: true },
  { id: 'wrong',    label: '오답 정리',     subject: true },
  { id: 'reading',  label: '독서',          subject: false },
];
