import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tokenExpiresAt, watchSessionExpiry } from './sessionExpiry.js';
const token = exp => `header.${Buffer.from(JSON.stringify({ exp })).toString('base64url')}.signature`;

test('JWT expiry uses the token timestamp rather than a fresh nine-hour window on reload', () => {
  assert.equal(tokenExpiresAt(token(32400)), 32400000);
  assert.equal(tokenExpiresAt('header.invalid.signature'), 0);
  assert.equal(tokenExpiresAt('header.e30.signature'), 0);
  assert.equal(tokenExpiresAt(undefined), null);
});

test('idle expiry is scheduled exactly at expiration and expired tokens are handled immediately', () => {
  let now = 1000, callback, delay, expired;
  const watch = watchSessionExpiry({ getToken: () => token(10), now: () => now, onExpire: value => { expired = value; }, setTimer: (fn, ms) => { callback = fn; delay = ms; return 1; }, clearTimer() {} });
  watch.check(); assert.equal(delay, 9000); assert.equal(expired, undefined);
  now = 10000; callback(); assert.equal(expired, token(10));
  watch.stop();
});

test('wake-up checks catch elapsed expiry and token replacement reschedules without logging out', () => {
  let now = 1000, current = token(5), delay, expirations = 0;
  const watch = watchSessionExpiry({ getToken: () => current, now: () => now, onExpire: () => expirations++, setTimer: (fn, ms) => { delay = ms; return 1; }, clearTimer() {} });
  watch.check(); assert.equal(delay, 4000);
  current = token(20); watch.check(); assert.equal(delay, 19000); assert.equal(expirations, 0);
  now = 25000; watch.check(); assert.equal(expirations, 1);
  watch.stop(); watch.check(); assert.equal(expirations, 1);
});
