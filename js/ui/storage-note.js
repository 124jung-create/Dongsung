// 저장이 안 되는 기기에서만 보이는 한 줄 안내(팝업 아님). 저장이 되면 null.
import { h } from './dom.js';
import { messages } from '../../data/messages.js';
import { store } from '../core/store.js';

export function storageNote() {
  return store.hasFailed() ? h('p', { class: 'storage-note', role: 'status' }, messages.storageFailed) : null;
}
