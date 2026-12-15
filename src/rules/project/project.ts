import { defineRule } from '@oxlint/plugins'
import { join } from 'node:path'
import { optionsFirst } from '../../utils/options.utils.ts'
import {
  standardCode,
  standardFiles,
  standardJsonLabel,
  standardJsonParse,
  standardJsonPath,
  standardJsonSelect,
  standardPatternTest,
  standardPlaceMatch,
  standardRead,
  standardReport,
  standardValueLabel,
  standardValueMatches,
} from '../../utils/standard.utils.ts'
import type * as StandardTypes from '../../types/standard.types.ts'

function projectLifted(sentence: StandardTypes.StandardCodeSentence, file: string): StandardTypes.StandardExemption[] {
  return sentence.exemptions.filter((exemption) => standardPlaceMatch(exemption.place, file) !== null)
}

function projectNamed(text: string, file: string, list: string): boolean {
  const folder = list.includes('/') ? list.slice(0, list.lastIndexOf('/')) : ''
  const from = folder !== '' && file.startsWith(`${folder}/`) ? file.slice(folder.length + 1) : file
  const bare = from.replace(/\.[^./]+$/, '')

  return [from, `./${from}`, bare, `./${bare}`].some((entry) => text.includes(`"${entry}"`) || text.includes(`'${entry}'`) || text.includes(`\`${entry}\``))
}

function projectFiles(root: string, sentence: StandardTypes.StandardCodeSentence, say: (text: string) => void): void {
  const thing = sentence.things[0]
  const end = standardReport(sentence.fix, sentence.group)

  for (const place of sentence.places) {
    const lifted = projectLifted(sentence, place.file).flatMap((exemption) => exemption.names)

    for (const name of thing.names.filter((entry) => !lifted.includes(entry))) {
      const found = standardFiles(root, place.file === '.' ? name : `${place.file}/${name}`)

      if (sentence.verb === 'forbidden') {
        for (const file of found.filter((entry) => !standardCode.test(entry))) {
          say(`${file} is forbidden in ${place.file}.${end}`)
        }
      } else if (sentence.verb === 'listed') {
        const text = standardRead(join(root, place.file))

        for (const file of standardFiles(root, name)) {
          if (text !== undefined && !projectNamed(text, file, place.file)) {
            say(`${place.file} must list ${file}.${end}`)
          }
        }
      } else if (found.length === 0) {
        say(`${place.file} must have the file ${name}.${end}`)
      }
    }
  }
}

function projectJsonEntry(sentence: StandardTypes.StandardCodeSentence, file: string, entry: StandardTypes.StandardJsonEntry): boolean {
  return projectLifted(sentence, file).some((exemption) =>
    exemption.names.some((name) => standardJsonPath(name).join('\u0000') === entry.path.join('\u0000'))
    && (exemption.values === undefined || exemption.values.some((value) => standardValueMatches(entry.value, value))),
  )
}

