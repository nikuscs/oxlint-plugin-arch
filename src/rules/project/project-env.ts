import { defineRule } from '@oxlint/plugins'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { optionsAll } from '../../utils/options.utils.ts'
import type * as ProjectTypes from '../../types/project.types.ts'

function projectEnvRead(root: string, file: string): string[] | undefined {
  try {
    return readFileSync(join(root, file), 'utf8').trimEnd().split(/\r?\n/)
  } catch {
    return undefined
  }
}

function projectEnvKeys(lines: string[]): [string, number][] {
  return lines.flatMap((line, index): [string, number][] => {
    const name = /^(?:# )?([A-Z][A-Z0-9_]*)=/.exec(line)?.at(1)

    return name === undefined ? [] : [[name, index + 1]]
  })
}

function projectEnvLayout(file: string, lines: string[], first: string | undefined): ProjectTypes.ProjectProblem[] {
  const group = /^# (?![A-Z][A-Z0-9_]*=)\S/
  const keys = new Set<string>()
  const problems: ProjectTypes.ProjectProblem[] = []
  let grouped = false

  for (const [index, line] of lines.entries()) {
    const at = `${file}:${index + 1}`
    const previous = lines.at(index - 1)
    const next = lines.at(index + 1)
    const name = /^([A-Z][A-Z0-9_]*)=/.exec(line)?.at(1)
    const ids: string[] = []

    if (line === '') {
      ids.push(...(index > 0 && previous === '' ? ['blankTwice'] : []), ...(grouped && next !== undefined && next !== '' && !group.test(next) ? ['blankInside'] : []))
      ids.push(...(index === 0 ? ['blankFirst'] : []))
    } else if (group.test(line)) {
      ids.push(...(!grouped && first !== undefined && line !== first ? ['first'] : []), ...(index > 0 && previous !== '' ? ['header'] : []))
      grouped = true
    } else if (name === undefined) {
      ids.push('line')
    } else {
      ids.push(...(grouped ? [] : ['ungrouped']), ...(keys.has(name) ? ['twice'] : []))
      keys.add(name)
    }

    problems.push(...ids.map((messageId) => ({ messageId, data: { at, name: name ?? '', first: first ?? '' } })))
  }

  return problems
}

function projectEnvProblems({ root, file, first, copies = [] }: ProjectTypes.ProjectEnvOptions): ProjectTypes.ProjectProblem[] {
  const example = projectEnvRead(root, file)

  if (!example) {
    return []
  }

  const declared = projectEnvKeys(example)
  const names = new Set(declared.map(([name]) => name))

  return [
    ...projectEnvLayout(file, example, first),
    ...copies.flatMap((copy) => {
      const lines = projectEnvRead(root, copy)

      if (!lines) {
        return []
      }

      const keys = projectEnvKeys(lines)
      const own = new Set(keys.map(([name]) => name))
      const same = own.size === names.size && [...own].every((name) => names.has(name))
      const data = { file, copy }

      return [
        ...declared.filter(([name]) => !own.has(name)).map(([name, line]) => ({ messageId: 'absent', data: { ...data, name, at: `${file}:${line}` } })),
        ...keys.filter(([name]) => !names.has(name)).map(([name, line]) => ({ messageId: 'extra', data: { ...data, name, at: `${copy}:${line}` } })),
        ...lines.flatMap((line, index) => {
          const name = /^([A-Z][A-Z0-9_]*)=[ \t]*$/.exec(line)?.at(1)

          return name === undefined ? [] : [{ messageId: 'empty', data: { ...data, name, at: `${copy}:${index + 1}` } }]
        }),
        ...(same && keys.some(([name], index) => declared[index]?.[0] !== name) ? [{ messageId: 'order', data: { ...data, at: `${copy}:1` } }] : []),
      ]
    }),
  ]
}

export const projectEnv = defineRule({
  meta: {
    type: 'problem',
    schema: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          root: { type: 'string', minLength: 1 },
          file: { type: 'string', minLength: 1 },
          first: { type: 'string', pattern: '^# \\S' },
          copies: { type: 'array', items: { type: 'string', minLength: 1 } },
        },
        required: ['root', 'file'],
      },
    },
    messages: {
      blankTwice: '{{at}} two blank lines in a row; keep one.',
      blankInside: '{{at}} a blank line inside a group; delete it, or start a new group after it with a "# Name" header.',
      blankFirst: '{{at}} a blank line before the first group; start the file with a "# Name" header.',
      first: '{{at}} the first group must be "{{first}}"; start the file with it.',
      header: '{{at}} a group header follows one blank line; add a blank line above it.',
      line: '{{at}} this line is not a group header (# Name) or a KEY= line; rewrite it as one of them.',
      ungrouped: '{{at}} {{name}} sits under no group header; move it under one.',
      twice: '{{at}} {{name}} is listed twice; keep one.',
      absent: '{{at}} {{name}} is missing from {{copy}}; write it there as {{name}}=<value> or # {{name}}=.',
      extra: '{{at}} {{name}} is missing from {{file}}; add it there or delete it here.',
      empty: '{{at}} {{name}} is empty; set a value or write it as # {{name}}=.',
      order: "{{at}} the keys are out of {{file}}'s order; reorder them to match.",
    },
  },
  createOnce(context) {
    return {
      Program() {
        for (const { messageId, data } of optionsAll<ProjectTypes.ProjectEnvOptions>(context).flatMap(projectEnvProblems)) {
          context.report({
            loc: { start: { line: 1, column: 0 }, end: { line: 1, column: 0 } },
            messageId,
            data,
          })
        }
      },
    }
  },
})
