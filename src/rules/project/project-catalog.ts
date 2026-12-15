import { defineRule } from '@oxlint/plugins'
import { globSync, readFileSync } from 'node:fs'
import { join, posix } from 'node:path'
import { optionsAll } from '../../utils/options.utils.ts'
import type * as ProjectTypes from '../../types/project.types.ts'

function projectCatalogRead(root: string, path: string): ProjectTypes.ProjectCatalogManifest | undefined {
  try {
    const text = readFileSync(join(root, path), 'utf8')
    const json = JSON.parse(text)

    return {
      path,
      text,
      json,
      sections: json,
    }
  } catch {
    return undefined
  }
}

function projectCatalogLine(text: string, section: string, name: string): number {
  const start = Math.max(text.indexOf(`"${section}"`), 0)
  const index = text.indexOf(`"${name}"`, start)

  return index === -1 ? 1 : text.slice(0, index).split('\n').length
}

function projectCatalogProblems({ root, file, sections = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'] }: ProjectTypes.ProjectCatalogOptions): ProjectTypes.ProjectProblem[] {
  const rootManifest = projectCatalogRead(root, file)

  if (!rootManifest) {
    return []
  }

  const folder = posix.dirname(file)
  const { workspaces = [] } = rootManifest.json
  const nested = Array.isArray(workspaces) ? {} : workspaces
  const globs = Array.isArray(workspaces) ? workspaces : (workspaces.packages ?? [])
  const include = globs.filter((glob) => !glob.startsWith('!')).map((glob) => posix.join(folder, glob, 'package.json'))
  const exclude = globs.filter((glob) => glob.startsWith('!')).map((glob) => posix.join(folder, glob.slice(1), 'package.json'))
  const manifests = [rootManifest, ...globSync(include, { cwd: root, exclude }).toSorted().flatMap((path) => projectCatalogRead(root, path) ?? [])]
  const packages = new Set(manifests.map(({ json }) => json.name))
  const catalogs = new Map<string, ProjectTypes.ProjectCatalogVersions>([['', { ...nested.catalog, ...rootManifest.json.catalog }]])
  const used = new Set<string>()
  const problems: ProjectTypes.ProjectProblem[] = []

  for (const [name, entries = {}] of Object.entries({ ...nested.catalogs, ...rootManifest.json.catalogs })) {
    catalogs.set(name, entries)
  }

  for (const { path, text, sections: manifestSections } of manifests) {
    const seen = new Map<string, string>()

    for (const section of sections) {
      for (const [name, version] of Object.entries(manifestSections[section] ?? {})) {
        const at = `${path}:${projectCatalogLine(text, section, name)}`
        const first = seen.get(name)

        seen.set(name, first ?? section)

        if (first !== undefined) {
          problems.push({ messageId: 'sections', data: { at, name, first, section } })
        }

        if (typeof version === 'string' && version.startsWith('catalog:')) {
          const catalog = version.slice('catalog:'.length).replace(/^default$/, '')

          used.add(`${catalog}\u0000${name}`)

          if (catalogs.get(catalog)?.[name] === undefined) {
            problems.push({ messageId: 'missing', data: { at, name, catalog: catalog === '' ? 'catalog' : `catalog "${catalog}"`, file } })
          }
        } else if (typeof version === 'string' && version.startsWith('workspace:') && !packages.has(name)) {
          problems.push({ messageId: 'workspace', data: { at, name, version } })
        }
      }
    }
  }

  for (const [catalog, entries] of catalogs) {
    for (const name of Object.keys(entries).filter((entry) => !used.has(`${catalog}\u0000${entry}`))) {
      problems.push({
        messageId: 'unused',
        data: {
          at: `${file}:${projectCatalogLine(rootManifest.text, catalog === '' ? 'catalog' : catalog, name)}`,
          name,
          version: catalog === '' ? 'catalog:' : `catalog:${catalog}`,
        },
      })
    }
  }

  return problems
}

export const projectCatalog = defineRule({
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
          sections: { type: 'array', items: { type: 'string', minLength: 1 }, minItems: 1 },
        },
        required: ['root', 'file'],
      },
    },
    messages: {
      missing: '{{at}} "{{name}}" uses catalog: but the {{catalog}} in {{file}} has no "{{name}}" entry; add "{{name}}": "<version>" to it.',
      unused: '{{at}} the catalog entry "{{name}}" is used by no manifest; delete it or write "{{name}}": "{{version}}" where it is needed.',
      sections: '{{at}} "{{name}}" sits in both {{first}} and {{section}}; keep it in one of them.',
      workspace: '{{at}} "{{name}}": "{{version}}" names no workspace package; fix the name or use a catalog: or pinned version.',
    },
  },
  createOnce(context) {
    return {
      Program() {
        for (const { messageId, data } of optionsAll<ProjectTypes.ProjectCatalogOptions>(context).flatMap(projectCatalogProblems)) {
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