function projectJson(root: string, sentence: StandardTypes.StandardCodeSentence, say: (text: string) => void): void {
  const thing = sentence.things[0]
  const end = standardReport(sentence.fix, sentence.group)
  const values = thing.values ?? []
  const plain = values.filter((value) => typeof value !== 'object' || !('special' in value))
  const special = values.find((value) => typeof value === 'object' && 'special' in value)
  const allowed = plain.map(standardValueLabel).join(' or ')

  for (const file of sentence.places.flatMap((place) => standardFiles(root, place.file))) {
    const text = standardRead(join(root, file))
    const document = text === undefined ? undefined : standardJsonParse(text)

    if (text !== undefined && !document) {
      say(`${file}:1 is not valid JSON.${end}`)
    }

    if (!document) {
      continue
    }

    for (const duplicate of document.duplicates) {
      say(`${file}:${duplicate.line} ${standardJsonLabel(duplicate.path)} is written twice.`)
    }

    for (const path of thing.names) {
      const entries = standardJsonSelect(document, path).filter((entry) => !projectJsonEntry(sentence, file, entry))
      const matches = (entry: StandardTypes.StandardJsonEntry) => plain.length === 0 || plain.some((value) => standardValueMatches(entry.value, value))

      if (sentence.verb === 'forbidden') {
        for (const entry of entries.filter(matches)) {
          say(`${file}:${entry.line} ${standardJsonLabel(entry.path)} is ${JSON.stringify(entry.value)}: it is forbidden here.${end}`)
        }
      } else if (sentence.verb === 'only') {
        for (const entry of entries.filter((item) => !matches(item))) {
          say(`${file}:${entry.line} ${standardJsonLabel(entry.path)} is ${JSON.stringify(entry.value)}: only ${allowed} here.${end}`)
        }
      } else if (special && typeof special === 'object' && 'special' in special) {
        for (const entry of entries) {
          const keys = special.special === 'sorted' && entry.value && typeof entry.value === 'object' && !Array.isArray(entry.value) ? Object.keys(entry.value) : []
          const order = keys.toSorted()
          const first = keys.findIndex((key, index) => key !== order[index])

          if (first !== -1) {
            say(`${file}:${entry.line} ${standardJsonLabel(entry.path)} is not sorted: ${order[first]} goes before ${keys[first]}.${end}`)
          }
        }

        const distinct = new Set(entries.map((entry) => JSON.stringify(entry.value)))

        if (special.special === 'same' && distinct.size > 1) {
          say(`${file}:${entries[0].line} ${path} differ (${[...distinct].join(', ')}): make them the same.${end}`)
        }
      } else if (projectLifted(sentence, file).some((exemption) => exemption.names.includes(path))) {
        continue
      } else if (entries.length === 0) {
        say(`${file}:1 must have ${path}${allowed ? ` set to ${allowed}` : ''}.${end}`)
      } else if (
        !entries.some(
          (entry) => matches(entry) || (Array.isArray(entry.value) && entry.value.some((item) => plain.some((value) => standardValueMatches(item, value)))),
        )
      ) {
        say(`${file}:${entries[0].line} ${path} is ${JSON.stringify(entries[0].value)}: write ${allowed}.${end}`)
      }
    }
  }
}

function projectLines(root: string, sentence: StandardTypes.StandardCodeSentence, say: (text: string) => void): void {
  const thing = sentence.things[0]
  const end = standardReport(sentence.fix, sentence.group)

  const wanted = [
    ...thing.names.map((name) => ({ label: name, test: (line: string) => line.trim() === name })),
    ...thing.patterns.map((pattern) => ({ label: `/${pattern.source}/`, test: (line: string) => standardPatternTest(pattern, line) })),
  ]

  for (const file of sentence.places.flatMap((place) => standardFiles(root, place.file))) {
    const text = standardRead(join(root, file))
    const lifted = projectLifted(sentence, file).flatMap((exemption) => [...exemption.names, ...(exemption.values ?? []).map(standardValueLabel)])

    if (text === undefined) {
      continue
    }

    const found = text.split(/\r?\n/)

    for (const entry of wanted.filter((item) => !lifted.includes(item.label))) {
      const index = found.findIndex(entry.test)

      if (sentence.verb === 'forbidden') {
        found.forEach((line, at) => entry.test(line) && say(`${file}:${at + 1} ${line.trim()} is forbidden here.${end}`))
      } else if (index === -1) {
        say(`${file}:1 must have the line ${entry.label}.${end}`)
      }
    }
  }
}

export const project = defineRule({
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
    messages: { project: '{{message}}' },
  },
  createOnce(context) {
    return {
      Program() {
        const options = optionsFirst<Partial<StandardTypes.StandardOptions>>(context, {})
        const root = options.root ?? context.cwd
        const said = new Set<string>()

        const say = (message: string) => {
          if (said.has(message)) {
            return
          }

          said.add(message)
          context.report({
            loc: { start: { line: 1, column: 0 }, end: { line: 1, column: 0 } },
            messageId: 'project',
            data: { message },
          })
        }

        for (const sentence of options.sentences ?? []) {
          const kind = sentence.things[0].kind

          if (kind === 'files') {
            projectFiles(root, sentence, say)
          } else if (kind === 'json') {
            projectJson(root, sentence, say)
          } else if (kind === 'lines') {
            projectLines(root, sentence, say)
          }
        }
      },
    }
  },
})
