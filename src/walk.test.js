import { test } from 'node:test';
import assert from 'node:assert/strict';
import { step, doorInRange } from './walk.js';

const bounds = { minX: -25, maxX: 25, minZ: -19, maxZ: 19 };
const wall = { minX: 0, maxX: 4, minZ: -2, maxZ: 2 };

test('walks freely when nothing is in the way', () => {
  assert.deepEqual(step({ x: -5, z: 5 }, { x: 1, z: -1 }, [wall], bounds, 0.5), { x: -4, z: 4 });
});

test('stops at a wall instead of walking through it', () => {
  assert.deepEqual(step({ x: -1, z: 0 }, { x: 2, z: 0 }, [wall], bounds, 0.5), { x: -1, z: 0 });
});

test('slides along a wall when walking diagonally into it', () => {
  assert.deepEqual(step({ x: -1, z: 0 }, { x: 2, z: 1 }, [wall], bounds, 0.5), { x: -1, z: 1 });
});

test('cannot leave the map edge', () => {
  assert.deepEqual(step({ x: 24, z: 18 }, { x: 3, z: 3 }, [], bounds, 0.5), { x: 24.5, z: 18.5 });
});

const doors = [{ id: 'cafe', x: -9, z: 2 }, { id: 'library', x: 9, z: 2.25 }];

test('finds the Place whose door is within range', () => {
  assert.equal(doorInRange({ x: -8.5, z: 3.5 }, doors, 2.5), 'cafe');
});

test('no Place when standing away from every door', () => {
  assert.equal(doorInRange({ x: 0, z: 3 }, doors, 2.5), null);
});

test('no Place when standing behind the building, far from its front door', () => {
  assert.equal(doorInRange({ x: -9, z: -3 }, doors, 2.5), null);
});

test('the park has a round edge and its square corners remain walkable', () => {
  const island = [{ x: 0, z: 0, radius: 6 }];
  const move = pos => step(pos, { x: -.5, z: 0 }, island, bounds, .4);
  assert.deepEqual(move({ x: 6.5, z: 0 }), { x: 6.5, z: 0 });
  assert.deepEqual(move({ x: 5.5, z: 5 }), { x: 5, z: 5 });
});
