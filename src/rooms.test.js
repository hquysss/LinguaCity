import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLACES } from './places.js';
import { rooms } from './rooms.js';

test('every place has a day and night room and four distinct vocabulary points', () => {
  for (const { id } of PLACES) {
    const { items, title } = rooms[id];
    assert.ok(title);
    assert.equal(items.length, 4);
    assert.equal(new Set(items.map(item => item[2])).size, items.length);
    for (const [x, y, word, meaning] of items) {
      assert.ok(x > 0 && x < 100 && y > 0 && y < 100, id);
      assert.ok(word && meaning, id);
    }
    const art = ['', '-night'].map(suffix =>
      readFileSync(new URL(`../public/rooms/${id}${suffix}.webp`, import.meta.url)));
    for (const image of art) assert.equal(image.toString('ascii', 8, 12), 'WEBP', id);
    assert.ok(!art[0].equals(art[1]), id);
  }
});
