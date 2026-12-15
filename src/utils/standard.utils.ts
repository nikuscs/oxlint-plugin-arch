import { existsSync, globSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, posix, relative } from 'node:path'
import { optionsGlob } from './options.utils.ts'
import type * as StandardTypes from '../types/standard.types.ts'

const standardTexts = new Map<string, { time: number, text: string | undefined }>()

export const standardCode = /\.(?:[cm]?[jt]sx?)$/

export function standardFill(text: string, captures: Record<string, string>): string {
  return text.replaceAll(/\{([A-Za-z]\w*)\}/g, (placeholder, name: string) => captures[name] ?? placeholder)
}

function standardGlobSource(pattern: string): string {
  const names: string[] = []

  const marked = pattern.replaceAll(/\{([A-Za-z]\w*)\}/g, (_, name: string) => {
    names.push(name)

    return `\uE000${names.length - 1}\uE001`
  })

  const seen = new Set<string>()

  return optionsGlob(marked)
    .source.slice(1, -1)
    .replaceAll(/\uE000(\d+)\uE001/g, (_, index: string) => {
      const name = names[Number(index)]
      const again = seen.has(name)

      seen.add(name)

      return again ? `\\k<${name}>` : `(?<${name}>[^/]+)`
    })
}

export function standardGlob(pattern: string): RegExp {
  return new RegExp(`^${standardGlobSource(pattern)}$`)
}

export function standardPlaceMatch(place: string, path: string): StandardTypes.StandardPlaceMatch | null {
  if (place === '.' || place === '**') {
    return { captures: {}, rest: path }
  }

  const source = standardGlobSource(place.replace(/\/$/, ''))
  const file = new RegExp(`^${source}$`).exec(path)

  if (file) {
    return { captures: { ...file.groups }, rest: undefined }
  }

  const folder = new RegExp(`^${source}/(?<rest>.+)$`).exec(path)

  if (!folder?.groups) {
    return null
  }

  const { rest, ...captures } = folder.groups

  return { captures, rest }
}

export function standardRead(path: string): string | undefined {
  let time: number

  try {
    time = statSync(path).mtimeMs
  } catch {
    return undefined
  }

  const cached = standardTexts.get(path)

  if (cached?.time === time) {
    return cached.text
  }

  const text = readFileSync(path, 'utf8')

  standardTexts.set(path, { time, text })

  return text
}

