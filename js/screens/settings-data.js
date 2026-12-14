// 설정의 "기록 보관" 카드들 — 백업 받기 · 가져오기(미리 보기 → 확인) · 되돌리기 · 모든 기록 지우기(두 번 확인).
// 원칙: 지우기·덮어쓰기 앞에서는 "하지 않기"가 기본(처음 포커스)이고, 하지 않는다고 해도 아무것도 바뀌지 않는다.
// 글은 모두 textContent로만 넣는다.
import { h, clear } from '../ui/dom.js';
import { messages } from '../../data/messages.js';
import { today } from '../core/clock.js';
import { formatShort } from '../core/dates.js';
import { store, loadProfile } from '../core/store.js';
import { loadDays } from '../core/days.js';
import { loadTasks } from '../core/tasks.js';
import { loadWeeks } from '../core/weeks.js';
import { loadExtras } from '../core/extras.js';
import {
  buildBackup, parseBackup, backupFileName, applyImport, undoInfo, restoreUndo, discardUndo, clearAllRecords, describeRecords, MAX_BACKUP_CHARS,
} from '../core/backup.js';
import { persistState } from '../core/persist.js';
import { pruneHeld, resumePruning } from '../core/prune.js';
import { applySettings } from '../ui/theme.js';
import { downloadText, readFileText } from '../ui/download.js';
import { setStatus } from '../ui/save-status.js';

const m = messages.settings;

function recordParts(c) {
  const parts = [];
  if (c.days > 0) parts.push(m.partDays(c.days));
  if (c.tasks > 0) parts.push(m.partTasks(c.tasks));
  if (c.weeks > 0) parts.push(m.partWeeks(c.weeks));
  let text = parts.join(', ');
  if (text && c.first && c.last) text += ` (${m.partRange(formatShort(c.first), formatShort(c.last))})`;
  return text;
}

/** 지금 저장된 기록을 백업 파일로 내려받는다. 파일 이름을 돌려준다 */
function exportNow() {
  const t = today();
  const name = backupFileName(t);
  downloadText(name, buildBackup({ profile: loadProfile(), days: loadDays(), tasks: loadTasks(), weeks: loadWeeks(), extras: loadExtras() }, t));
  return name;
}

/** 날짜가 크게 바뀌어 오래된 기록 정리를 멈춘 상태: 알리고, 두 번 눌러야(처음 초점은 그만두기) 다시 켠다 */
function holdNotice(onChanged) {
  const area = h('div', { id: 'prune-area' });
  const status = h('p', { class: 'note', id: 'prune-status', role: 'status' });
  const start = h('button', { type: 'button', class: 'btn', id: 'prune-resume', onclick: () => ask() }, m.pruneResume);
  function close() { clear(area); start.hidden = false; start.focus(); }
  function ask() {
    start.hidden = true;
    const cancel = h('button', { type: 'button', class: 'btn btn--main', id: 'prune-cancel', onclick: close }, m.pruneCancel);
    area.append(h('p', null, m.pruneConfirmText), cancel,
      h('button', { type: 'button', class: 'btn', id: 'prune-confirm', onclick: () => {
        if (resumePruning(today(), store).ok) onChanged(m.pruneDone);
        else { close(); setStatus(status, messages.saveFailedNow, true); }
      } }, m.pruneConfirm));
    cancel.focus();
  }
  return h('div', { class: 'card card--soft', id: 'prune-hold' }, h('p', null, m.pruneHold), start, area, status);
}

