import { defineRule } from '@oxlint/plugins'
import { namingCaptures, namingCaptureSchemaProperties, namingExpand, namingTemplatePattern } from '../../utils/naming.utils.ts'
import { optionsFirst, optionsMessage, optionsPatterns, optionsPatternSchema } from '../../utils/options.utils.ts'
import type { NamingImportsCompiled, NamingImportsOptions } from '../../types/naming.types.ts'
import type { ESTree, Fixer, Variable } from '@oxlint/plugins'

function namingImportsNames(entry: NamingImportsCompiled, captures: Record<string, string>): string[] {
  const dropped = Object.entries(captures).map(([key, value]) => [key, entry.drop.reduce((text, drop) => text.replace(drop, ''), value)])

  return entry.names.map((template) => namingExpand(template, Object.fromEntries(dropped), true))
}

function namingImportsTaken(variables: Variable[], name: string): boolean {
  return variables.some(({ scope }) => scope.set.has(name) || scope.through.some(({ identifier }) => identifier.name === name))
}

function namingImportsFix(specifier: ESTree.ImportDefaultSpecifier | ESTree.ImportNamespaceSpecifier, variables: Variable[], names: string[]) {
  const [name] = names

  if (names.length !== 1 || namingImportsTaken(variables, name)) {
    return {}
  }

  const identifiers = [specifier.local, ...variables.flatMap(({ references }) => references.map(({ identifier }) => identifier))]

  return { fix: (fixer: Fixer) => identifiers.map((identifier) => fixer.replaceText(identifier, name)) }
}

export const namingImports = defineRule({
  meta: {
    type: 'problem',
    fixable: 'code',
    schema: [
      {
        type: 'object',
        additionalProperties: false,
        properties: {
          ...namingCaptureSchemaProperties,
          message: { type: 'string' },
          imports: {
            type: 'array',
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                source: { type: 'string' },
                name: { anyOf: [optionsPatternSchema, { type: 'boolean', enum: [false] }] },
                namespace: { type: 'boolean' },
                drop: optionsPatternSchema,
                placeholder: { type: 'string' },
                message: { type: 'string' },
              },
              required: ['source', 'name'],
            },
          },
        },
        required: ['imports'],
      },
    ],
    messages: {
      name: "Import '{{source}}' as '{{expected}}', not '{{actual}}'.{{message}}",
      namespace: "Import '{{source}}' as a namespace: import * as {{expected}}.{{message}}",
    },
  },
  createOnce(context) {
    let entries: NamingImportsCompiled[] = []
    let paths: Record<string, string> = {}

    return {
      before() {
        const options = optionsFirst<NamingImportsOptions>(context, { imports: [] })
        const captures = namingCaptures(context.filename, options)

        paths = captures ?? {}

        entries = options.imports.flatMap((entry) => {
          const pattern = namingTemplatePattern(entry.source, entry.placeholder ?? '[^/]+')
          const names = entry.name === false ? [] : [entry.name].flat()

          const message = optionsMessage(entry.message, options.message)

          return pattern ? [{ pattern, names, namespace: entry.namespace !== false, drop: optionsPatterns(entry.drop), message }] : []
        })

        if (entries.length === 0 || !captures) {
          return false
        }
      },
      ImportDeclaration(node) {
        const source = node.source.value

        for (const entry of entries) {
          const match = entry.pattern.exec(source)

          if (!match) {
            continue
          }

          if (entry.names.length === 0) {
            return
          }

          const names = namingImportsNames(entry, { ...paths, ...match.groups })
          const expected = names.join(' or ')

          for (const specifier of node.specifiers) {
            if (specifier.type !== 'ImportNamespaceSpecifier' && entry.namespace) {
              context.report({
                node: specifier,
                messageId: 'namespace',
                data: { source, expected, message: entry.message },
              })
            } else if (specifier.type !== 'ImportSpecifier' && !names.includes(specifier.local.name)) {
              context.report({
                node: specifier,
                messageId: 'name',
                data: { source, expected, actual: specifier.local.name, message: entry.message },
                ...namingImportsFix(specifier, context.sourceCode.getDeclaredVariables(specifier), names),
              })
            }
          }

          return
        }
      },
    }
  },
})
