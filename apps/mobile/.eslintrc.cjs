module.exports = {
  root: true,
  extends: ['expo'],
  // These native modules may be absent in Expo Go. Keep each synchronous load
  // behind its platform/capability check; static imports run before the guard.
  overrides: [
    {
      files: ['src/components/common/MobilePillNavigation.tsx'],
      rules: { '@typescript-eslint/no-require-imports': ['error', { allow: ['^expo-glass-effect$'] }] },
    },
    {
      files: ['src/components/moment/MomentsView.tsx'],
      rules: { '@typescript-eslint/no-require-imports': ['error', { allow: ['^expo-dual-camera$'] }] },
    },
    {
      files: ['src/hooks/use-native-circle-call.ts'],
      rules: { '@typescript-eslint/no-require-imports': ['error', { allow: ['^react-native-webrtc$'] }] },
    },
  ],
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
