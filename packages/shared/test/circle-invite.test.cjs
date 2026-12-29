const test = require('node:test');
const assert = require('node:assert/strict');
const { extractInviteCode, buildCircleInviteLink } = require('../dist');

test('extractInviteCode extracts raw codes and strips invalid chars', () => {
  assert.equal(extractInviteCode('  ab12-cd34  '), 'AB12CD34');
  assert.equal(extractInviteCode(''), '');
});

test('extractInviteCode parses /join/<code> URLs and ?code=<code> URLs', () => {
  assert.equal(extractInviteCode('https://circle.app/join/abc12345'), 'ABC12345');
  assert.equal(extractInviteCode('http://localhost:3000/join/XyZ999?utm=1'), 'XYZ999');
  assert.equal(extractInviteCode('circle://join/mob777'), 'MOB777');
  assert.equal(extractInviteCode('https://circle.app/join?code=legacy88&ref=app'), 'LEGACY88');
});

test('buildCircleInviteLink produces canonical <origin>/join/<CODE> format', () => {
  assert.equal(
    buildCircleInviteLink('abc123', 'https://circle.app/'),
    'https://circle.app/join/ABC123',
  );
  assert.equal(
    buildCircleInviteLink('http://localhost:3000/join/ab99', 'http://localhost:3000'),
    'http://localhost:3000/join/AB99',
  );
  assert.equal(buildCircleInviteLink('xyz1'), 'https://joincircle.live/join/XYZ1');
});
