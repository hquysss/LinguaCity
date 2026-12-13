import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { makeFigure } from './figures.js';

test('boots stay above ground with one planted throughout each stride', () => {
  const { root, pose } = makeFigure({ player: true });
  const boots = root.getObjectsByProperty('name', 'boot');
  assert.equal(boots.length, 2);
  const bounds = new THREE.Box3();
  for (const amount of [0, 0.25, 1]) {
    const lift = [0, 0];
    for (let frame = 0; frame < 80; frame++) {
      pose(frame * Math.PI / 40, amount);
      root.updateMatrixWorld(true);
      const heights = boots.map(boot => bounds.setFromObject(boot, true).min.y);
      assert.ok(Math.abs(Math.min(...heights)) < 1e-6);
      heights.forEach((y, i) => { lift[i] = Math.max(lift[i], y); });
    }
    if (amount === 1) assert.ok(lift.every(y => y > 0.025));
  }
});
