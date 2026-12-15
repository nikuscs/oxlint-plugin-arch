import { describe, it } from 'vitest'
import { projectCatalog } from '../../../src/rules/project/project-catalog.ts'
import { testerRun } from '../../utils/tester.utils.ts'

const root = JSON.stringify({
  workspaces: ['apps/*', 'packages/*'],
  catalog: { effect: '4.0.0', kysely: '0.28.0' },
  devDependencies: { kysely: 'catalog:' },
}, null, 2)

const web = JSON.stringify({ name: '@app/web', dependencies: { effect: 'catalog:', '@app/ui': 'workspace:*' } }, null, 2)
const ui = JSON.stringify({ name: '@app/ui' })
const options = { root: '<root>', file: 'package.json' }

describe('arch/project-catalog', () => {
  it.each([
    {
      name: 'every reference has an entry and every entry is used',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { 'package.json': root, 'apps/web/package.json': web, 'packages/ui/package.json': ui },
      options,
    },
    { name: 'an absent file reports nothing', filename: 'oxlint.config.ts', code: 'export default {}', files: {}, options },
    {
      name: 'the workspaces.catalog of an object workspaces field counts',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { 'package.json': JSON.stringify({ workspaces: { packages: ['apps/*'], catalog: { effect: '4.0.0' } } }), 'apps/web/package.json': JSON.stringify({ dependencies: { effect: 'catalog:' } }) },
      options,
    },
    {
      name: 'a named catalog is read by catalog:<name>',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { 'package.json': JSON.stringify({ catalogs: { react: { react: '19.0.0' } }, dependencies: { react: 'catalog:react' } }) },
      options,
    },
    {
      name: 'a negated workspace glob is skipped',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { 'package.json': JSON.stringify({ workspaces: ['apps/*', '!apps/old'] }), 'apps/old/package.json': JSON.stringify({ dependencies: { gone: 'catalog:' } }) },
      options,
    },
    {
      name: 'a catalog: reference without an entry',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { 'package.json': root, 'apps/web/package.json': web.replace('"effect"', '"zod"'), 'packages/ui/package.json': ui },
      options,
      errors: [
        'apps/web/package.json:4 "zod" uses catalog: but the catalog in package.json has no "zod" entry; add "zod": "<version>" to it.',
        'package.json:7 the catalog entry "effect" is used by no manifest; delete it or write "effect": "catalog:" where it is needed.',
      ],
    },
    {
      name: 'a package in two sections of one manifest',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: {
        'package.json': JSON.stringify({
          catalog: { a: '1.0.0' },
          dependencies: { a: 'catalog:' },
          devDependencies: { a: 'catalog:' },
        }, null, 2),
      },
      options,
      errors: ['package.json:9 "a" sits in both dependencies and devDependencies; keep it in one of them.'],
    },
    {
      name: 'workspace:* naming no workspace package',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { 'package.json': root, 'apps/web/package.json': web.replace('@app/ui', '@app/kit'), 'packages/ui/package.json': ui },
      options,
      errors: ['apps/web/package.json:5 "@app/kit": "workspace:*" names no workspace package; fix the name or use a catalog: or pinned version.'],
    },
    {
      name: 'a missing named catalog entry',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { 'package.json': JSON.stringify({ catalogs: { react: {} }, dependencies: { react: 'catalog:react' } }) },
      options,
      errors: ['missing'],
    },
    {
      name: 'custom sections ignore the others',
      filename: 'oxlint.config.ts',
      code: 'export default {}',
      files: { 'package.json': JSON.stringify({ catalog: { a: '1.0.0' }, devDependencies: { a: 'catalog:' } }) },
      options: { ...options, sections: ['dependencies'] },
      errors: ['unused'],
    },
  ])('$name', (row) => testerRun(projectCatalog, row))
})
