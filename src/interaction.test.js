import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { SIGN } from './names.js';
import { isClick, setupInteraction } from './interaction.js';

test('a press that barely moves is a click, a drag to rotate is not', () => {
  assert.equal(isClick({ x: 100, y: 100 }, { x: 103, y: 102 }), true);
  assert.equal(isClick({ x: 100, y: 100 }, { x: 130, y: 100 }), false);
});

function flightScene(t, reducedMotion = false) {
  globalThis.matchMedia = () => ({ matches: reducedMotion });
  t.after(() => { delete globalThis.matchMedia; });
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 35, 70);
  const controls = { enabled: true, target: new THREE.Vector3(0, 3, 0) };
  const building = new THREE.Group();
  building.position.set(10, 0, -5);
  const sign = new THREE.Object3D();
  sign.name = SIGN;
  sign.position.set(0, 4, 2);
  building.add(sign);
  const ticks = [];
  const interaction = setupInteraction({
    camera, controls, buildings: new Map([['school', building]]),
    renderer: { domElement: new EventTarget() },
    onFrame: fn => ticks.push(fn),
  });
  return { camera, controls, interaction, tick: dt => ticks.forEach(fn => fn(dt)) };
}

test('flight approaches the doorway, then restores the original camera and controls', async t => {
  const { camera, controls, interaction, tick } = flightScene(t);
  const entering = interaction.flyTo('school');
  tick(0.5);
  assert.equal(controls.enabled, false);
  assert.ok(camera.position.z < 70 && camera.position.z > 3);
  tick(0.5);
  await entering;
  assert.deepEqual(controls.target.toArray(), [10, 1.5, -3]);
  assert.ok(camera.position.y > controls.target.y);
  assert.ok(camera.position.z > controls.target.z);
  assert.ok(camera.position.distanceTo(controls.target) < 14);
  const leaving = interaction.flyBack();
  tick(1);
  await leaving;
  assert.deepEqual(camera.position.toArray(), [0, 35, 70]);
  assert.deepEqual(controls.target.toArray(), [0, 3, 0]);
  assert.equal(controls.enabled, true);
});

test('changing direction mid-flight keeps the original overview', async t => {
  const { camera, interaction, tick } = flightScene(t);
  const entering = interaction.flyTo('school');
  tick(0.4);
  const cancelled = interaction.flyBack();
  tick(0.2);
  const reentering = interaction.flyTo('school');
  tick(1);
  await Promise.all([entering, cancelled, reentering]);
  const leaving = interaction.flyBack();
  tick(1);
  await leaving;
  assert.deepEqual(camera.position.toArray(), [0, 35, 70]);
});

test('reduced motion completes both flights on the first frame, even after a pause', async t => {
  const { controls, interaction, tick } = flightScene(t, true);
  const entering = interaction.flyTo('school');
  tick(0);
  await entering;
  const leaving = interaction.flyBack();
  tick(0);
  await leaving;
  assert.equal(controls.enabled, true);
});
