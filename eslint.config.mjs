import antfu from '@antfu/eslint-config'

export default antfu({
  type: 'app',
  typescript: true,
  stylistic: {
    indent: 2,
    quotes: 'single',
    semi: false,
  },
  ignores: [
    'data/',
    'lib/',
    'node_modules/',
    'llbot/',
  ],
}, {
  rules: {
    'ts/no-unused-vars': 'warn',
    'style/brace-style': ['error', 'stroustrup'],
    'node/prefer-global/process': 'off',
    'node/prefer-global/buffer': 'off',
    'style/max-statements-per-line': 'off',
  },
})
