import { describe, it } from 'vitest'
import { projectReferences } from '../../../src/rules/project/project-references.ts'
import { testerRun } from '../../utils/tester.utils.ts'

const architecture = [
  '# Architecture',
  '',
  '## Taste',
  '',
  '### Domains',
  '',
  '```md',
  '## Fenced',
  '```',
  '',
  '## You add',
  '',
  '| Thing | Example |',
  '| --- | --- |',
  '| A service | `src/order/order.service.ts#Orders` |',
  '| A folder | `src/order` and `src/order/order.ts` |',
  '',
  '## Done',
  '',
  '| Thing | Example |',
  '| --- | --- |',
  '| Ignored | `src/ghost.ts` |',
].join('\n')

const files = {
  '.agents/references/architecture.md': architecture,
  'src/order/order.service.ts': 'export class Orders {}\n',
  'src/order/order.ts': 'export const order = 1\n',
}

const options = { root: '<root>', file: '.agents/references/architecture.md', citations: ['skills/**/*.md'] }

describe('arch/project-references', () => {
  it.each([
    {
      name: 'examples resolve and citations name headings',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { ...files, 'skills/kit/SKILL.md': 'See `architecture › Domains`, `architecture.md › Taste › Domains` and `architecture › Architecture › Taste`.\n' },
      options,
    },
    { name: 'an absent file reports nothing', filename: 'oxlint.config.ts', code: 'export default {}', files: {}, options },
    {
      name: 'a citation inside a fence is not read',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { ...files, 'skills/kit/SKILL.md': '```md\n`architecture › Nowhere`\n```\n' },
      options,
    },
    {
      name: 'an example file that does not exist',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { ...files, '.agents/references/architecture.md': architecture.replace('src/order/order.ts', 'src/order/missing.ts') },
      options,
      errors: ['.agents/references/architecture.md:16 the You add example `src/order/missing.ts` does not exist; fix the path or create the file.'],
    },
    {
      name: 'an example symbol the file does not declare',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { ...files, 'src/order/order.service.ts': 'export class OrdersLive {}\n' },
      options,
      errors: ['.agents/references/architecture.md:15 the You add example `src/order/order.service.ts#Orders` names a symbol src/order/order.service.ts does not declare; fix the name or declare it there.'],
    },
    {
      name: 'a citation of a heading the file lacks',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { ...files, 'skills/kit/SKILL.md': 'Intro\n\nSee `architecture › Done › Domains`.\n' },
      options,
      errors: ['skills/kit/SKILL.md:3 cites "architecture › Done › Domains", which is not a heading of .agents/references/architecture.md; fix the citation or add the heading.'],
    },
    {
      name: 'custom prefix, heading and column',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { 'docs/guide.md': '## Files\n\n| Kind | Path |\n| - | - |\n| a | `src/a.ts` |\n', 'notes.md': '`guide › Missing`\n' },
      options: { root: '<root>', file: 'docs/guide.md', citations: ['*.md'], prefix: 'guide', heading: 'Files', column: 'Path' },
      errors: ['path', 'citation'],
    },
  ])('$name', (row) => testerRun(projectReferences, row))
})
