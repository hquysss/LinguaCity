import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isClick, flyPose } from './interaction.js';

test('a press that barely moves is a click, a drag to rotate is not', () => {
  assert.equal(isClick({ x: 100, y: 100 }, { x: 103, y: 102 }), true);
  assert.equal(isClick({ x: 100, y: 100 }, { x: 130, y: 100 }), false);
});

test('camera flies in front of and above the building, looking at its middle', () => {
  const { pos, target } = flyPose({ x: 10, z: -5 }, { w: 6, h: 4, d: 4 }, false);
  assert.deepEqual(target, [10, 2, -5]);
  assert.equal(pos[0], 10);
  assert.ok(pos[1] > target[1], 'camera above');
  assert.ok(pos[2] > target[2], 'camera on the front (+z) side');
  const dist = Math.hypot(pos[0] - target[0], pos[1] - target[1], pos[2] - target[2]);
  assert.ok(dist >= 14, 'never closer than OrbitControls minDistance');
});

test('on a phone the building sits above the bottom sheet (aim point lower)', () => {
  const wide = flyPose({ x: 0, z: 0 }, { w: 6, h: 4, d: 4 }, false);
  const narrow = flyPose({ x: 0, z: 0 }, { w: 6, h: 4, d: 4 }, true);
  assert.ok(narrow.target[1] < wide.target[1]);
});
