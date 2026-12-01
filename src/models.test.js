import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitTransform, modelNames } from './models.js';

test('fitTransform scales a model uniformly to fit inside the target, centred, base on the ground', () => {
  // A 2 x 4 x 4 model (w x h x d) centred at x=0, z=1, floating with its base at y=1.
  const box = { min: { x: -1, y: 1, z: -1 }, max: { x: 1, y: 5, z: 3 } };
  const fit = fitTransform(box, { w: 6, h: 6, d: 6 });
  assert.equal(fit.scale, 1.5); // height and depth limit it: 6/4
  assert.deepEqual(fit.offset, { x: -0, y: -1.5, z: -1.5 });
});

test('fitTransform rejects an empty or flat model (broken file keeps the code block)', () => {
  assert.equal(fitTransform({ min: { x: 0, y: 0, z: 0 }, max: { x: 0, y: 0, z: 0 } }, { w: 1, h: 1, d: 1 }), null);
  assert.equal(fitTransform({ min: { x: Infinity, y: Infinity, z: Infinity }, max: { x: -Infinity, y: -Infinity, z: -Infinity } }, { w: 1, h: 1, d: 1 }), null);
});

test('modelNames lists one file per Place plus the shared props; player only when it exists', () => {
  const props = ['bus-school', 'bus-city', 'car', 'car-2', 'car-3', 'car-4', 'car-5', 'person', 'tree', 'fountain'];
  assert.deepEqual(modelNames(['school', 'park'], false), ['school', 'park', ...props]);
  assert.deepEqual(modelNames(['school'], true), ['school', ...props, 'player']);
});
