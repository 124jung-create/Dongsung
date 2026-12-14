// 나의 화분 — 누적 체크 수(줄지 않음)에 따라 자란다. (교사 검토 필요: 이름·설명·간격)
// min: 이 누적 체크 수부터 그 단계. 항목 3~6개를 평일에 체크하면 10번은 1~2주 안에 닿는다(하루 1개만 눌러도 평일 10일).
// unlock: 그 단계에서 새로 열리는 것. 원래 있던 색·설정은 잠그지 않는다(새 색 3가지·스티커 3가지만).
export const STAGES = [
  { id: 'seed', min: 0, name: '씨앗', alt: '흙 속에 씨앗이 있는 화분', unlock: null },
  { id: 'sprout', min: 10, name: '새싹', alt: '작은 새싹이 올라온 화분', unlock: { type: 'sticker', id: 'star' } },
  { id: 'leaf', min: 30, name: '어린 잎', alt: '어린 잎 네 장이 난 화분', unlock: { type: 'color', id: 'teal' } },
  { id: 'stem', min: 50, name: '줄기', alt: '줄기가 길게 자란 화분', unlock: { type: 'sticker', id: 'moon' } },
  { id: 'bud', min: 100, name: '꽃봉오리', alt: '꽃봉오리가 맺힌 화분', unlock: { type: 'color', id: 'plum' } },
  { id: 'flower', min: 200, name: '꽃', alt: '꽃이 활짝 핀 화분', unlock: { type: 'color', id: 'ocher' } },
  { id: 'tree', min: 300, name: '나무', alt: '작은 나무가 된 화분', unlock: { type: 'sticker', id: 'butterfly' } },
];

export const STICKERS = {
  star: { name: '별', alt: '별 스티커' },
  moon: { name: '달', alt: '달 스티커' },
  butterfly: { name: '나비', alt: '나비 스티커' },
};
