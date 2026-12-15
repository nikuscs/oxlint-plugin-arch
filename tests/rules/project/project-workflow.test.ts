import { describe, it } from 'vitest'
import { projectWorkflow } from '../../../src/rules/project/project-workflow.ts'
import { testerRun } from '../../utils/tester.utils.ts'

const options = {
  root: '<root>',
  file: '.github/workflows/ci.yml',
  uses: 'acme/kit/.github/workflows/app-ci.yml',
  permissions: { contents: 'read', statuses: 'read' },
}

const workflow = (permissions: string, top = '') => [
  'name: CI # the app CI',
  'on:',
  '  push:',
  '    branches: [main]',
  top,
  'jobs:',
  '  lint:',
  '    runs-on: ubuntu-latest',
  '    steps:',
  '      - uses: actions/checkout@v4',
  '      - run: |',
  '          echo "contents: write"',
  '          permissions: none',
  '  ci:',
  "    uses: 'acme/kit/.github/workflows/app-ci.yml@v1' # pinned",
  permissions,
].join('\n')

describe('arch/project-workflow', () => {
  it.each([
    {
      name: 'the calling job grants each scope',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.github/workflows/ci.yml': workflow('    permissions:\n      contents: read # needed\n      "statuses": read') },
      options,
    },
    {
      name: 'a flow mapping grants each scope',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.github/workflows/ci.yml': workflow('    permissions: { contents: read, statuses: "read" }') },
      options,
    },
    {
      name: 'the top-level permissions count when the job has none',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.github/workflows/ci.yml': workflow('', 'permissions:\n  contents: read\n  statuses: read') },
      options,
    },
    {
      name: 'read-all grants read to every scope',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.github/workflows/ci.yml': workflow('    permissions: read-all') },
      options,
    },
    { name: 'an absent file reports nothing', filename: 'oxlint.config.ts', code: 'export default {}', files: {}, options },
    {
      name: 'no job calls the workflow',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.github/workflows/ci.yml': workflow('').replace('acme/kit', 'acme/other') },
      options,
      errors: ['.github/workflows/ci.yml:6 no job calls acme/kit/.github/workflows/app-ci.yml; add a job with "uses: acme/kit/.github/workflows/app-ci.yml@<ref>".'],
    },
    {
      name: 'a scope with another value',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.github/workflows/ci.yml': workflow('    permissions:\n      contents: write\n      statuses: read') },
      options,
      errors: ['.github/workflows/ci.yml:16 the job "ci" calling acme/kit/.github/workflows/app-ci.yml does not grant "contents: read"; add it to its permissions.'],
    },
    {
      name: 'the job permissions replace the top-level ones',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.github/workflows/ci.yml': workflow('    permissions: { contents: read }', 'permissions:\n  statuses: read') },
      options,
      errors: ['permission'],
    },
    {
      name: 'a job without permissions and no top-level ones',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.github/workflows/ci.yml': workflow('') },
      options,
      errors: ['.github/workflows/ci.yml:14 the job "ci" calling acme/kit/.github/workflows/app-ci.yml does not grant "contents: read"; add it to its permissions.', 'permission'],
    },
    {
      name: 'a block scalar permission line is not read',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { '.github/workflows/ci.yml': workflow('    with:\n      run: |\n        permissions: read-all') },
      options,
      errors: ['permission', 'permission'],
    },
  ])('$name', (row) => testerRun(projectWorkflow, row))
})
