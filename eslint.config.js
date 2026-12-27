import js from '@eslint/js';
import hooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default [
  { ignores: ['**/dist/', '**/node_modules/'] },
  js.configs.recommended,
  { rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }] } },
  { files: ['server/**/*.js', '*.js', 'client/vite.config.js'], languageOptions: { globals: globals.node } },
  {
    files: ['client/src/**/*.{js,jsx}'],
    plugins: { 'react-hooks': hooks },
    languageOptions: { globals: globals.browser, parserOptions: { ecmaFeatures: { jsx: true } } },
    // Core ESLint cannot see that <Name /> uses Name, so capitalised names are left to the build.
    rules: { ...hooks.configs.recommended.rules, 'no-unused-vars': ['error', { argsIgnorePattern: '^(_|[A-Z])', varsIgnorePattern: '^(_|[A-Z])', caughtErrors: 'none' }] },
  },
];
