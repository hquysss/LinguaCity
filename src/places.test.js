import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PLACES, MAP, placeFromSearch } from './places.js';

test('printed links open the matching Place even with other query parameters', () => {
  for (const place of PLACES) {
    assert.equal(placeFromSearch(`?quality=low&place=${place.id}`), place);
  }
});

test('missing or unknown Places leave the normal welcome screen in place', () => {
  for (const search of ['', '?place=', '?place=unknown', '?place=__proto__', '?place=park%2Flibrary']) {
    assert.equal(placeFromSearch(search), undefined);
  }
});

test('the 6 Places of the layout, in menu order', () => {
  assert.deepEqual(PLACES.map((p) => p.id), ['school', 'hospital', 'supermarket', 'library', 'cafe', 'park']);
});

test('every Place sits on the city base, at least 6 units from any other', () => {
  for (const p of PLACES) {
    assert.ok(Math.abs(p.pos.x) < MAP.width / 2 - 2 && Math.abs(p.pos.z) < MAP.depth / 2 - 2, p.id);
  }
  for (const a of PLACES) for (const b of PLACES) {
    if (a !== b) assert.ok(Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) >= 6, `${a.id} vs ${b.id}`);
  }
});
