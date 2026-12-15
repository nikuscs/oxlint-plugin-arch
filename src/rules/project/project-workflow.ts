import { defineRule } from '@oxlint/plugins'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { optionsAll } from '../../utils/options.utils.ts'
import type * as ProjectTypes from '../../types/project.types.ts'

function projectWorkflowUnquote(text: string): string {
  return /^(["']).*\1$/.test(text) ? text.slice(1, -1) : text
}

function projectWorkflowLines(text: string): ProjectTypes.ProjectWorkflowLine[] {
  return text.split(/\r?\n/).flatMap((raw, index) => {
    let quote = ''
    let end = raw.length

    for (let at = 0; at < raw.length && end === raw.length; at += 1) {
      const char = raw[at]

      if (quote === '' && (char === '"' || char === "'")) {
        quote = char
      } else if (char === quote) {
        quote = ''
      } else if (quote === '' && char === '#' && (at === 0 || /\s/.test(raw[at - 1]))) {
        end = at
      }
    }

    const content = raw.slice(0, end).trimEnd()
    const trimmed = content.trimStart()

    return trimmed === '' || trimmed === '---' ? [] : [{ line: index + 1, indent: content.length - trimmed.length, text: trimmed }]
  })
}

function projectWorkflowMapping(
  lines: ProjectTypes.ProjectWorkflowLine[],
  cursor: ProjectTypes.ProjectWorkflowCursor,
  indent: number,
): Map<string, ProjectTypes.ProjectWorkflowNode> {
  const mapping = new Map<string, ProjectTypes.ProjectWorkflowNode>()

  while (cursor.index < lines.length && lines[cursor.index].indent >= indent) {
    const { line, indent: own, text } = lines[cursor.index]
    const match = own === indent ? /^("[^"]*"|'[^']*'|[^\s"'-][^:]*?)\s*:(?:\s+(.*))?$/.exec(text) : null

    cursor.index += 1

    if (!match) {
      continue
    }

    const next = lines.at(cursor.index)
    let rest = match.at(2) ?? ''
    let value: ProjectTypes.ProjectWorkflowNode['value'] = projectWorkflowUnquote(rest)

    if (rest === '' && next && next.indent > indent && !next.text.startsWith('-')) {
      value = projectWorkflowMapping(lines, cursor, next.indent)
    } else if (rest.startsWith('{')) {
      while (rest.split('{').length > rest.split('}').length && cursor.index < lines.length) {
        rest += ` ${lines[cursor.index].text}`
        cursor.index += 1
      }

      value = new Map(rest.slice(1, rest.lastIndexOf('}')).split(',').flatMap((entry): [string, ProjectTypes.ProjectWorkflowNode][] => {
        const [key = '', ...parts] = entry.split(':')

        return key.trim() === '' ? [] : [[projectWorkflowUnquote(key.trim()), { line, value: projectWorkflowUnquote(parts.join(':').trim()) }]]
      }))
    }

    mapping.set(projectWorkflowUnquote(match[1]), { line, value })
  }

  return mapping
}

function projectWorkflowProblems({ root, file, uses, permissions }: ProjectTypes.ProjectWorkflowOptions): ProjectTypes.ProjectProblem[] {
  let text = ''

  try {
    text = readFileSync(join(root, file), 'utf8')
  } catch {
    return []
  }

  const workflow = projectWorkflowMapping(projectWorkflowLines(text), { index: 0 }, 0)
  const jobs = workflow.get('jobs')
  const entries = jobs?.value instanceof Map ? [...jobs.value] : []

  const caller = entries.find(([, job]) => {
    const called = job.value instanceof Map ? job.value.get('uses')?.value : undefined

    return typeof called === 'string' && called.startsWith(`${uses}@`)
  })

  if (!caller) {
    return [{ messageId: 'caller', data: { at: `${file}:${jobs?.line ?? 1}`, uses } }]
  }

  const [job, node] = caller
  const granting = (node.value instanceof Map ? node.value.get('permissions') : undefined) ?? workflow.get('permissions')

  return Object.entries(permissions).flatMap(([scope, value]) => (granting?.value === `${value}-all` || (granting?.value instanceof Map && granting.value.get(scope)?.value === value)
    ? []
    : [{ messageId: 'permission', data: { at: `${file}:${granting?.line ?? node.line}`, job, uses, scope, value } }]))
}

export const projectWorkflow = defineRule({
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
          uses: { type: 'string', minLength: 1 },
          permissions: { type: 'object', additionalProperties: { type: 'string', minLength: 1 } },
        },
        required: ['root', 'file', 'uses', 'permissions'],
      },
    },
    messages: {
      caller: '{{at}} no job calls {{uses}}; add a job with "uses: {{uses}}@<ref>".',
      permission: '{{at}} the job "{{job}}" calling {{uses}} does not grant "{{scope}}: {{value}}"; add it to its permissions.',
    },
  },
  createOnce(context) {
    return {
      Program() {
        for (const { messageId, data } of optionsAll<ProjectTypes.ProjectWorkflowOptions>(context).flatMap(projectWorkflowProblems)) {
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
