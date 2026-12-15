import { describe, it } from 'vitest'
import { projectEnv } from '../../../src/rules/project/project-env.ts'
import { testerRun } from '../../utils/tester.utils.ts'

const example = '# App\nAPP_URL=\nAPP_NAME=\n\n# Storage\nSTORAGE_BUCKET=\n'
const options = { root: '<root>', file: '.env.example', first: '# App', copies: ['.env', '.env.production'] }

describe('arch/project-env', () => {
  it.each([
    {
      name: 'a grouped example and matching copies pass',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.env.example': example, '.env': 'APP_URL=http://localhost\n# APP_NAME=\nSTORAGE_BUCKET=files\n' },
      options,
    },
    { name: 'an absent file reports nothing', filename: 'oxlint.config.ts', code: 'export default {}', files: {}, options },
    {
      name: 'any first header passes without first',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.env.example': '# Server\nPORT=\n' },
      options: { root: '<root>', file: '.env.example' },
    },
    {
      name: 'each option object checks its own file',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.env.example': example, 'web/.env.example': '# Server\nPORT=\n' },
      options: [options, { root: '<root>', file: 'web/.env.example', first: '# App' }],
      errors: ['web/.env.example:1 the first group must be "# App"; start the file with it.'],
    },
    {
      name: 'a wrong first group',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.env.example': '# Server\nPORT=\n' },
      options,
      errors: ['.env.example:1 the first group must be "# App"; start the file with it.'],
    },
    {
      name: 'a header without a blank line before it',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.env.example': '# App\nAPP_URL=\n# Storage\nSTORAGE_BUCKET=\n' },
      options,
      errors: ['.env.example:3 a group header follows one blank line; add a blank line above it.'],
    },
    {
      name: 'two blank lines and a blank line inside a group',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.env.example': '# App\nAPP_URL=\n\n\n# Storage\n\nSTORAGE_BUCKET=\n' },
      options,
      errors: ['.env.example:4 two blank lines in a row; keep one.', 'blankInside'],
    },
    {
      name: 'a blank line before the first group',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.env.example': '\n# App\nAPP_URL=\n' },
      options,
      errors: ['blankFirst'],
    },
    {
      name: 'a key listed twice and a key under no group',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.env.example': 'PORT=\n# App\nAPP_URL=\nAPP_URL=x\n' },
      options,
      errors: ['.env.example:1 PORT sits under no group header; move it under one.', 'header', '.env.example:4 APP_URL is listed twice; keep one.'],
    },
    {
      name: 'a line that is neither a header nor a key',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.env.example': '# App\napp_name=x\n# APP_URL=\n' },
      options,
      errors: ['line', '.env.example:3 this line is not a group header (# Name) or a KEY= line; rewrite it as one of them.'],
    },
    {
      name: 'a copy missing a key, with an extra and an empty one',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.env.example': example, '.env.production': 'APP_URL=\nAPP_NAME=x\nSECRET=y\n' },
      options,
      errors: [
        '.env.example:6 STORAGE_BUCKET is missing from .env.production; write it there as STORAGE_BUCKET=<value> or # STORAGE_BUCKET=.',
        '.env.production:3 SECRET is missing from .env.example; add it there or delete it here.',
        '.env.production:1 APP_URL is empty; set a value or write it as # APP_URL=.',
      ],
    },
    {
      name: 'a copy with the keys in another order',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.env.example': example, '.env': 'APP_NAME=a\nAPP_URL=b\nSTORAGE_BUCKET=c\n' },
      options,
      errors: [".env:1 the keys are out of .env.example's order; reorder them to match."],
    },
  ])('$name', (row) => testerRun(projectEnv, row))
})
