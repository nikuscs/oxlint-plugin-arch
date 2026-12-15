import { standardCode, standardGlob, standardJsonPath, standardPlaceMatch } from '../utils/standard.utils.ts'
import type * as StandardTypes from '../types/standard.types.ts'

class StandardError extends Error {}

const standardPairs: Record<StandardTypes.StandardVerb, StandardTypes.StandardNounKind[]> = {
  forbidden: ['imports', 'calls', 'keys', 'exports', 'files', 'syntax', 'json', 'lines'],
  required: ['calls', 'keys', 'exports', 'files', 'json', 'lines', 'rule'],
  only: ['keys', 'exports', 'files', 'json'],
  exactly: ['keys', 'exports', 'files'],
  listed: ['calls', 'files'],
}

const standardHomed: StandardTypes.StandardNounKind[] = ['imports', 'calls', 'exports', 'files', 'syntax']

const standardLifted: Record<StandardTypes.StandardLiftVerb, StandardTypes.StandardVerb[]> = {
  allowed: ['forbidden', 'only', 'exactly'],
  optional: ['required', 'listed', 'exactly'],
}

function standardSay(verb: string, data: { things: StandardTypes.StandardNounData[], places: StandardTypes.StandardPlaceData[] }): string {
  const things = data.things
    .map((thing) => `${thing.kind}(${[...thing.names, ...thing.patterns.map((pattern) => `/${pattern.source}/`)].join(', ')})`)
    .join(', ')

  return `${verb}(${things}).in(${data.places.map((place) => place.file).join(', ')})`
}

function standardPlaceKinds(kind: StandardTypes.StandardNounKind, verb: StandardTypes.StandardVerb): (StandardTypes.StandardPlaceData['kind'])[] {
  if (kind === 'keys') {
    return ['calls']
  }

  if (kind === 'calls' && verb === 'required') {
    return [undefined, 'exports']
  }

  return [undefined]
}

function standardCheck(sentence: StandardTypes.StandardSentenceData): void {
  for (const thing of sentence.things) {
    if (!standardPairs[sentence.verb].includes(thing.kind)) {
      throw new StandardError(`${standardSay(sentence.verb, sentence)}: ${sentence.verb} takes no ${thing.kind}().`)
    }

    if (sentence.homes.length > 0 && !standardHomed.includes(thing.kind)) {
      throw new StandardError(`${standardSay(sentence.verb, sentence)}: .outside() takes no ${thing.kind}().`)
    }

    for (const place of sentence.places) {
      if (!standardPlaceKinds(thing.kind, sentence.verb).includes(place.kind)) {
        throw new StandardError(`${standardSay(sentence.verb, sentence)}: ${thing.kind}() takes ${thing.kind === 'keys' ? 'calls(…).in(file)' : 'a file or folder'} as its place.`)
      }
    }
  }
}

function standardWithin(place: StandardTypes.StandardPlaceData, scope: StandardTypes.StandardPlaceData): boolean {
  const named = scope.names === undefined || place.names === undefined || place.names.some((name) => scope.names?.includes(name))

  return place.kind === scope.kind && named && (scope.file === place.file || standardPlaceMatch(scope.file, place.file.replace(/\/$/, '')) !== null)
}

function standardThingMatches(lift: StandardTypes.StandardNounData, thing: StandardTypes.StandardNounData, verb: StandardTypes.StandardVerb): boolean {
  if (lift.kind !== thing.kind) {
    return false
  }

  if (verb === 'only' || verb === 'exactly') {
    return lift.kind !== 'json' || lift.names.every((name) => thing.names.some((path) => standardJsonPath(name).length === standardJsonPath(path).length))
  }

  if (lift.kind === 'rule') {
    return lift.names[0] === thing.names[0]
  }

  return lift.names.some((name) => thing.names.includes(name)) || lift.patterns.some((pattern) => thing.patterns.some((own) => own.source === pattern.source))
}

function standardAnywhere(sentence: StandardTypes.StandardCodeSentence): boolean {
  return sentence.verb === 'listed' && sentence.things[0].kind === 'calls'
}

function standardFlatten(rules: StandardTypes.StandardRules | undefined): { statement: StandardTypes.StandardStatement, group?: string }[] {
  if (rules === undefined) {
    return []
  }

  if (Array.isArray(rules)) {
    // SAFETY: Array.isArray narrows to `any[]`; the only array member of StandardRules is readonly StandardStatement[].
    return (rules as readonly StandardTypes.StandardStatement[]).map((statement) => ({ statement }))
  }

  // SAFETY: the array case returned above, so rules is the record of statement lists keyed by group.
  const groups = rules as Readonly<Record<string, readonly StandardTypes.StandardStatement[]>>

  return Object.entries(groups).flatMap(([group, statements]) => statements.map((statement) => ({ statement, group })))
}

