// 저장 공간 보관 요청 — navigator.storage.persist()를 지원하는 기기에서만. 거절돼도 앱은 그대로 동작한다.
// 돌려주는 값: 'already'(이미 허락됨) | 'granted'(방금 허락됨) | 'denied' | 'unsupported'
export async function requestPersist(nav = globalThis.navigator) {
  const st = nav && nav.storage;
  if (!st || typeof st.persist !== 'function') return 'unsupported';
  try {
    if (typeof st.persisted === 'function' && (await st.persisted()) === true) return 'already';
    return (await st.persist()) === true ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

/** 요청하지 않고 지금 상태만: 'yes' | 'no' | 'unknown' */
export async function persistState(nav = globalThis.navigator) {
  const st = nav && nav.storage;
  if (!st || typeof st.persisted !== 'function') return 'unknown';
  try {
    return (await st.persisted()) === true ? 'yes' : 'no';
  } catch {
    return 'unknown';
  }
}
