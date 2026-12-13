import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { groundHeight, ROAD, PAVEMENT } from './streets.js';
import { RING } from './places.js';
import { addTraffic, makeLoop, pointAt } from './traffic.js';

const square = makeLoop([[0, 0], [10, 0], [10, 10], [0, 10]]);
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);

test('a closed loop is as long as its perimeter', () => {
  near(square.length, 40);
});

test('pointAt walks the loop and faces the way it moves (rotation.y for a model facing +z)', () => {
  let p = pointAt(square, 5);
  near(p.x, 5); near(p.z, 0); near(p.heading, Math.PI / 2);
  p = pointAt(square, 15);
  near(p.x, 10); near(p.z, 5); near(p.heading, 0);
  p = pointAt(square, 35); // closing leg back to the start
  near(p.x, 0); near(p.z, 5); near(p.heading, Math.PI);
});

test('pointAt wraps around for distances past one lap or below zero', () => {
  near(pointAt(square, 45).x, 5);
  near(pointAt(square, -5).z, 5);
  near(pointAt(square, -5).x, 0);
});

test('vehicle bodies stay inside their lane and face its tangent through a full lap', () => {
  const scene = new THREE.Scene();
  let tick;
  const { vehicles } = addTraffic({ scene, renderer: { shadowMap: { enabled: false } }, onFrame(fn) { tick = fn; } });
  const divider = (RING.r0 + RING.r1) / 2;
  const point = new THREE.Vector3();
  const lanes = vehicles.map(vehicle => Math.hypot(vehicle.position.x, vehicle.position.z) > divider
    ? [divider, RING.r1] : [RING.r0, divider]);

  for (let frame = 0; frame <= 200; frame++) {
    vehicles.forEach((vehicle, i) => {
      const { x, z } = vehicle.position;
      const r = Math.hypot(x, z);
      near(Math.sin(vehicle.rotation.y), z / r);
      near(Math.cos(vehicle.rotation.y), -x / r);
      const mesh = vehicle.children[0];
      mesh.updateWorldMatrix(true, false);
      mesh.geometry.computeBoundingBox();
      const { min, max } = mesh.geometry.boundingBox;
      for (const side of [min.x, max.x]) for (const end of [min.z, 0, max.z]) {
        point.set(side, 0, end).applyMatrix4(mesh.matrixWorld);
        const radius = Math.hypot(point.x, point.z);
        assert.equal(groundHeight(point.x, point.z), ROAD);
        assert.ok(radius > lanes[i][0] + 0.06 && radius < lanes[i][1] - 0.06, vehicle.name);
      }
    });
    tick(0.1);
  }
});

test('pedestrians stay on raised pavement through the turns at both ends of a block', () => {
  let tick;
  const { people } = addTraffic({ scene: new THREE.Scene(), onFrame(fn) { tick = fn; } });
  assert.ok(people.length >= 5);
  for (let frame = 0; frame < 220; frame++) {
    for (const person of people) {
      const { x, y, z } = person.position;
      assert.equal(groundHeight(x, z), PAVEMENT);
      assert.equal(y, PAVEMENT);
    }
    tick(.1);
  }
});

test('side streets, front boulevard and both approaches connect without crossing a curb', () => {
  for (const side of [-1, 1]) {
    for (let x = 6; x < 20; x += .1) assert.equal(groundHeight(side * x, -4.9), ROAD);
    for (let z = 6; z < 14.6; z += .1) assert.equal(groundHeight(side * 4.5, z), ROAD);
    for (let x = 0; x < 20; x += .1) assert.equal(groundHeight(side * x, 14.55), ROAD);
  }
});

test('a vehicle between the camera and player fades independently and returns to solid', () => {
  const scene = new THREE.Scene();
  const player = new THREE.Group();
  player.name = 'player';
  scene.add(player);
  const camera = new THREE.PerspectiveCamera();
  let tick;
  const { vehicles } = addTraffic({ scene, camera, controls: { enabled: true }, onFrame(fn) { tick = fn; } });
  const bus = vehicles[0].children[0], other = vehicles[2].children[0];
  player.position.copy(vehicles[0].position);
  camera.position.copy(player.position).setY(5).z += 8;
  const original = bus.material;
  tick(0.1);
  assert.ok(bus.material.transparent && bus.material.opacity < 1);
  assert.ok(!other.material.transparent && other.material.opacity === 1);
  player.visible = false;
  tick(0.1);
  tick(0.1);
  assert.equal(bus.material, original);
});
