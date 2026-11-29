// Run: node --test src/utils/acquisition.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';

import { captureAcquisition, readAcquisition } from './acquisition.js';

const DAY = 24 * 3600 * 1000;
const NOW = Date.parse('2026-11-29T10:00:00Z');

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (k) => (data.has(k) ? data.get(k) : null),
    setItem: (k, v) => data.set(k, String(v)),
    removeItem: (k) => data.delete(k),
  };
}

const at = (href) => new URL(href);
const REGISTER = 'https://dashboard.markium.online/auth/jwt/register?utm_source=markium.online&utm_campaign=sell-hub';

test('stores utm on first visit', () => {
  const storage = memoryStorage();
  captureAcquisition({ location: at(REGISTER), referrer: 'https://markium.online/sell', storage, now: NOW });

  const a = readAcquisition({ storage, now: NOW });
  assert.equal(a.utm_source, 'markium.online');
  assert.equal(a.utm_campaign, 'sell-hub');
  assert.equal(a.landing_url, REGISTER);
  assert.equal(a.referrer, 'https://markium.online/sell');
  assert.equal(a.first_seen_at, new Date(NOW).toISOString());
});

test('keeps first touch across navigation', () => {
  const storage = memoryStorage();
  captureAcquisition({ location: at(REGISTER), referrer: '', storage, now: NOW });
  captureAcquisition({ location: at('https://dashboard.markium.online/auth/jwt/login'), referrer: '', storage, now: NOW + 1000 });
  captureAcquisition({
    location: at('https://dashboard.markium.online/auth/jwt/register?utm_campaign=other'),
    referrer: '',
    storage,
    now: NOW + 2000,
  });

  assert.equal(readAcquisition({ storage, now: NOW + 3000 }).utm_campaign, 'sell-hub');
});

test('ignores visits without utm', () => {
  const storage = memoryStorage();
  captureAcquisition({ location: at('https://dashboard.markium.online/auth/jwt/register'), referrer: 'https://google.com/', storage, now: NOW });

  assert.equal(readAcquisition({ storage, now: NOW }), null);
});

test('expires after 30 days', () => {
  const storage = memoryStorage();
  captureAcquisition({ location: at(REGISTER), referrer: '', storage, now: NOW });

  assert.equal(readAcquisition({ storage, now: NOW + 31 * DAY }), null);
});

test('survives storage that throws', () => {
  const broken = {
    getItem: () => {
      throw new Error('denied');
    },
    setItem: () => {
      throw new Error('denied');
    },
    removeItem: () => {
      throw new Error('denied');
    },
  };

  assert.doesNotThrow(() => captureAcquisition({ location: at(REGISTER), referrer: '', storage: broken, now: NOW }));
  assert.equal(readAcquisition({ storage: broken, now: NOW }), null);
});

test('survives a localStorage getter that throws (site data blocked)', () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('SecurityError: access denied');
    },
  });
  try {
    assert.doesNotThrow(() => captureAcquisition({ location: at(REGISTER), referrer: '', now: NOW }));
    assert.equal(readAcquisition({ now: NOW }), null);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
    else delete globalThis.localStorage;
  }
});
