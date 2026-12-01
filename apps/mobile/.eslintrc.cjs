module.exports = {
  root: true,
  extends: ['expo'],
  rules: {
    // The app does not enable React Compiler; keep core Hooks checks without compiler-only diagnostics.
    'react-hooks/immutability': 'off',
    'react-hooks/preserve-manual-memoization': 'off',
    'react-hooks/purity': 'off',
    'react-hooks/refs': 'off',
    'react-hooks/set-state-in-effect': 'off',
    'react-hooks/use-memo': 'off',
  },
};
