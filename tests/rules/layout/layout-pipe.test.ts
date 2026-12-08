import { describe, it } from 'vitest'
import { layoutPipe } from '../../../src/rules/layout/layout-pipe.ts'
import { testerRun } from '../../utils/tester.utils.ts'

describe('arch/layout-pipe', () => {
  it.each([
    { name: 'a pipe on a one-line call passes', code: 'load(id).pipe(map(f))' },
    { name: 'a pipe on its own line passes', code: 'load({\n  id,\n})\n  .pipe(map(f))' },
    { name: 'a step hugging a callback passes', code: 'value.pipe(map((item) => {\n  go(item)\n}))' },
    { name: 'a pipe after a multi-line call fails', code: 'load({\n  id,\n}).pipe(map(f))', errors: ['after'] },
    { name: 'a step with a multi-line call fails', code: 'value.pipe(retry(schedule({\n  times,\n})))', errors: ['step'] },
    { name: 'a multi-line call piped through an allowed reference passes', code: 'load({\n  id,\n}).pipe(Kit.declared)', options: { allow: ['Kit.declared'] } },
    { name: 'a wildcard allow matches the reference', code: 'load({\n  id,\n}).pipe(Kit.declared)', options: { allow: ['*.declared'] } },
    { name: 'a plain identifier can be allowed', code: 'load({\n  id,\n}).pipe(declared)', options: { allow: ['declared'] } },
    { name: 'every step allowed passes', code: 'load({\n  id,\n}).pipe(Kit.declared, Effect.orDie)', options: { allow: ['Kit.declared', 'Effect.orDie'] } },
    { name: 'a reference that is not allowed fails', code: 'load({\n  id,\n}).pipe(Kit.other)', options: { allow: ['Kit.declared'] }, errors: ['after'] },
    { name: 'a step missing from allow fails', code: 'load({\n  id,\n}).pipe(Kit.declared, Effect.orDie)', options: { allow: ['Kit.declared'] }, errors: ['after'] },
    { name: 'an allowed name called as a step fails', code: 'load({\n  id,\n}).pipe(Kit.declared())', options: { allow: ['Kit.declared'] }, errors: ['after'] },
    { name: 'allow does not cover a multi-line call step', code: 'value.pipe(Kit.declared, retry(schedule({\n  times,\n})))', options: { allow: ['Kit.declared'] }, errors: ['step'] },
    { name: 'an empty allow reports as before', code: 'load({\n  id,\n}).pipe(Kit.declared)', options: { allow: [] }, errors: ['after'] },
    { name: 'custom methods are checked', code: 'load({\n  id,\n}).chain(map(f))', options: { methods: ['chain'] }, errors: ['after'] },
    { name: 'custom methods replace pipe', code: 'load({\n  id,\n}).pipe(map(f))', options: { methods: ['chain'] } },
    {
      name: 'the message names the custom method',
      code: 'load({\n  id,\n}).chain(map(f))',
      options: { methods: ['chain'] },
      errors: ['No ).chain( after a call that spans lines. Name the value and pipe the name, or pass the call to the step data-first.'],
    },
  ])('$name', (row) => testerRun(layoutPipe, row))
})
