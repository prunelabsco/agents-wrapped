export default [
  {
    ignores: [
      'dist/**',
      'out/**',
      'playwright-report/**',
      'test-results/**',
      'web/public/**',
    ],
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    rules: {
      'no-constant-condition': 'error',
      'no-duplicate-imports': 'error',
      'no-unreachable': 'error',
      'no-unused-vars': 'error',
    },
  },
];
