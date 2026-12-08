const assert = require('node:assert/strict');
const { test } = require('node:test');
const { CircleColors } = require('../dist/theme/colors.js');

// WCAG contrast gate for the shared design tokens (issue #248, PR #257
// review evidence). The pairs below are the design system's TEXT
// contract: every foreground/background pairing the components use for
// readable text must stay at AA (>= 4.5) in both modes. Documented
// exceptions, intentionally NOT asserted here:
// - Brand primary as text on canvas (2.54 light / 10.18 dark): the brand
//   colour itself; interactive labels using it are bold/large in
//   practice. Changing the brand colour is a product decision.
// - Peach: decorative accent (avatars, highlights), never body text.
// - Disabled states: exempt from WCAG contrast requirements; measured
//   at 3.34 light / 5.08 dark for the record.

function luminance(hex) {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const f = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrast(fg, bg) {
  const l1 = luminance(fg);
  const l2 = luminance(bg);
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

function blend(fg, alpha, bg) {
  const p = (hex) => [0, 2, 4].map((i) => parseInt(hex.replace('#', '').slice(i, i + 2), 16));
  const a = p(fg);
  const b = p(bg);
  return (
    '#' +
    a.map((v, i) => Math.round(v * alpha + b[i] * (1 - alpha)).toString(16).padStart(2, '0')).join('')
  );
}

const AA = 4.5;

for (const mode of ['light', 'dark']) {
  const T = CircleColors[mode];
  test(`${mode}: core text pairings meet WCAG AA`, () => {
    const pairs = [
      ['text on canvas', T.text, T.canvas],
      ['text on surface', T.text, T.surface],
      ['text on elevated', T.text, T.elevated],
      ['subtle on canvas', T.subtle, T.canvas],
      ['subtle on surface', T.subtle, T.surface],
      ['onPrimary on primary', T.onPrimary, T.primary],
      ['onPrimary on primaryDark (hover)', T.onPrimary, T.primaryDark],
      ['danger text on canvas', T.danger, T.canvas],
      ['warning text on canvas', T.warning, T.canvas],
      ['success text on canvas', T.success, T.canvas],
      ['info text on canvas', T.info, T.canvas],
    ];
    for (const [name, fg, bg] of pairs) {
      assert.ok(contrast(fg, bg) >= AA, `${name}: ${contrast(fg, bg).toFixed(2)} < ${AA}`);
    }
  });

  test(`${mode}: semantic text on its own 10% tint meets WCAG AA`, () => {
    for (const key of ['danger', 'warning', 'success', 'info']) {
      const tinted = blend(T[key], 0.1, T.canvas);
      assert.ok(
        contrast(T[key], tinted) >= AA,
        `${key} on tint: ${contrast(T[key], tinted).toFixed(2)} < ${AA}`,
      );
    }
  });
}

test('light: white text on solid danger meets WCAG AA (destructive buttons)', () => {
  assert.ok(contrast('#FFFFFF', CircleColors.light.danger) >= AA);
});

test('dark: dark text on solid danger meets WCAG AA (onPrimary pattern)', () => {
  assert.ok(contrast(CircleColors.dark.onPrimary, CircleColors.dark.danger) >= AA);
});
