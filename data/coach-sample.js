// "예시 기록으로 체험하기"에 쓰는 지어낸 기록 — 실제 학생 기록이 아니고, 어디에도 저장하지 않는다.
export const sampleHabits = [{ id: 'wake' }, { id: 'bedmk' }, { id: 'bed' }];

/** 계획을 세우는 요일(0=일 … 6=토) */
export const samplePlanWeekdays = [1, 2, 4];

/** 항목별로 "안 한 것으로 지어낼" 규칙. n은 예시 기록의 몇 번째 평일인지(0부터) */
export const sampleSkip = {
  wake: (weekday, n) => weekday === 1 || n % 9 === 4, // 월요일에는 일어나기를 빼 둔다
  bedmk: (weekday, n) => n % 3 === 2,
  bed: (weekday, n, planned) => (!planned && n % 4 !== 0) || n % 11 === 7, // 계획을 세운 날 밤에 더 자주 눕는다
};

export const sampleWeeks = 6;
