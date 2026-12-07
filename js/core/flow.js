// 화면 흐름 규칙(순수 함수) — 첫 실행 안내를 마치지 않았으면 안내 화면으로 보낸다.
const OPEN_BEFORE_ONBOARDING = ['/welcome', '/about', '/help'];

/** 가야 할 다른 경로가 있으면 그 경로, 없으면 null */
export function onboardingGuard(profile, path) {
  const done = !!(profile && profile.onboarded);
  if (!done && !OPEN_BEFORE_ONBOARDING.includes(path)) return '/welcome';
  if (done && path === '/welcome') return '/';
  return null;
}