function standardSide(sentence: StandardTypes.StandardSentenceData, kind: StandardTypes.StandardNounKind): ('code' | 'project')[] {
  if (kind === 'json' || kind === 'lines') {
    return ['project']
  }

  if (kind !== 'files') {
    return ['code']
  }

  if (sentence.verb === 'listed') {
    return sentence.places.every((place) => standardCode.test(place.file)) ? ['code'] : ['project']
  }

  const sides: Record<StandardTypes.StandardVerb, ('code' | 'project')[]> = {
    forbidden: ['code'],
    required: ['project'],
    only: ['code'],
    exactly: ['code', 'project'],
    listed: [],
  }

  return sides[sentence.verb]
}

export function standardCompile(rules: StandardTypes.StandardRules | undefined, stack: readonly string[] = []): StandardTypes.StandardCompiled {
  const words = new Set(stack)
  const statements = standardFlatten(rules)
  const sentences: StandardTypes.StandardCodeSentence[] = []
  const entries: StandardTypes.StandardRuleEntry[] = []

  for (const { statement, group } of statements) {
    if (statement.kind !== 'sentence') {
      continue
    }

    standardCheck(statement.data)

    if (statement.data.when !== undefined && !words.has(statement.data.when)) {
      continue
    }

    for (const thing of statement.data.things) {
      if (thing.kind === 'rule') {
        entries.push(...statement.data.places.map((place) => ({ id: thing.names[0], place: place.file, options: thing.options, off: false, lift: false })))
        continue
      }

      const sentence: StandardTypes.StandardCodeSentence = {
        ...statement.data,
        things: [thing],
        exemptions: [],
        except: [],
      }

      if (group !== undefined) {
        sentence.group = group
      }

      sentences.push(sentence)
    }
  }

  const homed = sentences.filter((sentence) => sentence.verb === 'forbidden' && !sentence.scoped && sentence.things[0].kind === 'imports')
  const exact = homed.flatMap((sentence) => sentence.things[0].names.filter((name) => !/[*?{[!]/.test(name)).map((name) => ({ name, sentence })))

  for (const { name, sentence } of exact) {
    const twin = exact.find((other) => other.name === name && other.sentence !== sentence && other.sentence.homes.join() !== sentence.homes.join())

    if (twin) {
      throw new StandardError(`imports('${name}') has two homes: ${sentence.homes.join(', ')} and ${twin.sentence.homes.join(', ')}.`)
    }

    for (const other of homed) {
      if (other !== sentence && other.things[0].names.some((pattern) => pattern !== name && standardGlob(pattern).test(name))) {
        other.except.push(name)
      }
    }
  }

  for (const { statement } of statements) {
    if (statement.kind !== 'lift') {
      continue
    }

    const lift = statement.data

    for (const thing of lift.things) {
      for (const place of lift.places) {
        if (thing.kind === 'rule') {
          entries.push({
            id: thing.names[0],
            place: place.file,
            options: thing.options,
            off: lift.verb === 'allowed' && thing.options === undefined,
            lift: true,
          })
          continue
        }

        const lifted = sentences.filter((sentence) =>
          standardLifted[lift.verb].includes(sentence.verb)
          && standardThingMatches(thing, sentence.things[0], sentence.verb)
          && (sentence.places.some((scope) => standardWithin(place, scope)) || ((!sentence.scoped || standardAnywhere(sentence)) && place.kind === undefined)),
        )

        if (lifted.length === 0) {
          throw new StandardError(`${standardSay(lift.verb, { things: [thing], places: [place] })}.because('${lift.reason}') lifts nothing.`)
        }

        for (const sentence of lifted) {
          const exemption: StandardTypes.StandardExemption = {
            kind: thing.kind,
            names: thing.names,
            place: place.file,
          }

          if (thing.values !== undefined) {
            exemption.values = thing.values
          }

          sentence.exemptions.push(exemption)
        }
      }
    }
  }

  return {
    code: sentences.filter((sentence) => standardSide(sentence, sentence.things[0].kind).includes('code')),
    project: sentences.filter((sentence) => standardSide(sentence, sentence.things[0].kind).includes('project')),
    rules: entries,
  }
}
