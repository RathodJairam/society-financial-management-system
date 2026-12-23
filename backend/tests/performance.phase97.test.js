import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearAllCache,
  getCachedValue,
  invalidateCacheByPrefix,
  setCachedValue,
} from '../src/utils/memoryCache.js';

test('memoryCache stores and retrieves values within TTL', () => {
  clearAllCache();
  setCachedValue('dashboard:overview:all', { totalIncome: 12000 }, 5000);
  const hit = getCachedValue('dashboard:overview:all');
  assert.deepEqual(hit, { totalIncome: 12000 });
});

test('memoryCache expires entries after TTL elapses', () => {
  clearAllCache();
  const realNow = Date.now;
  let now = 1_000_000;
  Date.now = () => now;
  try {
    setCachedValue('predictions:model-comparison:latest', { status: 'AVAILABLE' }, 1000);
    assert.deepEqual(getCachedValue('predictions:model-comparison:latest'), { status: 'AVAILABLE' });
    now += 1001;
    const miss = getCachedValue('predictions:model-comparison:latest');
    assert.equal(miss, null);
  } finally {
    Date.now = realNow;
  }
});

test('memoryCache invalidates entries by prefix only', () => {
  clearAllCache();
  setCachedValue('dashboard:overview:fy1', { ok: 1 }, 5000);
  setCachedValue('dashboard:overview:fy2', { ok: 2 }, 5000);
  setCachedValue('predictions:model-comparison:latest', { ok: 3 }, 5000);

  invalidateCacheByPrefix('dashboard:');

  assert.equal(getCachedValue('dashboard:overview:fy1'), null);
  assert.equal(getCachedValue('dashboard:overview:fy2'), null);
  assert.deepEqual(getCachedValue('predictions:model-comparison:latest'), { ok: 3 });
});

test('memoryCache bounds maximum entries without throwing', () => {
  clearAllCache();
  for (let i = 0; i < 205; i += 1) {
    setCachedValue(`k:${i}`, i, 5000);
  }
  assert.equal(getCachedValue('k:0'), null);
  assert.equal(getCachedValue('k:204'), 204);
  clearAllCache();
});
