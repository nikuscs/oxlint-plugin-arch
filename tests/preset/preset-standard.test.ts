import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { preset } from '../../src/preset/preset.ts'
import { allowed, calls, files, forbidden, imports, json, keys, listed, optional, required, rule, syntax } from '../../src/standard/standard.ts'
import { testerPreset } from '../utils/tester.utils.ts'
import type { StandardRules } from '../../src/types/standard.types.ts'
import type { TesterPresetRow } from '../types/tester.types.ts'

describe('preset standard', () => {
  it.each<TesterPresetRow>([
    {
      name: 'a rule sentence turns the rule on in its place',
      tree: ['src/'],
      folders: {},
      rules: [required(rule('arch/tests-titles', { deny: ['^should'] })).in('src')],
      file: 'src/a.test.ts',
      rule: 'arch/tests-titles',
      expected: ['error', { deny: ['^should'] }],
    },
    {
      name: 'a rule lift turns it off below',
      tree: ['src/legacy/'],
      folders: {},
      rules: [required(rule('arch/code-switch')).in('src'), allowed(rule('arch/code-switch')).in('src/legacy').because('Ported as is.')],
      file: 'src/legacy/a.ts',
      rule: 'arch/code-switch',
      expected: 'off',
    },
    {
      name: 'a rule lift with options replaces them',
      tree: ['src/'],
      folders: { src: { rules: { 'arch/copy-dashes': 'error' } } },
      rules: { app: [allowed(rule('arch/copy-dashes', { deny: ['–'] })).in('src').because('En dashes only.')] },
      file: 'src/a.ts',
      rule: 'arch/copy-dashes',
      expected: ['error', { deny: ['–'] }],
    },
    {
      name: 'a rule sentence for a missing file is dropped',
      tree: ['src/'],
      folders: {},
      rules: [required(rule('arch/code-switch')).in('src/absent.ts')],
      file: 'src/absent.ts',
      rule: 'arch/code-switch',
      expected: undefined,
    },
    {
      name: 'a file check sentence runs on the config file with its root and file',
      tree: ['src/'],
      folders: {},
      rules: [required(rule('arch/project-env', { first: '# App' })).in('.env.example')],
      file: 'oxlint.config.ts',
      rule: 'arch/project-env',
      expected: ['error', { file: '.env.example', first: '# App' }],
    },
    {
      name: 'two file check sentences of one rule run as two option objects',
      tree: ['src/'],
      folders: {},
      rules: [
        required(rule('arch/project-template', { template: 'a.md' })).in('AGENTS.md'),
        required(rule('arch/project-template', { template: 'b.md' })).in('docs/b.md'),
      ],
      file: 'oxlint.config.ts',
      rule: 'arch/project-template',
      expected: ['error', { file: 'AGENTS.md', template: 'a.md' }, { file: 'docs/b.md', template: 'b.md' }],
    },
    {
      name: 'a file check lift drops its file',
      tree: ['src/'],
      folders: {},
      rules: [
        required(rule('arch/project-template', { template: 'a.md' })).in('AGENTS.md'),
        required(rule('arch/project-template', { template: 'b.md' })).in('docs/b.md'),
        allowed(rule('arch/project-template')).in('docs').because('The docs keep their own layout.'),
      ],
      file: 'oxlint.config.ts',
      rule: 'arch/project-template',
      expected: ['error', { file: 'AGENTS.md', template: 'a.md' }],
    },
    {
      name: 'a project rule in a folder gets the root',
      tree: ['src/'],
      folders: {},
      rules: [required(rule('arch/project-consumers', { scan: ['src/**'], components: ['src/components/**'] })).in('src')],
      file: 'src/a.ts',
      rule: 'arch/project-consumers',
      expected: ['error', { root: expect.any(String), scan: ['src/**'] }],
    },
    {
      name: 'code sentences run in arch/standard on every source file',
      tree: ['src/'],
      folders: {},
      rules: [forbidden(imports('x')).in('src')],
      file: 'src/a.ts',
      rule: 'arch/standard',
      expected: ['error', { sentences: [{ verb: 'forbidden', places: [{ file: 'src' }] }] }],
    },
    {
      name: 'project sentences run in arch/project on the config file',
      tree: ['src/'],
      folders: {},
      rules: [required(json('name')).in('package.json')],
      file: 'oxlint.config.ts',
      rule: 'arch/project',
      expected: ['error', { sentences: [{ verb: 'required', things: [{ kind: 'json', names: ['name'] }] }] }],
    },
    {
      name: 'a sentence for a word the stack lacks is dropped',
      tree: ['src/'],
      folders: {},
      rules: [forbidden(imports('@kit/database/d1')).outside('src/worker.ts').when('d1')],
      stack: ['hyperdrive'],
      file: 'src/a.ts',
      rule: 'arch/standard',
      expected: undefined,
    },
  ])('$name', (row) => {
    expect({ value: testerPreset(row) }).toMatchObject({ value: row.expected })
  })

  it.each<{ name: string, rules: () => StandardRules, message: string }>([
    {
      name: 'a lift that matches no sentence',
      rules: () => [forbidden(imports('a')).in('src'), allowed(imports('b')).in('src').because('Why.')],
      message: "allowed(imports(b)).in(src).because('Why.') lifts nothing.",
    },
    {
      name: 'a lift outside the sentence place',
      rules: () => [forbidden(imports('a')).in('src'), allowed(imports('a')).in('lib').because('Why.')],
      message: "allowed(imports(a)).in(lib).because('Why.') lifts nothing.",
    },
    {
      name: 'an optional lift of a forbidden sentence',
      rules: () => [forbidden(calls('a')).in('src'), optional(calls('a')).in('src').because('Why.')],
      message: "optional(calls(a)).in(src).because('Why.') lifts nothing.",
    },
    {
      name: 'a rule lift with no rule on',
      rules: () => [allowed(rule('arch/code-switch')).in('src').because('Why.')],
      message: "allowed(rule('arch/code-switch')).in('src') lifts nothing: no folder turns arch/code-switch on.",
    },
    {
      name: 'a file check lift with no sentence there',
      rules: () => [required(rule('arch/project-env')).in('.env.example'), allowed(rule('arch/project-env')).in('docs').because('Why.')],
      message: "allowed(rule('arch/project-env')).in('docs') lifts nothing: no sentence turns arch/project-env on there.",
    },
    {
      name: 'one entry with two homes',
      rules: () => [forbidden(imports('@kit/a')).outside('src/a.ts'), forbidden(imports('@kit/a')).outside('src/b.ts')],
      message: "imports('@kit/a') has two homes: src/a.ts and src/b.ts.",
    },
    {
      name: 'a verb with a noun it has no meaning for',
      // SAFETY: the row passes a noun the verb rejects on purpose; the compiler must throw at run time.
      rules: () => [listed(syntax('Literal') as never).in('src')],
      message: 'listed(syntax(Literal)).in(src): listed takes no syntax().',
    },
    {
      name: 'keys in a file place',
      rules: () => [required(keys('a')).in('src/a.ts')],
      message: 'required(keys(a)).in(src/a.ts): keys() takes calls(…).in(file) as its place.',
    },
    {
      name: '.outside() after a noun without homes',
      rules: () => [forbidden(json('a')).outside('src')],
      message: 'forbidden(json(a)).in(.): .outside() takes no json().',
    },
    {
      name: 'two .when() on one sentence',
      rules: () => [forbidden(imports('a')).in('src').when('d1').when('vinext')],
      message: "A sentence takes one .when(); it already has .when('d1').",
    },
    {
      name: 'a lift without a reason',
      rules: () => [allowed(files('a.ts')).in('src').because(' ')],
      message: 'allowed(…).in(…).because() needs a reason.',
    },
  ])('throws on $name', ({ rules, message }) => {
    const root = mkdtempSync(join(tmpdir(), 'arch-standard-'))

    mkdirSync(join(root, 'src'))

    try {
      expect(() =>
        preset({
          root,
          folders: {},
          rules: rules(),
        }),
      ).toThrow(message)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})
