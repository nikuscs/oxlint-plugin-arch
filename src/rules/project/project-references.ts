import { defineRule } from '@oxlint/plugins'
import { existsSync, globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { optionsAll, optionsEscape } from '../../utils/options.utils.ts'
import type * as ProjectTypes from '../../types/project.types.ts'

function projectReferencesRead(root: string, file: string): string | undefined {
  try {
    return readFileSync(join(root, file), 'utf8').replaceAll(/^```[^\n]*\n[\s\S]*?^```/gm, (fence) => fence.replaceAll(/[^\n]/g, ''))
  } catch {
    return undefined
  }
}

function projectReferencesLevel(line: string): number {
  return /^(#{1,6}) /.exec(line)?.at(1)?.length ?? 0
}

function projectReferencesPaths(text: string): string[] {
  let open: [number, string][] = []

  return text.split('\n').flatMap((line) => {
    const level = projectReferencesLevel(line)
    const title = line.slice(level + 1).trim()

    if (level === 0 || title === '') {
      return []
    }

    open = [...open.filter(([own]) => own < level), [level, title]]

    return [open.map(([, heading]) => heading).join(' › ')]
  })
}

function projectReferencesExamples(text: string, { root, file, heading = 'You add', column = 'Example' }: ProjectTypes.ProjectReferencesOptions): ProjectTypes.ProjectProblem[] {
  const lines = text.split('\n')
  const start = lines.findIndex((line) => new RegExp(`^#{1,6} ${optionsEscape(heading)}$`).test(line))
  const level = projectReferencesLevel(lines.at(start) ?? '')
  const rows: ProjectTypes.ProjectReferencesRow[] = []
  const problems: ProjectTypes.ProjectProblem[] = []

  const end = lines.findIndex((line, index) => index > start && projectReferencesLevel(line) > 0 && projectReferencesLevel(line) <= level)

  for (let index = start + 1; start !== -1 && index < (end === -1 ? lines.length : end); index += 1) {
    const line = lines[index].trim()

    if (line.startsWith('|') && !/^[\s:|-]+$/.test(line)) {
      rows.push({ line: index + 1, cells: line.replaceAll(/^\||\|$/g, '').split('|').map((cell) => cell.trim()) })
    }
  }

  const at = rows.at(0)?.cells.indexOf(column) ?? -1

  for (const { line, cells } of at === -1 ? [] : rows.slice(1)) {
    for (const match of (cells.at(at) ?? '').matchAll(/`([^`\s#]+)(?:#([A-Za-z_$][\w$]*))?`/g)) {
      const path = match[1]
      const symbol = match.at(2)
      const data = { at: `${file}:${line}`, path, symbol: symbol ?? '', heading }
      const declares = new RegExp(`\\b(?:const|let|var|function\\*?|class|interface|type|enum) ${optionsEscape(symbol ?? '')}\\b`)

      if (!existsSync(join(root, path))) {
        problems.push({ messageId: 'path', data })
      } else if (symbol !== undefined && !declares.test(readFileSync(join(root, path), 'utf8'))) {
        problems.push({ messageId: 'symbol', data })
      }
    }
  }

  return problems
}

function projectReferencesProblems(options: ProjectTypes.ProjectReferencesOptions): ProjectTypes.ProjectProblem[] {
  const { root, file, citations = [], prefix = 'architecture' } = options
  const text = projectReferencesRead(root, file)

  if (text === undefined) {
    return []
  }

  const paths = projectReferencesPaths(text)
  const cited = new RegExp(`\`${optionsEscape(prefix)}(?:\\.md)? › ([^\`]+)\``, 'g')

  const citing = globSync(citations, { cwd: root }).toSorted().flatMap((source) => (projectReferencesRead(root, source) ?? '').split('\n').flatMap((line, index) => [...line.matchAll(cited)].flatMap(([, citation = '']) => {
    const wanted = citation.split('›').map((part) => part.trim()).join(' › ')

    return paths.some((path) => path === wanted || path.endsWith(` › ${wanted}`))
      ? []
      : [{ messageId: 'citation', data: { at: `${source}:${index + 1}`, citation: `${prefix} › ${wanted}`, file } }]
  })))

  return [...projectReferencesExamples(text, options), ...citing]
}

export const projectReferences = defineRule({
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
          citations: { type: 'array', items: { type: 'string', minLength: 1 } },
          prefix: { type: 'string', minLength: 1 },
          heading: { type: 'string', minLength: 1 },
          column: { type: 'string', minLength: 1 },
        },
        required: ['root', 'file'],
      },
    },
    messages: {
      path: '{{at}} the {{heading}} example `{{path}}` does not exist; fix the path or create the file.',
      symbol: '{{at}} the {{heading}} example `{{path}}#{{symbol}}` names a symbol {{path}} does not declare; fix the name or declare it there.',
      citation: '{{at}} cites "{{citation}}", which is not a heading of {{file}}; fix the citation or add the heading.',
    },
  },
  createOnce(context) {
    return {
      Program() {
        for (const { messageId, data } of optionsAll<ProjectTypes.ProjectReferencesOptions>(context).flatMap(projectReferencesProblems)) {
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
