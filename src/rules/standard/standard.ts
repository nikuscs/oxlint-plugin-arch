import { defineRule } from '@oxlint/plugins'
import { dirname, join, posix, relative } from 'node:path'
import { boundariesLiteralSource, boundariesMemberName } from '../../utils/boundaries.utils.ts'
import { declarationsPropertyName } from '../../utils/declarations.utils.ts'
import { exportsCollect } from '../../utils/exports.utils.ts'
import { optionsFirst } from '../../utils/options.utils.ts'
import { standardFiles, standardFill, standardGlob, standardPlaceLabel, standardPlaceMatch, standardRead, standardReport } from '../../utils/standard.utils.ts'
import type * as StandardTypes from '../../types/standard.types.ts'
import type { ESTree } from '@oxlint/plugins'

function standardDotted(node: ESTree.Node): string | null {
  if (node.type === 'Identifier') {
    return node.name
  }

  const object = node.type === 'MemberExpression' ? standardDotted(node.object) : null
  const property = boundariesMemberName(node)

  return object && property ? `${object}.${property}` : null
}

function standardNameTest(name: string): (value: string) => boolean {
  if (!/[*?{[!]/.test(name)) {
    return (value) => value === name
  }

  const pattern = standardGlob(name)

  return (value) => pattern.test(value)
}

function standardExempt(active: StandardTypes.StandardActive, name: string, path: string): boolean {
  return active.sentence.exemptions.some((exemption) => exemption.names.includes(name) && standardPlaceMatch(exemption.place, path) !== null)
}

function standardWhere(sentence: StandardTypes.StandardCodeSentence, at: string, homes: string): string {
  if (sentence.homes.length === 0) {
    return `in ${at}`
  }

  return sentence.scoped ? `in ${at} outside ${homes}` : `outside ${homes}`
}

function standardActive(sentences: StandardTypes.StandardCodeSentence[], path: string): StandardTypes.StandardActive[] {
  return sentences.flatMap((sentence) =>
    sentence.places.flatMap((place) => {
      const anywhere = !sentence.scoped || (sentence.verb === 'listed' && sentence.things[0].kind === 'calls')
      const match = anywhere ? { captures: {}, rest: path } : standardPlaceMatch(place.file, path)

      if (!match || sentence.homes.some((home) => standardPlaceMatch(standardFill(home, match.captures), path))) {
        return []
      }

      const at = standardFill(standardPlaceLabel(place), match.captures)
      const homes = sentence.homes.map((home) => standardFill(home, match.captures)).join(', ')
      const where = standardWhere(sentence, at, homes)

      return [{ sentence, place, where, ...match }]
    }),
  )
}

function standardDepth(item: { active: StandardTypes.StandardActive }): number {
  return item.active.place.file === '.' ? 0 : item.active.place.file.split('/').length
}

function standardPick<T extends { active: StandardTypes.StandardActive }>(found: T[], widest: boolean): T | undefined {
  const banned = found.filter((item) => item.active.sentence.homes.length === 0)

  return (banned.length > 0 ? banned : found).reduce<T | undefined>((best, item) => {
    if (!best) {
      return item
    }

    return (widest ? standardDepth(item) < standardDepth(best) : standardDepth(item) > standardDepth(best)) ? item : best
  }, undefined)
}

function standardThing(active: StandardTypes.StandardActive): StandardTypes.StandardNounData {
  return active.sentence.things[0]
}

function standardEnd(active: StandardTypes.StandardActive): string {
  return standardReport(active.sentence.fix, active.sentence.group)
}

function standardCallKeys(node: ESTree.CallExpression): string[] | 'uncheckable' {
  const objects = node.arguments.filter((argument) => argument.type === 'ObjectExpression' || argument.type === 'SpreadElement')

  if (objects.length > 1 || objects.some((argument) => argument.type === 'SpreadElement' || argument.properties.some((property) => property.type === 'SpreadElement'))) {
    return 'uncheckable'
  }

  const object = objects.at(0)

  return object?.type === 'ObjectExpression' ? object.properties.flatMap((property) => declarationsPropertyName(property) ?? []) : []
}

function standardImported(program: ESTree.Program): Set<string> {
  return new Set(
    program.body.flatMap((statement) => (statement.type === 'ImportDeclaration' ? statement.specifiers.map((specifier) => specifier.local.name) : [])),
  )
}

function standardTopLevel(program: ESTree.Program): Map<string, ESTree.Node> {
  const values = new Map<string, ESTree.Node>()

  for (const statement of program.body) {
    const declaration = statement.type === 'ExportNamedDeclaration' || statement.type === 'ExportDefaultDeclaration' ? statement.declaration : statement

    if (declaration?.type === 'VariableDeclaration') {
      for (const item of declaration.declarations) {
        if (item.id.type === 'Identifier' && item.init) {
          values.set(item.id.name, item.init)
        }
      }
    } else if ((declaration?.type === 'FunctionDeclaration' || declaration?.type === 'ClassDeclaration') && declaration.id) {
      values.set(declaration.id.name, declaration)
    }
  }

  return values
}

function standardWalk(value: unknown, visit: (node: ESTree.Node) => void, seen = new Set<unknown>()): void {
  if (!value || typeof value !== 'object' || seen.has(value)) {
    return
  }

  seen.add(value)

  if (Array.isArray(value)) {
    for (const item of value) {
      standardWalk(item, visit, seen)
    }

    return
  }

  if ('type' in value && typeof value.type === 'string') {
    // SAFETY: every object in an ESTree carries a string `type`, so a walked object that has one is a node.
    visit(value as ESTree.Node)
  }

  for (const [key, child] of Object.entries(value)) {
    if (key !== 'parent' && key !== 'range' && key !== 'loc') {
      standardWalk(child, visit, seen)
    }
  }
}

function standardUsed(program: ESTree.Program, roots: ESTree.Node[] | undefined): Set<string> {
  const top = standardTopLevel(program)
  const imported = standardImported(program)
  const used = new Set<string>()
  const queue: ESTree.Node[] = roots ?? program.body.filter((statement) => statement.type !== 'ImportDeclaration')
  const followed = new Set<string>()

  const note = (node: ESTree.Node) => {
    const name = standardDotted(node)
    const head = name?.split('.')[0]

    if (name && head && imported.has(head)) {
      used.add(name)
    }
  }

  for (let node = queue.shift(); node; node = queue.shift()) {
    standardWalk(node, (child) => {
      if (child.type === 'CallExpression') {
        note(child.callee)
      } else if (child.type === 'MemberExpression' || child.type === 'Identifier') {
        note(child)
      }

      if (roots && child.type === 'Identifier' && top.has(child.name) && !followed.has(child.name)) {
        followed.add(child.name)

        const target = top.get(child.name)

        if (target) {
          queue.push(target)
        }
      }
    })
  }

  return used
}

function standardExportRoots(program: ESTree.Program, names: string[]): ESTree.Node[] {
  return exportsCollect(program).flatMap((binding) => {
    const name = binding.exportedName === 'default' ? 'default' : binding.exportedName

    if (!names.includes(name)) {
      return []
    }

    return [binding.initializer ?? binding.declaration ?? binding.node].filter((node): node is ESTree.Node => Boolean(node))
  })
}

function standardNamed(text: string, file: string, list: string): boolean {
  const from = relative(dirname(list), file).replaceAll('\\', '/')
  const bare = from.replace(/\.[^./]+$/, '')

  return [from, `./${from}`, bare, `./${bare}`].some((entry) => text.includes(`'${entry}'`) || text.includes(`"${entry}"`) || text.includes(`\`${entry}\``))
}

export const standard = defineRule({
  meta: {
    type: 'problem',
    schema: [
      {
        type: 'object',
        additionalProperties: false,
        properties: {
          root: { type: 'string' },
          sentences: { type: 'array', items: { type: 'object' } },
        },
      },
    ],
    messages: { standard: '{{message}}' },
  },
  create(context) {
    const options = optionsFirst<Partial<StandardTypes.StandardOptions>>(context, {})
    const root = options.root ?? context.cwd
    const path = relative(root, context.filename).replaceAll('\\', '/')
    const visitor: Partial<Record<string, StandardTypes.StandardHandler>> = {}

    if (path.startsWith('..')) {
      return {}
    }

    const active = standardActive(options.sentences ?? [], path)

    const report = (node: ESTree.Node, message: string) =>
      context.report({
        node,
        messageId: 'standard',
        data: { message },
      })

    const add = (key: string, handler: StandardTypes.StandardHandler) => {
      const previous = visitor[key]

      if (previous === undefined) {
        visitor[key] = handler

        return
      }

      visitor[key] = (node) => {
        previous(node)
        handler(node)
      }
    }

    const of = (verb: StandardTypes.StandardVerb, kind: StandardTypes.StandardNounKind) =>
      active.filter((item) => item.sentence.verb === verb && standardThing(item).kind === kind)

    const tested = (item: StandardTypes.StandardActive) => ({
      active: item,
      tests: standardThing(item).names.map((name) => ({ name, test: standardNameTest(standardFill(name, item.captures)) })),
    })

    const bans = of('forbidden', 'imports').map(tested)

    const checkSource = (node: ESTree.Node, source: string | undefined) => {
      if (source === undefined) {
        return
      }

      const found = bans.flatMap(({ active: item, tests }) => {
        const hit = tests.find(({ name, test }) => test(source) && !item.sentence.except.includes(source) && !standardExempt(item, name, path))

        return hit ? [{ active: item }] : []
      })

      const best = standardPick(found, true)

      if (best) {
        report(node, `'${source}' is forbidden ${best.active.where}.${standardEnd(best.active)}`)
      }
    }

    if (bans.length > 0) {
      add('ImportDeclaration', (node) => {
        // SAFETY: the handler is registered under the 'ImportDeclaration' selector, so oxlint passes only that node type.
        const declaration = node as ESTree.ImportDeclaration

        checkSource(declaration.source, declaration.source.value)
      })
      add('ExportAllDeclaration', (node) => {
        // SAFETY: the handler is registered under the 'ExportAllDeclaration' selector, so oxlint passes only that node type.
        const declaration = node as ESTree.ExportAllDeclaration

        checkSource(declaration.source, declaration.source.value)
      })
      add('ImportExpression', (node) => {
        // SAFETY: the handler is registered under the 'ImportExpression' selector, so oxlint passes only that node type.
        const expression = node as ESTree.ImportExpression

        checkSource(expression.source, boundariesLiteralSource(expression))
      })
      add('ExportNamedDeclaration', (node) => {
        // SAFETY: the handler is registered under the 'ExportNamedDeclaration' selector, so oxlint passes only that node type.
        const declaration = node as ESTree.ExportNamedDeclaration

        checkSource(declaration.source ?? declaration, declaration.source?.value)
      })
    }

    const callBans = of('forbidden', 'calls').map(tested)
    const keyed = active.filter((item) => standardThing(item).kind === 'keys')
    const listedCalls = of('listed', 'calls')

    if (callBans.length > 0 || keyed.length > 0 || listedCalls.length > 0) {
      add('CallExpression', (node) => {
        // SAFETY: the handler is registered under the 'CallExpression' selector, so oxlint passes only that node type.
        const call = node as ESTree.CallExpression
        const names = [standardDotted(call.callee), boundariesMemberName(call.callee)].filter((name): name is string => name !== null)

        const found = callBans.flatMap(({ active: item, tests }) => {
          const hit = names.find((name) => tests.some((entry) => entry.test(name) && !standardExempt(item, entry.name, path)))

          return hit ? [{ active: item, name: hit }] : []
        })

        const best = standardPick(found, false)

        if (best) {
          report(call.callee, `'${best.name}' is forbidden ${best.active.where}.${standardEnd(best.active)}`)
        }

        for (const item of keyed) {
          if (!names.some((name) => item.place.names?.some((pattern) => standardNameTest(pattern)(name)))) {
            continue
          }

          const own = standardCallKeys(call)
          const label = item.place.names?.join(', ') ?? ''

          if (own === 'uncheckable') {
            report(call.callee, `${label} takes one object of options here, so its keys cannot be checked.${standardEnd(item)}`)
            continue
          }

          const wanted = standardThing(item).names
          const extra = item.sentence.exemptions.flatMap((exemption) => (standardPlaceMatch(exemption.place, path) ? exemption.names : []))
          const missing = ['required', 'exactly'].includes(item.sentence.verb) ? wanted.filter((key) => !own.includes(key) && !extra.includes(key)) : []
          const surplus = ['only', 'exactly'].includes(item.sentence.verb) ? own.filter((key) => !wanted.includes(key) && !extra.includes(key)) : []
          const banned = item.sentence.verb === 'forbidden' ? own.filter((key) => wanted.includes(key) && !extra.includes(key)) : []

          for (const [keys, says] of [[missing, 'must take'], [surplus, 'may not take'], [banned, 'may not take']] as const) {
            if (keys.length > 0) {
              report(call.callee, `${label} ${says} the key${keys.length > 1 ? 's' : ''} ${keys.join(', ')}.${standardEnd(item)}`)
            }
          }
        }

        for (const item of listedCalls) {
          const first = call.arguments.at(0)
          const key = first?.type === 'Literal' && typeof first.value === 'string' ? first.value : undefined

          if (key === undefined || !names.some((name) => standardThing(item).names.some((pattern) => standardNameTest(pattern)(name)))) {
            continue
          }

          const text = standardRead(join(root, item.place.file))
          const listedKey = text === undefined || new RegExp(`(?:^|[^\\w])${key.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:[^\\w]|$)`, 'm').test(text)

          if (!listedKey && !standardExempt(item, key, path)) {
            report(call, `'${key}', read here, is not listed in ${item.place.file}.${standardEnd(item)}`)
          }
        }
      })
    }

    const selected = new Set<string>()

    for (const item of of('forbidden', 'syntax')) {
      for (const selector of standardThing(item).names) {
        if (standardExempt(item, selector, path)) {
          continue
        }

        const said = selector.length > 80 ? 'This syntax' : selector

        add(selector, (node) => {
          const key = `${node.start}:${node.end}:${selector}:${item.sentence.fix ?? ''}`

          if (!selected.has(key)) {
            selected.add(key)
            report(node, `${said} is forbidden ${item.where}.${standardEnd(item)}`)
          }
        })
      }
    }

    add('Program', (node) => {
      // SAFETY: the handler is registered under the 'Program' selector, so oxlint passes only that node type.
      const program = node as ESTree.Program
      const basename = posix.basename(path)

      for (const item of active.filter((entry) => standardThing(entry).kind === 'files' && entry.sentence.verb !== 'required' && entry.sentence.verb !== 'listed')) {
        const name = item.rest ?? basename
        const names = standardThing(item).names.map((entry) => standardNameTest(standardFill(entry, item.captures)))
        const fits = names.some((test) => test(name))

        if (item.sentence.verb === 'forbidden' && fits && !standardExempt(item, name, path)) {
          report(program, `${path} is forbidden ${item.where}.${standardEnd(item)}`)
        } else if (item.sentence.verb !== 'forbidden' && !fits && !item.sentence.exemptions.some((exemption) => standardPlaceMatch(exemption.place, path))) {
          report(program, `${item.where.replace(/^in /, '')} may hold only ${standardThing(item).names.join(', ')}: ${name} is not one of them.${standardEnd(item)}`)
        }
      }

      for (const item of active.filter((entry) => standardThing(entry).kind === 'files' && entry.sentence.verb === 'listed')) {
        const text = context.sourceCode.text

        for (const file of standardThing(item).names.flatMap((pattern) => standardFiles(root, pattern))) {
          if (!standardNamed(text, file, path) && !standardExempt(item, file, path)) {
            report(program, `${path} must list ${file}.${standardEnd(item)}`)
          }
        }
      }

      const exported = exportsCollect(program)

      for (const item of active.filter((entry) => standardThing(entry).kind === 'exports')) {
        const wanted = standardThing(item).names.map((name) => standardFill(name, item.captures))
        const lifted = item.sentence.exemptions.flatMap((exemption) => (standardPlaceMatch(exemption.place, path) ? exemption.names : []))
        const tests = [...wanted, ...lifted].map(standardNameTest)
        const label = (binding: (typeof exported)[number]) => (binding.exportedName === 'default' ? (binding.localName ?? 'default') : binding.exportedName)
        const names = exported.map((binding) => binding.exportedName)

        if (item.sentence.verb === 'forbidden') {
          const banned = exported.filter(
            (entry) => wanted.some((name) => standardNameTest(name)(entry.exportedName)) && !lifted.includes(entry.exportedName),
          )

          for (const binding of banned) {
            report(binding.node, `Export '${label(binding)}' is forbidden ${item.where}.${standardEnd(item)}`)
          }
        }

        if (item.sentence.verb === 'only' || item.sentence.verb === 'exactly') {
          for (const binding of exported.filter((entry) => !tests.some((test) => test(entry.exportedName) || test(label(entry))))) {
            report(binding.node, `${path} may export only ${wanted.join(', ')}: '${label(binding)}' is not one of them.${standardEnd(item)}`)
          }
        }

        const missing = item.sentence.verb === 'required' || item.sentence.verb === 'exactly' ? wanted.filter((name) => !names.includes(name) && !lifted.includes(name)) : []

        if (missing.length > 0) {
          report(program, `${path} must export ${missing.join(', ')}.${standardEnd(item)}`)
        }
      }

      for (const item of of('required', 'calls')) {
        const lifted = item.sentence.exemptions.flatMap((exemption) => (standardPlaceMatch(exemption.place, path) ? exemption.names : []))
        const roots = item.place.kind === 'exports' ? standardExportRoots(program, item.place.names ?? []) : undefined
        const used = [...standardUsed(program, roots)]

        for (const name of standardThing(item).names.filter((entry) => !lifted.includes(entry))) {
          if (!used.some((value) => standardNameTest(name)(value))) {
            report(program, `${item.where.replace(/^in /, '')} must call ${name}.${standardEnd(item)}`)
          }
        }
      }
    })

    return visitor
  },
})
