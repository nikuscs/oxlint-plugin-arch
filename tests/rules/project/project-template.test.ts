import { describe, it } from 'vitest'
import { projectTemplate } from '../../../src/rules/project/project-template.ts'
import { testerRun } from '../../utils/tester.utils.ts'

const block = '<!-- kit:agents begin -->\n## Kit\n\nRead the kit.\n<!-- kit:agents end -->'
const model = `# Agents\n\n## Read first\n\n${block}\n\n## Rules\n\n## Done\n`
const options = { root: '<root>', file: 'AGENTS.md', template: 'templates/AGENTS.md' }

describe('arch/project-template', () => {
  it.each([
    {
      name: 'the headings and the block match the template',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { 'templates/AGENTS.md': model, 'AGENTS.md': `# App\n\n## Read first\n\nOwn text.\n\n${block}\n\n## Rules\n\n- one\n\n## Done\n\n## Rules\n` },
      options,
    },
    {
      name: 'a template from an installed module',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: {
        'node_modules/@acme/kit/package.json': '{ "name": "@acme/kit" }',
        'node_modules/@acme/kit/templates/AGENTS.md': '## Rules\n',
        'AGENTS.md': '## Rules\n',
      },
      options: { ...options, template: '@acme/kit/templates/AGENTS.md' },
    },
    {
      name: 'a file that strays from a module template names the module',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: {
        'node_modules/@acme/kit/package.json': '{ "name": "@acme/kit" }',
        'node_modules/@acme/kit/templates/AGENTS.md': '## Rules\n',
        'AGENTS.md': '## Notes\n',
      },
      options: { ...options, template: '@acme/kit/templates/AGENTS.md' },
      errors: [
        'AGENTS.md:1 lacks the heading "## Rules"; add it where @acme/kit/templates/AGENTS.md has it.',
        'AGENTS.md:1 the heading "## Notes" is not in @acme/kit/templates/AGENTS.md; delete it or rename it to one of the template\'s headings.',
      ],
    },
    { name: 'an absent file reports nothing', filename: 'oxlint.config.ts', code: 'export default {}', files: { 'templates/AGENTS.md': model }, options },
    {
      name: 'a template that cannot be found',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { 'AGENTS.md': '## Rules\n' },
      options: { ...options, template: '@acme/missing/AGENTS.md' },
      errors: ['AGENTS.md:1 the template "@acme/missing/AGENTS.md" is not a file under the root or an installed module; fix the template option or install it.'],
    },
    {
      name: 'a missing, a misordered and an extra heading',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { 'templates/AGENTS.md': model, 'AGENTS.md': `## Done\n\n${block}\n\n## Rules\n\n## Notes\n` },
      options,
      errors: [
        'AGENTS.md:9 lacks the heading "## Read first"; add it where templates/AGENTS.md has it.',
        'AGENTS.md:1 the heading "## Done" is out of order; order the headings as templates/AGENTS.md does.',
        'order',
        'AGENTS.md:11 the heading "## Notes" is not in templates/AGENTS.md; delete it or rename it to one of the template\'s headings.',
      ],
    },
    {
      name: 'a missing block',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { 'templates/AGENTS.md': model, 'AGENTS.md': '## Read first\n\n## Rules\n\n## Done\n' },
      options,
      errors: ['AGENTS.md:1 lacks the kit:agents block; copy it from templates/AGENTS.md.'],
    },
    {
      name: 'a changed block line',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { 'templates/AGENTS.md': model, 'AGENTS.md': `## Read first\n\n${block.replace('Read the kit.', 'Skip the kit.')}\n\n## Rules\n\n## Done\n` },
      options,
      errors: ['AGENTS.md:6 the kit:agents block differs from the one in templates/AGENTS.md; copy it from there.'],
    },
    {
      name: 'a custom block name',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { 'templates/AGENTS.md': '<!-- shared begin -->\nA\n<!-- shared end -->\n', 'AGENTS.md': '# App\n' },
      options: { ...options, block: 'shared' },
      errors: ['blockMissing'],
    },
  ])('$name', (row) => testerRun(projectTemplate, row))
})
