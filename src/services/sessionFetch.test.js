import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { sessionFetch } from './sessionFetch.js';
import { SESSION_EXPIRED_EVENT, getStoredSession } from '../utils/sessionManager.js';

const original = { fetch: globalThis.fetch, window: globalThis.window, document: globalThis.document, localStorage: globalThis.localStorage, sessionStorage: globalThis.sessionStorage };
afterEach(() => Object.assign(globalThis, original));
function fixture(status, body, sent = 'current-token') {
  const values = new Map([['ajiet_auth_token', 'current-token'], ['ajiet_current_user', JSON.stringify({ role: 'faculty', token: 'current-token' })], ['ajiet_is_logged_in', 'true'], ['saved-draft', 'keep']]);
  globalThis.localStorage = { getItem: key => values.get(key) ?? null, removeItem: key => values.delete(key) };
  globalThis.sessionStorage = { clear() {} };
  globalThis.document = { cookie: '' };
  globalThis.window = new EventTarget();
  globalThis.fetch = async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const events = [];
  window.addEventListener(SESSION_EXPIRED_EVENT, event => events.push(event.detail));
  return { values, events, request: () => sessionFetch('/api/test', { headers: { Authorization: `Bearer ${sent}` } }) };
}
test('expired authenticated responses clear auth, retain drafts and request the correct login portal', async () => {
  const f = fixture(401, { code: 'AUTH_SESSION_EXPIRED' });
  const response = await f.request();
  assert.equal(f.values.has('ajiet_auth_token'), false); assert.equal(f.values.get('saved-draft'), 'keep');
  assert.equal(f.events[0].role.category, 'faculty');
  assert.equal((await response.json()).code, 'AUTH_SESSION_EXPIRED');
});
test('permission errors, server failures and late responses for old tokens do not log users out', async () => {
  for (const status of [403, 503]) {
    const f = fixture(status, { message: 'Not permitted or temporarily unavailable' }); await f.request(); assert.equal(f.events.length, 0); assert.ok(f.values.has('ajiet_auth_token'));
  }
  const f = fixture(401, {}, 'older-token'); await f.request(); assert.equal(f.events.length, 0); assert.ok(f.values.has('ajiet_auth_token'));
});
test('legacy expired-session 403 responses redirect but invalid login attempts do not', async () => {
  const f = fixture(403, { message: 'Invalid or expired session. Please log in again.' }); await f.request(); assert.equal(f.events.length, 1);
  const login = fixture(401, { message: 'Invalid credentials' }); await sessionFetch('/auth/login', { method: 'POST' }); assert.equal(login.events.length, 0);
});
test('stored expired JWTs are never treated as authenticated on reload', () => {
  const f = fixture(200, {});
  const expired = `header.${Buffer.from(JSON.stringify({ exp: 1 })).toString('base64url')}.signature`;
  f.values.set('ajiet_auth_token', expired);
  assert.equal(getStoredSession(), null);
});
