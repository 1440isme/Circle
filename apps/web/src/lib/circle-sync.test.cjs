const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function loadCircleSync() {
  const filePath = path.join(__dirname, 'circle-sync.ts');
  const source = fs.readFileSync(filePath, 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  });
  const mod = { exports: {} };
  const fn = new Function('exports', 'require', 'module', outputText);
  fn(mod.exports, require, mod);
  return mod.exports;
}

const { hasCircleSyncChanges, mergeActiveCircle } = loadCircleSync();

test('does not trigger sync loop when GET /circles omits maxMembers after PATCH /circles/:id themeColor update', () => {
  const activeAfterPatch = {
    id: 'circle-1',
    name: 'Weekend Crew',
    role: 'OWNER',
    avatarUrl: null,
    memberCount: 4,
    maxMembers: 50,
    isPrivate: true,
    themeColor: 'ocean',
  };
  const latestFromList = {
    id: 'circle-1',
    name: 'Weekend Crew',
    role: 'OWNER',
    avatarUrl: null,
    memberCount: 4,
    isPrivate: true,
    themeColor: 'ocean',
  };

  assert.equal(hasCircleSyncChanges(activeAfterPatch, latestFromList), false);
  assert.equal(mergeActiveCircle(activeAfterPatch, latestFromList), activeAfterPatch);
});

test('detects genuine themeColor change and merges into a new object reference', () => {
  const current = {
    id: 'circle-1',
    name: 'Weekend Crew',
    maxMembers: 50,
    themeColor: 'sage',
  };
  const incoming = {
    id: 'circle-1',
    name: 'Weekend Crew',
    themeColor: 'lavender',
  };

  assert.equal(hasCircleSyncChanges(current, incoming), true);
  const merged = mergeActiveCircle(current, incoming);
  assert.notEqual(merged, current);
  assert.equal(merged.themeColor, 'lavender');
  assert.equal(merged.maxMembers, 50);
});
