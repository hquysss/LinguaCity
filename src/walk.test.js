import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { step, doorInRange, clearPolarAngle } from './walk.js';

const bounds = { minX: -25, maxX: 25, minZ: -19, maxZ: 19 };
const wall = { minX: 0, maxX: 4, minZ: -2, maxZ: 2 };

test('walks freely when nothing is in the way', () => {
  assert.deepEqual(step({ x: -5, z: 5 }, { x: 1, z: -1 }, [wall], bounds, 0.5), { x: -4, z: 4 });
});

test('stops at a wall instead of walking through it', () => {
  assert.deepEqual(step({ x: -1, z: 0 }, { x: 2, z: 0 }, [wall], bounds, 0.5), { x: -0.5, z: 0 });
});

test('slides along a wall when walking diagonally into it', () => {
  assert.deepEqual(step({ x: -1, z: 0 }, { x: 2, z: 1 }, [wall], bounds, 0.5), { x: -0.5, z: 1 });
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

test('long steps stop at the first wall from either direction', () => {
  const far = { ...wall, minX: 6, maxX: 7 };
  assert.equal(step({ x: -2, z: 1 }, { x: 15, z: 0 }, [far, wall], bounds, 0.5).x, -0.5);
  assert.equal(step({ x: 10, z: 1 }, { x: -15, z: 0 }, [wall, far], bounds, 0.5).x, 7.5);
});

test('the curved park boundary leaves the corners open and lets the player slide', () => {
  const move = (pos, x, z) => step(pos, { x, z }, [{ x: 0, z: 0, radius: 5 }], bounds, 0.5);
  assert.deepEqual(move({ x: 4, z: 4.5 }, 0, -0.5), { x: 4, z: 4 });
  assert.ok(Math.abs(move({ x: 0, z: 5.6 }, 0, -0.5).z - 5.5) < 1e-9);
  const p = move({ x: 0, z: 5.5 }, 0.3, -0.3);
  assert.ok(p.x > 0 && p.z < 5.5);
  assert.ok(Math.abs(Math.hypot(p.x, p.z) - 5.5) < 1e-9);
});

test('camera lifts over a roof behind the player and respects the chosen angle in clear views', () => {
  const roof = new THREE.Box3(new THREE.Vector3(-3, 0, 3), new THREE.Vector3(3, 6, 8));
  const view = (yaw, radius, pitch) => clearPolarAngle(new THREE.Vector3(), yaw, radius, [roof], pitch);
  const lifted = view(0, 10, 1.1);
  assert.ok(3 / Math.tan(lifted) > roof.max.y);
  assert.equal(view(Math.PI, 10, 1.1), 1.1);
  assert.equal(view(Math.PI / 2, 10, 1.1), 1.1);
  assert.equal(view(0, 2, 1.1), 1.1);
  assert.equal(view(0, 10, 0.2), 0.2);
});

test('the park has a round edge and its square corners remain walkable', () => {
  const island = [{ x: 0, z: 0, radius: 6 }];
  const move = pos => step(pos, { x: -.5, z: 0 }, island, bounds, .4);
  assert.deepEqual(move({ x: 6.5, z: 0 }), { x: 6.4, z: 0 });
  assert.deepEqual(move({ x: 5.5, z: 5 }), { x: 5, z: 5 });
});
