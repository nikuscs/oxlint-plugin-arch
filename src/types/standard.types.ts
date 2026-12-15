import type { ESTree } from '@oxlint/plugins'

export type StandardMany<T> = T | readonly T[]

export type StandardVerb = 'forbidden' | 'required' | 'only' | 'exactly' | 'listed'

export type StandardLiftVerb = 'allowed' | 'optional'

export type StandardNounKind = 'imports' | 'calls' | 'keys' | 'exports' | 'files' | 'syntax' | 'json' | 'lines' | 'rule'

export interface StandardPattern {
  source: string
  flags: string
}

export interface StandardSpecial {
  special: 'sorted' | 'same'
}

export type StandardValue = string | number | boolean | StandardPattern | StandardSpecial

export type StandardIs = StandardMany<string | number | boolean | RegExp> | StandardSorted | StandardSame

export interface StandardSorted {
  readonly special: 'sorted'
}

export interface StandardSame {
  readonly special: 'same'
}

export interface StandardNounData {
  kind: StandardNounKind
  names: string[]
  patterns: StandardPattern[]
  values?: StandardValue[]
  options?: object
}

export interface StandardPlaceData {
  file: string
  kind?: 'calls' | 'exports'
  names?: string[]
}

export interface StandardExemption {
  kind: StandardNounKind
  names: string[]
  place: string
  values?: StandardValue[]
}

export interface StandardSentenceData {
  verb: StandardVerb
  things: StandardNounData[]
  places: StandardPlaceData[]
  homes: string[]
  scoped: boolean
  when?: string
  fix?: string
  group?: string
}

export interface StandardLiftData {
  verb: StandardLiftVerb
  things: StandardNounData[]
  places: StandardPlaceData[]
  reason: string
}

export interface StandardImports {
  readonly kind: 'imports'
  readonly data: StandardNounData
}

export interface StandardCallsPlace {
  readonly kind: 'calls-place'
  readonly data: StandardPlaceData
}

export interface StandardCalls {
  readonly kind: 'calls'
  readonly data: StandardNounData
  in: (file: string) => StandardCallsPlace
}

export interface StandardKeys {
  readonly kind: 'keys'
  readonly data: StandardNounData
}

export interface StandardExportsPlace {
  readonly kind: 'exports-place'
  readonly data: StandardPlaceData
}

export interface StandardExports {
  readonly kind: 'exports'
  readonly data: StandardNounData
  in: (file: string) => StandardExportsPlace
}

export interface StandardFiles {
  readonly kind: 'files'
  readonly data: StandardNounData
}

export interface StandardSyntax {
  readonly kind: 'syntax'
  readonly data: StandardNounData
}

export interface StandardLines {
  readonly kind: 'lines'
  readonly data: StandardNounData
}

export interface StandardJson {
  readonly kind: 'json'
  readonly data: StandardNounData
  is: (value: StandardIs) => StandardJson
}

export interface StandardRule {
  readonly kind: 'rule'
  readonly data: StandardNounData
}

export type StandardNoun =
  | StandardImports
  | StandardCalls
  | StandardKeys
  | StandardExports
  | StandardFiles
  | StandardSyntax
  | StandardJson
  | StandardLines
  | StandardRule

export type StandardForbiddable = Exclude<StandardNoun, StandardRule>
export type StandardRequirable = Exclude<StandardNoun, StandardImports | StandardSyntax>
export type StandardOnlyable = StandardKeys | StandardExports | StandardFiles | StandardJson
export type StandardExactable = StandardKeys | StandardExports | StandardFiles
export type StandardListable = StandardCalls | StandardFiles

export type StandardPlace = string | StandardCallsPlace | StandardExportsPlace

export interface StandardSentence {
  readonly kind: 'sentence'
  readonly data: StandardSentenceData
  when: (word: string) => StandardSentence
  fix: (text: string) => StandardSentence
}

export interface StandardForbiddenIn extends StandardSentence {
  outside: (homes: StandardMany<string>) => StandardSentence
}

export interface StandardForbidden {
  in: (places: StandardMany<StandardPlace>) => StandardForbiddenIn
  outside: (homes: StandardMany<string>) => StandardSentence
}

export interface StandardPlaced {
  in: (places: StandardMany<StandardPlace>) => StandardSentence
}

export interface StandardLift {
  readonly kind: 'lift'
  readonly data: StandardLiftData
}

export interface StandardExcusedIn {
  because: (reason: string) => StandardLift
}

export interface StandardExcused {
  in: (places: StandardMany<StandardPlace>) => StandardExcusedIn
}

export type StandardStatement = StandardSentence | StandardLift

export type StandardRules = readonly StandardStatement[] | Readonly<Record<string, readonly StandardStatement[]>>

export interface StandardCodeSentence extends StandardSentenceData {
  exemptions: StandardExemption[]
  except: string[]
}

export interface StandardOptions {
  root: string
  sentences: StandardCodeSentence[]
}

export interface StandardCompiled {
  code: StandardCodeSentence[]
  project: StandardCodeSentence[]
  rules: StandardRuleEntry[]
}

export interface StandardRuleEntry {
  id: string
  place: string
  options?: object
  off: boolean
  lift: boolean
}

export type StandardJsonValue = string | number | boolean | null | StandardJsonValue[] | { [key: string]: StandardJsonValue }

export interface StandardJsonEntry {
  path: string[]
  value: StandardJsonValue | undefined
  line: number
}

export interface StandardJsonDocument {
  value: StandardJsonValue
  entries: StandardJsonEntry[]
  duplicates: StandardJsonEntry[]
}

export interface StandardActive {
  sentence: StandardCodeSentence
  place: StandardPlaceData
  captures: Record<string, string>
  rest: string | undefined
  where: string
}

export interface StandardPlaceMatch {
  captures: Record<string, string>
  rest: string | undefined
}

export type StandardHandler = (node: ESTree.Node) => void
