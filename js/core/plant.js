// 나의 화분 — 단계와 열린 것은 누적 체크 수에서 계산한다(따로 저장하지 않으므로 줄거나 어긋나지 않는다).
import { STAGES } from '../../data/plant.js';

export function stageIndex(total) {
  let i = 0;
  STAGES.forEach((s, n) => { if (total >= s.min) i = n; });
  return i;
}

/** { index, stage, next: 다음 단계|null, toNext: 남은 체크 수(1 이상)|null } */
export function plantState(total) {
  const index = stageIndex(total);
  const next = STAGES[index + 1] || null;
  return { index, stage: STAGES[index], next, toNext: next ? next.min - total : null };
}

/** 지금까지 열린 것의 id 목록. type: 'sticker' | 'color' */
export function unlocked(total, type) {
  return STAGES.slice(0, stageIndex(total) + 1).filter((s) => s.unlock && s.unlock.type === type).map((s) => s.unlock.id);
}

/** 그 누적 수에서 시작하는 단계(축하할 때 쓴다) */
export function stageAt(min) {
  return STAGES.find((s) => s.min === min) || null;
}
