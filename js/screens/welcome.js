// 첫 실행 안내 (M1): ① 저장 안내 → ② 생활 항목 고르기 → ③ 홈 화면 추가 안내. 어느 단계에서든 건너뛸 수 있다.
import { h, clear } from '../ui/dom.js';
import { messages } from '../../data/messages.js';
import { store, loadProfile, saveProfile } from '../core/store.js';
import { today } from '../core/clock.js';
import { recommendedHabits, validateSelection } from '../core/habits.js';
import { createHabitPicker } from '../ui/habit-picker.js';
import { storageNote } from '../ui/storage-note.js';

const TOTAL = 3;

export function welcomeScreen() {
  const m = messages.welcome;
  const profile = loadProfile();
  let step = 1;
  let picked = { entries: recommendedHabits(), retired: [] }; // 건너뛰어도 이 항목으로 시작
  let picker = null;
  const root = h('section', { class: 'screen screen--welcome' });

  function finish(entries, retired) {
    const p = loadProfile();
    saveProfile({ ...p, onboarded: true, createdAt: p.createdAt || today(), habits: entries, retired }, store);
    window.location.hash = '#/';
  }

  function skip() {
    finish(recommendedHabits(), []);
  }

  function stepBody() {
    if (step === 1) {
      return h('div', { class: 'card' }, h('ul', { class: 'welcome__lines' }, m.step1.lines.map((t) => h('li', null, t))));
    }
    if (step === 2) {
      if (!picker) {
        picker = createHabitPicker({
          entries: picked.entries,
          retired: picked.retired,
          lockMin: false,
          onChange: (s) => {
            picked = { entries: s.entries, retired: s.retired };
            renderNav();
          },
        });
      }
      return h('div', null, h('p', { class: 'lead' }, m.step2.hint), picker.el);
    }
    const sec = (g) => h('div', { class: 'card' }, h('h2', { class: 'card__title' }, g.title), h('p', null, g.text));
    return h('div', null, h('p', { class: 'lead' }, m.step3.intro), sec(m.step3.ios), sec(m.step3.android), sec(m.step3.samsung), h('p', { class: 'note' }, m.step3.keep));
  }

  let nav = null;
  function renderNav() {
    if (!nav) return;
    clear(nav);
    const valid = validateSelection(picked.entries).ok;
    if (step > 1) nav.append(h('button', { type: 'button', class: 'btn', onclick: () => { step -= 1; render(); } }, m.back));
    if (step < TOTAL) {
      const blocked = step === 2 && !valid;
      const next = h('button', {
        type: 'button', class: 'btn btn--primary', id: 'welcome-next',
        'aria-disabled': blocked ? 'true' : null, 'aria-describedby': blocked ? 'welcome-need' : null,
        onclick: () => {
          if (blocked) return;
          step += 1;
          render();
        },
      }, m.next);
      nav.append(next);
      if (blocked) nav.append(h('p', { class: 'form-error nav__need', id: 'welcome-need', role: 'status' }, m.step2.needMore));
    } else {
      nav.append(h('button', { type: 'button', class: 'btn btn--primary', id: 'welcome-start', onclick: () => finish(picked.entries, picked.retired) }, m.start));
    }
  }

  function render() {
    clear(root);
    const title = m[`step${step}`].title;
    root.append(
      h('p', { class: 'welcome__step' }, m.stepLabel(step, TOTAL)),
      h('h1', { class: 'screen__title', tabindex: '-1' }, title),
      stepBody(),
    );
    const note = storageNote();
    if (note) root.append(note);
    nav = h('div', { class: 'welcome__nav' });
    root.append(nav);
    renderNav();
    root.append(
      h('div', { class: 'welcome__skip' }, h('button', { type: 'button', class: 'linkbtn', id: 'welcome-skip', onclick: skip }, m.skip), h('p', { class: 'note' }, m.skipNote)),
    );
    const heading = root.querySelector('h1');
    if (heading && step > 1) heading.focus({ preventScroll: true });
    if (step > 1) window.scrollTo(0, 0);
  }

  render();
  void profile;
  return root;
}
