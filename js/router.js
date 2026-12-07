// 해시 라우터 — '#/경로?쿼리'. 없는 경로는 홈('#/')으로 보낸다.

/** '#/check?date=2026-12-01' → { path: '/check', query: { date: '2026-12-01' } } */
export function parseHash(hash) {
  let s = typeof hash === 'string' ? hash : '';
  if (s.startsWith('#')) s = s.slice(1);
  if (!s.startsWith('/')) s = '/' + s;
  const qi = s.indexOf('?');
  const rawPath = qi === -1 ? s : s.slice(0, qi);
  const query = {};
  if (qi !== -1) {
    for (const [k, v] of new URLSearchParams(s.slice(qi + 1))) query[k] = v;
  }
  let path = rawPath.replace(/\/{2,}/g, '/');
  if (path.length > 1 && path.endsWith('/')) path = path.slice(0, -1);
  return { path, query };
}

/** routes: [{ path: '/tasks/:id', ... }] — 위에서부터 먼저 맞는 것. 못 찾으면 null */
export function matchRoute(path, routes) {
  const parts = path.split('/').filter(Boolean);
  for (const route of routes) {
    const rparts = route.path.split('/').filter(Boolean);
    if (rparts.length !== parts.length) continue;
    const params = {};
    let ok = true;
    for (let i = 0; i < rparts.length; i++) {
      if (rparts[i].startsWith(':')) {
        let val = parts[i];
        try {
          val = decodeURIComponent(val);
        } catch {
          ok = false;
          break;
        }
        params[rparts[i].slice(1)] = val;
      } else if (rparts[i] !== parts[i]) {
        ok = false;
        break;
      }
    }
    if (ok) return { route, params };
  }
  return null;
}

/**
 * createRouter({ routes, outlet, onRoute })
 * route: { path, title, render(ctx) → Node }, ctx = { path, params, query }
 */
export function createRouter({ routes, outlet, onRoute, guard }) {
  function render() {
    const { path, query } = parseHash(window.location.hash);
    const found = matchRoute(path, routes);
    if (!found) {
      // 없는 경로 → 홈. 뒤로 가기 기록을 더럽히지 않도록 replace
      window.location.replace('#/');
      return;
    }
    const redirect = guard ? guard({ path, query }) : null;
    if (redirect) {
      window.location.replace('#' + redirect);
      return;
    }
    const ctx = { path, params: found.params, query };
    while (outlet.firstChild) outlet.removeChild(outlet.firstChild);
    outlet.append(found.route.render(ctx));
    onRoute(ctx, found.route);
  }
  function start() {
    window.addEventListener('hashchange', render);
    render();
  }
  return { start, render };
}
