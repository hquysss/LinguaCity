import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { MAP } from './places.js';
import { addSky } from './sky.js';

test('sky animation reuses meshes, keeps finite transforms and returns to its initial pose', () => {
  const scene = new THREE.Scene();
  const tick = addSky(scene, MAP.depth);
  const initial = new Map();
  scene.traverse(o => {
    if (o.isMesh) {
      initial.set(o, o.position.clone());
      for (const attribute of Object.values(o.geometry.attributes)) {
        assert.ok(attribute.array.every(Number.isFinite));
      }
    }
  });
  assert.ok(initial.size > 0);
  for (const t of [1, 12, 28, 120]) {
    tick(t);
    scene.updateMatrixWorld();
    scene.traverse(o => {
      if (o.isMesh) assert.ok(initial.has(o));
      assert.ok(o.matrixWorld.elements.every(Number.isFinite));
    });
  }
  assert.ok([...initial].some(([mesh, start]) => mesh.position.distanceTo(start) > 1));
  tick(0);
  for (const [mesh, start] of initial) assert.deepEqual(mesh.position, start);
});
