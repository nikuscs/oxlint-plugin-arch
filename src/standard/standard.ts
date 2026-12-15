import type * as StandardTypes from '../types/standard.types.ts'

export type {
  StandardCalls,
  StandardExports,
  StandardFiles,
  StandardImports,
  StandardJson,
  StandardKeys,
  StandardLift,
  StandardLines,
  StandardPlace,
  StandardRule,
  StandardRules,
  StandardSentence,
  StandardStatement,
  StandardSyntax,
} from '../types/standard.types.ts'

class StandardError extends Error {}

function standardList<T>(value: StandardTypes.StandardMany<T>): T[] {
  // SAFETY: Array.isArray narrows a readonly array to `any[]`; the union allows only T or readonly T[], so both casts keep T.
  return Array.isArray(value) ? [...(value as readonly T[])] : [value as T]
}

function standardNames(kind: StandardTypes.StandardNounKind, names: StandardTypes.StandardMany<string>): StandardTypes.StandardNounData {
  const list = standardList(names)

  if (list.length === 0 || list.some((name) => typeof name !== 'string' || name === '')) {
    throw new StandardError(`${kind}() takes one name or a non-empty list of names.`)
  }

  return { kind, names: list, patterns: [] }
}

function standardPattern(pattern: RegExp): StandardTypes.StandardPattern {
  return { source: pattern.source, flags: pattern.flags.replace('g', '') }
}

function standardPlace(place: StandardTypes.StandardPlace): StandardTypes.StandardPlaceData {
  return typeof place === 'string' ? { file: place } : place.data
}

function standardSentence(data: StandardTypes.StandardSentenceData): StandardTypes.StandardForbiddenIn {
  return {
    kind: 'sentence',
    data,
    when(word) {
      if (data.when !== undefined) {
        throw new StandardError(`A sentence takes one .when(); it already has .when('${data.when}').`)
      }

      return standardSentence({ ...data, when: word })
    },
    fix: (text) => standardSentence({ ...data, fix: text }),
    outside(homes) {
      if (data.verb !== 'forbidden' || data.homes.length > 0) {
        throw new StandardError('.outside() follows forbidden(), once.')
      }

      return standardSentence({ ...data, homes: standardList(homes) })
    },
  }
}

function standardVerb(verb: StandardTypes.StandardVerb, things: StandardTypes.StandardMany<StandardTypes.StandardNoun>) {
  const nouns = standardList(things).map((noun) => noun.data)

  return (places: StandardTypes.StandardMany<StandardTypes.StandardPlace>, scoped = true) =>
    standardSentence({
      verb,
      things: nouns,
      places: standardList(places).map(standardPlace),
      homes: [],
      scoped,
    })
}

function standardExcuse(verb: StandardTypes.StandardLiftVerb, things: StandardTypes.StandardMany<StandardTypes.StandardNoun>): StandardTypes.StandardExcused {
  return {
    in: (places) => ({
      because(reason) {
        if (typeof reason !== 'string' || reason.trim() === '') {
          throw new StandardError(`${verb}(…).in(…).because() needs a reason.`)
        }

        return { kind: 'lift', data: { verb, things: standardList(things).map((noun) => noun.data), places: standardList(places).map(standardPlace), reason } }
      },
    }),
  }
}

export function forbidden(things: StandardTypes.StandardMany<StandardTypes.StandardForbiddable>): StandardTypes.StandardForbidden {
  const placed = standardVerb('forbidden', things)

  return {
    in: (places) => placed(places),
    outside: (homes) => placed('.', false).outside(homes),
  }
}

export function required(things: StandardTypes.StandardMany<StandardTypes.StandardRequirable>): StandardTypes.StandardPlaced {
  return { in: standardVerb('required', things) }
}

export function only(things: StandardTypes.StandardMany<StandardTypes.StandardOnlyable>): StandardTypes.StandardPlaced {
  return { in: standardVerb('only', things) }
}

export function exactly(things: StandardTypes.StandardMany<StandardTypes.StandardExactable>): StandardTypes.StandardPlaced {
  return { in: standardVerb('exactly', things) }
}

export function listed(things: StandardTypes.StandardMany<StandardTypes.StandardListable>): StandardTypes.StandardPlaced {
  return { in: standardVerb('listed', things) }
}

export function allowed(things: StandardTypes.StandardMany<StandardTypes.StandardNoun>): StandardTypes.StandardExcused {
  return standardExcuse('allowed', things)
}

export function optional(things: StandardTypes.StandardMany<StandardTypes.StandardNoun>): StandardTypes.StandardExcused {
  return standardExcuse('optional', things)
}

export function imports(names: StandardTypes.StandardMany<string>): StandardTypes.StandardImports {
  return { kind: 'imports', data: standardNames('imports', names) }
}

export function calls(names: StandardTypes.StandardMany<string>): StandardTypes.StandardCalls {
  const data = standardNames('calls', names)

  return { kind: 'calls', data, in: (file) => ({ kind: 'calls-place', data: { file, kind: 'calls', names: data.names } }) }
}

export function keys(names: StandardTypes.StandardMany<string>): StandardTypes.StandardKeys {
  return { kind: 'keys', data: standardNames('keys', names) }
}

export function exports(names: StandardTypes.StandardMany<string>): StandardTypes.StandardExports {
  const data = standardNames('exports', names)

  return { kind: 'exports', data, in: (file) => ({ kind: 'exports-place', data: { file, kind: 'exports', names: data.names } }) }
}

export function files(names: StandardTypes.StandardMany<string>): StandardTypes.StandardFiles {
  return { kind: 'files', data: standardNames('files', names) }
}

export function syntax(selectors: StandardTypes.StandardMany<string>): StandardTypes.StandardSyntax {
  return { kind: 'syntax', data: standardNames('syntax', selectors) }
}

export function lines(entries: StandardTypes.StandardMany<string | RegExp>): StandardTypes.StandardLines {
  const list = standardList(entries)

  if (list.length === 0) {
    throw new StandardError('lines() takes one line or a non-empty list of lines.')
  }

  return {
    kind: 'lines',
    data: {
      kind: 'lines',
      names: list.flatMap((entry) => (typeof entry === 'string' ? [entry] : [])),
      patterns: list.flatMap((entry) => (typeof entry === 'string' ? [] : [standardPattern(entry)])),
    },
  }
}

function standardJson(data: StandardTypes.StandardNounData): StandardTypes.StandardJson {
  return {
    kind: 'json',
    data,
    is(value) {
      const values = standardList<string | number | boolean | RegExp | StandardTypes.StandardSpecial>(value).map((entry) =>
        entry instanceof RegExp ? standardPattern(entry) : entry,
      )

      return standardJson({ ...data, values })
    },
  }
}

export function json(paths: StandardTypes.StandardMany<string>): StandardTypes.StandardJson {
  return standardJson(standardNames('json', paths))
}

export function rule(id: string, options?: object): StandardTypes.StandardRule {
  const data = standardNames('rule', id)

  if (options !== undefined) {
    data.options = options
  }

  return { kind: 'rule', data }
}

export const sorted: StandardTypes.StandardSorted = { special: 'sorted' }

export const same: StandardTypes.StandardSame = { special: 'same' }
