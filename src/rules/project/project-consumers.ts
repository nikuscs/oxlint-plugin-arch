import { defineRule } from '@oxlint/plugins'
import { globSync, readFileSync, statSync } from 'node:fs'
import { join, matchesGlob, resolve } from 'node:path'
import { optionsFirst } from '../../utils/options.utils.ts'
import type * as ProjectTypes from '../../types/project.types.ts'

const projectConsumersCache = new Map<string, ProjectTypes.ProjectConsumersTokens>()

function projectConsumersTokens(text: string): Map<string, number> {
  const tokens = new Map<string, number>()

  for (const [token] of text.matchAll(/[A-Za-z_$][\w$]*/g)) {
    tokens.set(token, (tokens.get(token) ?? 0) + 1)
  }

  return tokens
}

function projectConsumersScanned(path: string): Map<string, number> {
  const mtime = statSync(path).mtimeMs
  const cached = projectConsumersCache.get(path)

  if (cached?.mtime === mtime) {
    return cached.tokens
  }

  const tokens = projectConsumersTokens(readFileSync(path, 'utf8'))

  projectConsumersCache.set(path, { mtime, tokens })

  return tokens
}

export const projectConsumers = defineRule({
  meta: {
    type: 'suggestion',
    schema: [
      {
        type: 'object',
        additionalProperties: false,
        properties: {
          root: { type: 'string', minLength: 1 },
          scan: { type: 'array', items: { type: 'string', minLength: 1 }, minItems: 1 },
          components: { type: 'array', items: { type: 'string', minLength: 1 } },
          lines: { type: 'integer', minimum: 1 },
        },
        required: ['root', 'scan', 'components'],
      },
    ],
    messages: {
      dead: "'{{name}}' is exported but no scanned file uses it; delete it.",
      solo: "'{{name}}' ({{lines}} lines) is only used in {{consumer}}; move it into that file.",
    },
  },
  createOnce(context) {
    return {
      Program(program) {
        const { root, scan, components, lines = 60 } = optionsFirst<ProjectTypes.ProjectConsumersOptions>(context)
        const own = resolve(context.filename)
        const text = context.sourceCode.text
        const counts = projectConsumersTokens(text)
        const include = scan.filter((glob) => !glob.startsWith('!'))
        const exclude = scan.filter((glob) => glob.startsWith('!')).map((glob) => glob.slice(1))
        const paths = globSync(include, { cwd: root, exclude }).toSorted().filter((path) => resolve(root, path) !== own)
        const scanned = paths.map((path): [string, Map<string, number>] => [path, projectConsumersScanned(join(root, path))])

        for (const node of program.body) {
          const declaration = node.type === 'ExportNamedDeclaration' ? node.declaration : null
          const names: string[] = []
          let movable = true

          if (declaration?.type === 'VariableDeclaration' && declaration.kind === 'const') {
            names.push(...declaration.declarations.flatMap((declarator) => (declarator.id.type === 'Identifier' ? declarator.id.name : [])))
          } else if (declaration?.type === 'FunctionDeclaration' && declaration.id) {
            names.push(declaration.id.name)
          } else if (declaration?.type === 'TSTypeAliasDeclaration' || declaration?.type === 'TSInterfaceDeclaration') {
            names.push(declaration.id.name)
            movable = false
          }

          for (const name of names) {
            const consumers = scanned.filter(([, tokens]) => tokens.has(name)).map(([path]) => path)
            const used = (counts.get(name) ?? 0) > 1
            const body = text.slice(node.range[0], node.range[1])
            const size = body.split('\n').length
            const [consumer] = consumers
            const browser = /\b(?:localStorage|sessionStorage)\b|\b(?:window|document|navigator)\./.test(body)

            if (!used && consumers.length === 0) {
              context.report({
                node,
                messageId: 'dead',
                data: { name },
              })
            } else if (!used && consumers.length === 1 && movable && size <= lines && !browser && components.some((glob) => matchesGlob(consumer, glob))) {
              context.report({
                node,
                messageId: 'solo',
                data: { name, lines: size, consumer },
              })
            }
          }
        }
      },
    }
  },
})
