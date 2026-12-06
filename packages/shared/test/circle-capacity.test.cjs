const assert = require('node:assert/strict');
const { test } = require('node:test');
const {
  CIRCLE_MIN_MEMBERS,
  CIRCLE_MAX_MEMBERS,
  getEffectiveCircleCapacity,
} = require('../dist/utils/circle-capacity.js');

test('defaults null or undefined circle capacity to 50', () => {
  assert.equal(CIRCLE_MIN_MEMBERS, 2);
  assert.equal(CIRCLE_MAX_MEMBERS, 50);
  assert.equal(getEffectiveCircleCapacity(null), 50);
  assert.equal(getEffectiveCircleCapacity(undefined), 50);
});

test('clamps circle capacity within [2, 50]', () => {
  assert.equal(getEffectiveCircleCapacity(1), 2);
  assert.equal(getEffectiveCircleCapacity(2), 2);
  assert.equal(getEffectiveCircleCapacity(25), 25);
  assert.equal(getEffectiveCircleCapacity(50), 50);
  assert.equal(getEffectiveCircleCapacity(100), 50);
});
