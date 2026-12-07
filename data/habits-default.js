// 기본 생활 항목 — 교사가 만든 기본 목록. 학생이 이 중 3~6개를 고른다. (교사 검토 필요)
// when: "lastNight"(어젯밤 묶음) | "today"(오늘 묶음)
// recommended: 첫 실행에서 미리 골라 두는 항목("건너뛰기"를 눌러도 이 항목으로 시작)
// id는 한 번 정하면 바꾸지 않는다(지난 기록이 id로 남는다). 문구(label)는 자유롭게 고쳐도 된다.
export const habits = [
  { id: 'wake',  label: '제시간에 일어나기',    when: 'today',     recommended: true },
  { id: 'bfast', label: '아침 먹기',            when: 'today' },
  { id: 'bedmk', label: '침구 정리하기',        when: 'today',     recommended: true },
  { id: 'desk',  label: '책상·사물함 정리',     when: 'today' },
  { id: 'wash',  label: '샤워·세면',            when: 'today',     recommended: true },
  { id: 'laund', label: '빨래 정리하기',        when: 'today' },
  { id: 'water', label: '물 자주 마시기',       when: 'today' },
  { id: 'move',  label: '몸 움직이기 20분',     when: 'today' },
  { id: 'bed',   label: '소등 시간에 눕기',     when: 'lastNight', recommended: true },
  { id: 'study', label: '자습 시간에 집중하기', when: 'lastNight' },
  { id: 'prep',  label: '내일 준비물 챙기기',   when: 'lastNight' },
  { id: 'teeth', label: '자기 전 양치하기',     when: 'lastNight', recommended: true },
];
