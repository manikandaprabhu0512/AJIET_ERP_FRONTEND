import { expireSession } from '../utils/sessionManager.js';

export async function sessionFetch(input, options) {
  const headers = new Headers(options?.headers || (typeof Request !== 'undefined' && input instanceof Request ? input.headers : undefined));
  const match = headers.get('Authorization')?.match(/^Bearer\s+(\S+)$/i);
  const response = await globalThis.fetch(input, options);
  if (match && [401, 403].includes(response.status)) {
    let invalid = response.status === 401;
    if (!invalid) {
      const body = await response.clone().json().catch(() => ({}));
      invalid = ['AUTH_SESSION_EXPIRED', 'AUTH_SESSION_INVALID'].includes(body.code) || body.message === 'Invalid or expired session. Please log in again.';
    }
    if (invalid) expireSession(match[1]);
  }
  return response;
}
