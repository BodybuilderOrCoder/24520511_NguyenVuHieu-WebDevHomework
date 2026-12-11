// ESLint 9 flat config — CI gate 2 (Ex 3.1). Encodes the Lab 6 deprecation audit (Slide 4) and the
// top-5 hallucination list (Slide 29) as hard lint errors so an AI draft cannot reintroduce them.
import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const bannedImports = {
  paths: [
    { name: 'gridfs-stream', message: 'GridFS is sunset (Slide 10). Use presigned R2/S3 uploads.' },
    { name: 'multer-gridfs-storage', message: 'GridFS is sunset (Slide 10). Use presigned R2/S3 uploads.' },
    { name: 'form-data', message: 'Node-only package. Use the browser-native FormData (Ex 0.2).' },
    { name: 'firebase', message: 'Firebase v8 namespace. Import from firebase/app, firebase/auth (v10+ modular).' },
    { name: '@modelcontextprotocol/sdk', message: 'MCP v1 SDK. Use @modelcontextprotocol/server / client v2.' },
  ],
  patterns: [
    { group: ['firebase/compat', 'firebase/compat/*'], message: 'Firebase v8 compat layer is banned (Ex 0.1).' },
    { group: ['@modelcontextprotocol/sdk/*'], message: 'MCP v1 SDK. Use @modelcontextprotocol/server / client v2.' },
  ],
};

const bannedSyntax = [
  {
    selector: "CallExpression[callee.object.name='ReactDOM'][callee.property.name='render']",
    message: 'ReactDOM.render was removed in React 19. Use createRoot(container).render().',
  },
  {
    selector: "Property[key.name='maxSteps']",
    message: 'maxSteps is the legacy agent bound. Use stopWhen: isStepCount(15).',
  },
  {
    selector: "Literal[value=/herokuapp\\.com/]",
    message: 'Dead Heroku free-dyno endpoint (−20 pts). Use env-configured URLs.',
  },
  {
    selector: "Property[key.name=/^(useNewUrlParser|useUnifiedTopology)$/]",
    message: 'Removed Mongoose connection flag.',
  },
];

export default tseslint.config(
  {
    ignores: ['**/node_modules/**', '**/dist/**', 'test-results/**', 'playwright-report/**', 'docs/**', '.tmp/**'],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ['**/*.{ts,tsx,js,mjs}'],
    languageOptions: { globals: { ...globals.node } },
    rules: {
      'no-restricted-imports': ['error', bannedImports],
      'no-restricted-syntax': ['error', ...bannedSyntax],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      'no-console': ['error', { allow: ['error', 'warn', 'info'] }],
    },
  },
  {
    files: ['apps/web/src/**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser } },
    plugins: { 'jsx-a11y': jsxA11y, 'react-hooks': reactHooks },
    rules: {
      ...jsxA11y.flatConfigs.strict.rules,
      ...reactHooks.configs.recommended.rules,
      'no-console': 'error',
    },
  },
  {
    // CLI entry points print their own report to stdout on purpose (never the MCP stdio server).
    files: ['scripts/**', 'apps/*/scripts/**', 'packages/qa-agent/src/run.ts', 'packages/qa-agent/src/playwrightMcpAudit.ts'],
    rules: { 'no-console': 'off' },
  },
  {
    // Ex 2.1 stdio discipline: stdout carries JSON-RPC frames only. console.log/info write to stdout,
    // so the MCP server may only use console.error (stderr).
    files: ['packages/mcp-audit-server/src/**'],
    rules: { 'no-console': ['error', { allow: ['error'] }] },
  },
);
