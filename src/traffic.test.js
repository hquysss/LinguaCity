import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeLoop, pointAt } from './traffic.js';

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
