import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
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

  for (let frame = 0; frame <= 160; frame++) {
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
        assert.ok(radius > lanes[i][0] + 0.06 && radius < lanes[i][1] - 0.06, vehicle.name);
      }
    });
    tick(0.1);
  }
});