/** 설정 화면에 붙일 카드 3장 [보관·백업·가져오기, 되돌리기(있을 때만), 모든 기록 지우기]. onChanged(알림 글)는 기록이 바뀐 뒤 화면을 다시 그리게 한다 */
export function dataCards({ onChanged }) {
  const cards = [];

  // ---- 보관 · 백업 · 가져오기 ----
  const exportStatus = h('p', { class: 'note', id: 'export-status', role: 'status', 'aria-live': 'polite' });
  const persistLine = h('p', { class: 'note', id: 'persist-line' });
  persistState().then((st) => { if (st === 'yes' || st === 'no') persistLine.textContent = m.persist[st]; });
  const importArea = h('div', { id: 'import-area', role: 'region', 'aria-live': 'polite' });
  const fileInput = h('input', { type: 'file', id: 'backup-file', class: 'visually-hidden', accept: '.json,application/json' });

  function showError(error) {
    clear(importArea);
    importArea.append(h('p', { class: 'card card--soft', id: 'import-error', role: 'alert' }, m.importErrors[error] || m.importErrors.format, ' ', m.importNoChange));
  }

  function showPreview(parsed) {
    clear(importArea);
    const now = describeRecords({ days: loadDays(), tasks: loadTasks(), weeks: loadWeeks() });
    const nowText = recordParts(now);
    const cancel = h('button', { type: 'button', class: 'btn btn--main', id: 'import-cancel', onclick: () => { clear(importArea); fileInput.focus(); } }, m.previewCancel);
    const status = h('p', { class: 'note', id: 'import-status', role: 'status' });
    const apply = h('button', {
      type: 'button', class: 'btn', id: 'import-apply',
      onclick: () => {
        const r = applyImport(parsed.data, today(), store);
        if (!r.ok && r.error === 'partial') { applySettings(loadProfile()); onChanged(m.importPartial); return; } // 일부가 바뀜: 되돌리기 카드를 보여 준다
        if (!r.ok) { clear(importArea); importArea.append(h('p', { class: 'storage-note', id: 'import-save-error', role: 'alert' }, m.importSaveError)); return; }
        applySettings(loadProfile());
        onChanged(m.imported);
      },
    }, m.previewApply);
    const box = h('section', { class: 'card', id: 'import-preview', 'aria-labelledby': 'import-preview-title' },
      h('h2', { class: 'card__title', id: 'import-preview-title' }, m.previewTitle),
      h('p', null, recordParts(parsed.counts) ? m.previewFile(recordParts(parsed.counts)) : m.previewFileEmpty),
      h('p', null, nowText ? m.previewNow(nowText) : m.previewNowEmpty),
      h('button', { type: 'button', class: 'btn', id: 'import-backup-first', onclick: () => { const n = exportNow(); status.textContent = m.exported(n); } }, m.previewBackupFirst),
      cancel, apply, status);
    box.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') cancel.click(); });
    importArea.append(box);
    cancel.focus(); // 처음 포커스는 "그만두기"
  }

  fileInput.addEventListener('change', async () => {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    clear(importArea);
    if (file.size > MAX_BACKUP_CHARS * 3) { showError('tooBig'); fileInput.value = ''; return; }
    let text;
    try { text = await readFileText(file); } catch { showError('read'); fileInput.value = ''; return; }
    fileInput.value = ''; // 같은 파일을 다시 골라도 반응하도록
    const parsed = parseBackup(text);
    if (!parsed.ok) showError(parsed.error);
    else showPreview(parsed);
  });

  cards.push(h('section', { class: 'card', id: 'data-card', 'aria-labelledby': 'data-title' },
    h('h2', { class: 'card__title', id: 'data-title' }, m.dataTitle),
    h('p', { class: 'note note--top' }, m.dataIntro),
    h('p', { class: 'note' }, m.keepNote),
    persistLine,
    pruneHeld(store) ? holdNotice(onChanged) : null,
    h('button', { type: 'button', class: 'btn btn--main', id: 'backup-export', onclick: () => { const n = exportNow(); setStatus(exportStatus, m.exported(n)); } }, m.exportButton),
    h('p', { class: 'note' }, m.exportNote(backupFileName(today()))),
    exportStatus,
    h('label', { class: 'btn btn--main', for: 'backup-file', id: 'backup-import-label' }, m.importButton),
    fileInput,
    h('p', { class: 'note' }, m.importHint),
    importArea));

  // ---- 되돌리기(가져오기·되돌리기 직전 기록이 남아 있을 때만) ----
  const u = undoInfo(store);
  if (u) {
    const undoStatus = h('p', { class: 'note', id: 'undo-status', role: 'status' });
    cards.push(h('section', { class: 'card', id: 'undo-card', 'aria-labelledby': 'undo-title' },
      h('h2', { class: 'card__title', id: 'undo-title' }, m.undoTitle),
      h('p', null, m.undoText(formatShort(u.savedAt))),
      h('button', {
        type: 'button', class: 'btn', id: 'undo-restore',
        onclick: () => {
          const r = restoreUndo(today(), store);
          if (!r.ok && r.error === 'partial') { applySettings(loadProfile()); onChanged(m.importPartial); return; }
          if (!r.ok) { setStatus(undoStatus, m.undoSaveError, true); return; }
          applySettings(loadProfile());
          onChanged(m.undone);
        },
      }, m.undoButton),
      h('button', { type: 'button', class: 'btn btn--small', id: 'undo-drop', onclick: () => { if (discardUndo(store)) onChanged(m.undoDropped); else setStatus(undoStatus, m.undoDropFailed, true); } }, m.undoDrop),
      undoStatus));
  }

  // ---- 모든 기록 지우기(두 번 확인) ----
  const clearArea = h('div', { id: 'clear-area', role: 'region', 'aria-live': 'polite' });
  const startBtn = h('button', { type: 'button', class: 'btn', id: 'clear-start', onclick: () => step1() }, m.clearStart);
  function close() { clear(clearArea); startBtn.hidden = false; startBtn.focus(); }
  function ask({ title, text, id, extra, next, nextLabel, nextId }) {
    startBtn.hidden = true;
    clear(clearArea);
    const cancel = h('button', { type: 'button', class: 'btn btn--main', id: 'clear-cancel', onclick: close }, m.clearCancel);
    const box = h('section', { class: 'card card--soft', id, 'aria-labelledby': id + '-title' },
      h('h2', { class: 'card__title', id: id + '-title' }, title), h('p', null, text), extra, cancel,
      h('button', { type: 'button', class: 'btn', id: nextId, onclick: next }, nextLabel));
    box.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') close(); });
    clearArea.append(box);
    cancel.focus(); // 처음 포커스는 "지우지 않을래요"
  }
  function step1() {
    const st = h('p', { class: 'note', id: 'clear-backup-status', role: 'status' });
    ask({
      title: m.clear1Title, text: m.clear1Text, id: 'clear-step1',
      extra: [h('button', { type: 'button', class: 'btn', id: 'clear-backup', onclick: () => { const n = exportNow(); st.textContent = m.exported(n); } }, m.clearBackup), st],
      next: step2, nextLabel: m.clearNext, nextId: 'clear-next',
    });
  }
  function step2() {
    ask({
      title: m.clear2Title, text: m.clear2Text, id: 'clear-step2', extra: null,
      next: () => {
        const r = clearAllRecords(store);
        if (!r.ok) { clear(clearArea); clearArea.append(h('p', { class: 'storage-note', id: 'clear-problem', role: 'alert' }, m.clearProblem)); startBtn.hidden = false; return; }
        applySettings(loadProfile());
        location.hash = '#/'; // 처음 실행 안내로 돌아간다
      },
      nextLabel: m.clearDo, nextId: 'clear-confirm',
    });
  }
  cards.push(h('section', { class: 'card', id: 'clear-card', 'aria-labelledby': 'clear-title' },
    h('h2', { class: 'card__title', id: 'clear-title' }, m.clearTitle),
    h('p', { class: 'note note--top' }, m.clearIntro),
    startBtn, clearArea));

  return cards;
}
