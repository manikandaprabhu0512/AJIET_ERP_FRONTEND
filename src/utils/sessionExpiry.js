// Expiry drives navigation only; the backend still verifies JWT signatures.
export function tokenExpiresAt(token) {
  if (typeof token !== 'string' || token.split('.').length !== 3) return null;
  try {
    const encoded = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')));
    return typeof payload.exp === 'number' && Number.isFinite(payload.exp) ? payload.exp * 1000 : 0;
  } catch { return 0; }
}

export function watchSessionExpiry({ getToken, onExpire, now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout }) {
  let timer, stopped = false;
  function check() {
    clearTimer(timer);
    if (stopped) return;
    const token = getToken();
    const expires = tokenExpiresAt(token);
    if (expires === null) return;
    const remaining = expires - now();
    if (remaining <= 0) { onExpire(token); return; }
    timer = setTimer(check, Math.min(remaining, 2147483647));
  }
  return { check, stop() { stopped = true; clearTimer(timer); } };
}