export function standardFiles(root: string, pattern: string): string[] {
  if (!/[*?{[]/.test(pattern)) {
    return existsSync(join(root, pattern)) ? [pattern] : []
  }

  return globSync(pattern, { cwd: root, exclude: (name) => posix.basename(name) === 'node_modules' })
    .map((path) => path.replaceAll('\\', '/'))
    .toSorted()
}

export function standardNamed(text: string, file: string, list: string, pattern: string): boolean {
  const fixed = pattern.split('/').findIndex((segment) => /[*?{[!]/.test(segment))
  const base = fixed === -1 ? posix.dirname(pattern) : pattern.split('/').slice(0, fixed).join('/')
  const paths = [relative(dirname(list), file).replaceAll('\\', '/'), posix.relative(base, file)]

  const entries = paths
    .flatMap((path) => [path, path.replace(/\.[^./]+$/, '')])
    .map((entry) => entry.replaceAll(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|')

  return new RegExp(`['"\`](?:\\./|[^'"\`\\s]*/)?(?:${entries})['"\`]`).test(text)
}

export function standardPatternTest(pattern: StandardTypes.StandardPattern, text: string): boolean {
  return new RegExp(pattern.source, pattern.flags).test(text)
}

export function standardValueMatches(value: unknown, expected: StandardTypes.StandardValue): boolean {
  if (typeof expected === 'object' && 'source' in expected) {
    return typeof value === 'string' && standardPatternTest(expected, value)
  }

  return value === expected
}

export function standardValueLabel(value: unknown): string {
  if (typeof value === 'object' && value !== null && 'source' in value) {
    return `/${String(value.source)}/`
  }

  if (typeof value === 'object' && value !== null && 'special' in value) {
    return String(value.special)
  }

  return JSON.stringify(value)
}

export function standardJsonPath(path: string): string[] {
  const segments: string[] = []
  let current = ''

  for (let index = 0; index < path.length; index += 1) {
    const char = path[index]

    if (char === '[') {
      const end = path.indexOf(']', index)

      if (current !== '') {
        segments.push(current)
      }

      segments.push(path.slice(index + 1, end))
      current = ''
      index = end
      continue
    }

    if (char === '.') {
      if (current !== '') {
        segments.push(current)
      }

      current = ''
      continue
    }

    current += char
  }

  return current === '' ? segments : [...segments, current]
}

function standardJsonSegment(segment: string, index: number): string {
  if (/[.[\]]/.test(segment) || segment.includes('/')) {
    return `[${segment}]`
  }

  return index === 0 ? segment : `.${segment}`
}

export function standardJsonLabel(path: readonly string[]): string {
  return path.map((segment, index) => standardJsonSegment(segment, index)).join('').replaceAll('.[', '[')
}

export function standardJsonSelect(document: StandardTypes.StandardJsonDocument, path: string): StandardTypes.StandardJsonEntry[] {
  const segments = standardJsonPath(path).map((segment) => new RegExp(`^${segment.split('*').map((part) => part.replaceAll(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`))

  return document.entries.filter((entry) => entry.path.length === segments.length && segments.every((segment, index) => segment.test(entry.path[index])))
}

class StandardJsonReader {
  index = 0
  line = 1
  entries: StandardTypes.StandardJsonEntry[] = []
  duplicates: StandardTypes.StandardJsonEntry[] = []

  constructor(readonly text: string) {}

  space() {
    while (this.index < this.text.length) {
      const char = this.text[this.index]
      const next = this.text[this.index + 1]

      if (char === '\n') {
        this.line += 1
        this.index += 1
      } else if (/\s/.test(char)) {
        this.index += 1
      } else if (char === '/' && next === '/') {
        while (this.index < this.text.length && this.text[this.index] !== '\n') {
          this.index += 1
        }
      } else if (char === '/' && next === '*') {
        const end = this.text.indexOf('*/', this.index + 2)
        const stop = end === -1 ? this.text.length : end + 2

        this.line += this.text.slice(this.index, stop).split('\n').length - 1
        this.index = stop
      } else {
        return
      }
    }
  }

  string(): string {
    let value = ''

    this.index += 1

    while (this.index < this.text.length && this.text[this.index] !== '"') {
      if (this.text[this.index] === '\\') {
        value += JSON.parse(`"${this.text.slice(this.index, this.text[this.index + 1] === 'u' ? this.index + 6 : this.index + 2)}"`)
        this.index += this.text[this.index + 1] === 'u' ? 6 : 2
      } else {
        value += this.text[this.index]
        this.index += 1
      }
    }

    this.index += 1

    return value
  }

  value(path: string[]): StandardTypes.StandardJsonValue {
    this.space()

    const line = this.line
    const char = this.text[this.index]
    let value: StandardTypes.StandardJsonValue

    if (char === '{') {
      const object: Record<string, StandardTypes.StandardJsonValue> = {}

      this.index += 1
      this.space()

      while (this.index < this.text.length && this.text[this.index] !== '}') {
        const keyLine = this.line
        const key = this.string()

        this.space()
        this.index += 1

        if (Object.hasOwn(object, key)) {
          this.duplicates.push({
            path: [...path, key],
            value: undefined,
            line: keyLine,
          })
        }

        object[key] = this.value([...path, key])
        this.space()

        if (this.text[this.index] === ',') {
          this.index += 1
          this.space()
        }
      }

      this.index += 1
      value = object
    } else if (char === '[') {
      const array: StandardTypes.StandardJsonValue[] = []

      this.index += 1
      this.space()

      while (this.index < this.text.length && this.text[this.index] !== ']') {
        array.push(this.value([...path, String(array.length)]))
        this.space()

        if (this.text[this.index] === ',') {
          this.index += 1
          this.space()
        }
      }

      this.index += 1
      value = array
    } else if (char === '"') {
      value = this.string()
    } else {
      const raw = /^(?:true|false|null|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(this.text.slice(this.index))?.[0]

      if (raw === undefined) {
        throw new SyntaxError(`Unexpected character at line ${this.line}`)
      }

      this.index += raw.length
      value = JSON.parse(raw)
    }

    if (path.length > 0) {
      this.entries.push({
        path,
        value,
        line,
      })
    }

    return value
  }
}

export function standardJsonParse(text: string): StandardTypes.StandardJsonDocument | undefined {
  const reader = new StandardJsonReader(text)

  try {
    const value = reader.value([])

    return { value, entries: reader.entries.toSorted((left, right) => left.line - right.line), duplicates: reader.duplicates }
  } catch {
    return undefined
  }
}

export function standardPlaceLabel(place: StandardTypes.StandardPlaceData): string {
  return place.kind === undefined ? place.file : `${place.kind}(${place.names?.join(', ')}) in ${place.file}`
}

export function standardReport(fix: string | undefined, group: string | undefined): string {
  return `${fix ? ` ${fix}` : ''}${group ? ` [${group}]` : ''}`
}
