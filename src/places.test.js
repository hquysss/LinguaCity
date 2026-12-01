import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLACES, MAP } from './places.js';

test('every Place sits on the city base, at least 6 units from any other', () => {
  for (const p of PLACES) {
    assert.ok(Math.abs(p.pos.x) < MAP.width / 2 - 2 && Math.abs(p.pos.z) < MAP.depth / 2 - 2, p.id);
  }
  for (const a of PLACES) for (const b of PLACES) {
    if (a !== b) assert.ok(Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) >= 6, `${a.id} vs ${b.id}`);
  }
});
