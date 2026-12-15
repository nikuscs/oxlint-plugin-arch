import { defineRule } from '@oxlint/plugins'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, relative, resolve } from 'node:path'
import { optionsEscape, optionsFirst } from '../../utils/options.utils.ts'
import type * as ProjectTypes from '../../types/project.types.ts'

function projectTemplateHeadings(text: string, block: RegExp): ProjectTypes.ProjectTemplateHeading[] {
  const seen = new Set<string>()

  return text.replace(block, (marked) => marked.replaceAll(/[^\n]/g, '')).split('\n').flatMap((line, index) => {
    const heading = /^## (.*\S)[ \t]*$/.exec(line)?.at(1)

    if (heading === undefined || seen.has(heading)) {
      return []
    }

    seen.add(heading)

    return [{ text: heading, line: index + 1 }]
  })
}

function projectTemplateProblems({ root, file, template, block = 'kit:agents' }: ProjectTypes.ProjectTemplateOptions): ProjectTypes.ProjectProblem[] {
  let content = ''
  let path = resolve(root, template)

  try {
    content = readFileSync(join(root, file), 'utf8')
  } catch {
    return []
  }

  try {
    path = existsSync(path) ? path : createRequire(join(root, 'package.json')).resolve(template)
  } catch {
    return [{ messageId: 'template', data: { at: `${file}:1`, template } }]
  }

  const model = readFileSync(path, 'utf8')
  const marked = new RegExp(`<!-- ${optionsEscape(block)} begin -->[\\s\\S]*?<!-- ${optionsEscape(block)} end -->`)
  const expected = projectTemplateHeadings(model, marked)
  const actual = projectTemplateHeadings(content, marked)
  const wanted = new Set(expected.map(({ text }) => text))
  const own = new Map(actual.map(({ text, line }) => [text, line]))
  const kept = actual.filter(({ text }) => wanted.has(text))
  const ordered = expected.filter(({ text }) => own.has(text))
  const data = { template: relative(root, path), block }
  const at = (line: number) => ({ ...data, at: `${file}:${line}` })
  const ownBlock = marked.exec(content)
  const modelBlock = marked.exec(model)?.at(0)
  const problems: ProjectTypes.ProjectProblem[] = []

  for (const [index, { text }] of expected.entries()) {
    if (!own.has(text)) {
      const after = expected.slice(index + 1).find((next) => own.has(next.text))

      problems.push({ messageId: 'missing', data: { ...at(own.get(after?.text ?? '') ?? content.trimEnd().split('\n').length), heading: text } })
    }
  }

  for (const [index, { text, line }] of kept.entries()) {
    if (ordered[index].text !== text) {
      problems.push({ messageId: 'order', data: { ...at(line), heading: text } })
    }
  }

  for (const { text, line } of actual.filter((heading) => !wanted.has(heading.text))) {
    problems.push({ messageId: 'extra', data: { ...at(line), heading: text } })
  }

  if (modelBlock !== undefined && ownBlock === null) {
    problems.push({ messageId: 'blockMissing', data: at(1) })
  } else if (modelBlock !== undefined && ownBlock !== null && ownBlock[0] !== modelBlock) {
    const lines = ownBlock[0].split('\n')
    const differs = lines.findIndex((line, index) => line !== modelBlock.split('\n').at(index))
    const start = content.slice(0, ownBlock.index).split('\n').length

    problems.push({ messageId: 'blockDiffers', data: at(start + (differs === -1 ? lines.length : differs)) })
  }

  return problems
}

export const projectTemplate = defineRule({
  meta: {
    type: 'problem',
    schema: [
      {
        type: 'object',
        additionalProperties: false,
        properties: {
          root: { type: 'string', minLength: 1 },
          file: { type: 'string', minLength: 1 },
          template: { type: 'string', minLength: 1 },
          block: { type: 'string', minLength: 1 },
        },
        required: ['root', 'file', 'template'],
      },
    ],
    messages: {
      template: '{{at}} the template "{{template}}" is not a file under the root or an installed module; fix the template option or install it.',
      missing: '{{at}} lacks the heading "## {{heading}}"; add it where {{template}} has it.',
      order: '{{at}} the heading "## {{heading}}" is out of order; order the headings as {{template}} does.',
      extra: '{{at}} the heading "## {{heading}}" is not in {{template}}; delete it or rename it to one of the template\'s headings.',
      blockMissing: '{{at}} lacks the {{block}} block; copy it from {{template}}.',
      blockDiffers: '{{at}} the {{block}} block differs from the one in {{template}}; copy it from there.',
    },
  },
  createOnce(context) {
    return {
      Program() {
        for (const { messageId, data } of projectTemplateProblems(optionsFirst<ProjectTypes.ProjectTemplateOptions>(context))) {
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
