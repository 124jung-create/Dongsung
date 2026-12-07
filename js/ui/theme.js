// 설정(테마·강조 색·글자 크기)을 <html>의 data 속성으로 적용한다. 색·크기는 CSS 변수가 정한다.
import { ACCENTS, THEMES, TEXT_SIZES } from '../core/store.js';

export function applySettings(profile, root = document.documentElement) {
  root.dataset.theme = THEMES.includes(profile.theme) ? profile.theme : 'system';
  root.dataset.accent = ACCENTS.includes(profile.accent) ? profile.accent : 'blue';
  root.dataset.text = TEXT_SIZES.includes(profile.textSize) ? profile.textSize : 'm';
}
