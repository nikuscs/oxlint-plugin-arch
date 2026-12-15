import { existsSync, globSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, matchesGlob, posix } from 'node:path'
import { standardCompile } from '../standard/standard-compile.ts'
import { standardPlaceMatch } from '../utils/standard.utils.ts'
import { backendGroup } from './groups/backend.ts'
import { basicsGroup } from './groups/basics.ts'
import { commentsGroup } from './groups/comments.ts'
import { consoleGroup } from './groups/console.ts'
import { denyGroup } from './groups/deny.ts'
import { effectGroup } from './groups/effect.ts'
import { expoGroup } from './groups/expo.ts'
import { externalsGroup } from './groups/externals.ts'
import { formsGroup } from './groups/forms.ts'
import { importsGroup } from './groups/imports.ts'
import { layoutGroup } from './groups/layout.ts'
import { limitsGroup } from './groups/limits.ts'
import { namingGroup } from './groups/naming.ts'
import { nextGroup } from './groups/next.ts'
import { orpcGroup } from './groups/orpc.ts'
import { reactGroup } from './groups/react.ts'
import { schemasGroup } from './groups/schemas.ts'
import { shadcnGroup } from './groups/shadcn.ts'
import { sqlGroup } from './groups/sql.ts'
import { styleGroup } from './groups/style.ts'
import { tailwindGroup } from './groups/tailwind.ts'
import { tanstackGroup } from './groups/tanstack.ts'
import { testsGroup } from './groups/tests.ts'
import { topGroup } from './groups/top.ts'
import { typesGroup } from './groups/types.ts'
import { presetProject } from './preset-folders.ts'
import { presetRecipes, presetTemplates } from './preset-recipes.ts'
import { presetCommonRules, presetExtensions, presetExternals, presetGroupOrder } from './preset.constants.ts'
import { presetEffectPackages, presetEffectStyle, PresetError, presetGlobEscape, presetIntersect, presetSeverity } from './preset.utils.ts'
import type * as PresetTypes from '../types/preset.types.ts'
import type { OxlintConfig, OxlintOverride } from 'oxlint'

export type {
  PresetConfig,
  PresetFragment,
  PresetFolder,
  PresetFolders,
  PresetGroups,
  PresetGroupName,
  PresetRecipe,
  PresetLevel,
  PresetSwitch,
  PresetLayoutMode,
  PresetLayoutOptions,
  PresetLimitsOptions,
  PresetStyleOptions,
  PresetBasicsOptions,
  PresetNamingOptions,
  PresetCommentsOptions,
  PresetTypesOptions,
  PresetImportsOptions,
  PresetTestsOptions,
  PresetMockingOptions,
  PresetMockingApi,
  PresetMockingException,
  PresetMockingPreset,
  PresetReactOptions,
  PresetFrameworkOptions,
  PresetExpoOptions,
  PresetTailwindOptions,
  PresetShadcnOptions,
  PresetBackendOptions,
  PresetOrpcOptions,
  PresetDenyOptions,
  PresetRegistryOptions,
  PresetOperations,
} from '../types/preset.types.ts'

export { PresetError }

export const recipes = presetRecipes
export const templates = presetTemplates
export const externals = presetExternals

const require = createRequire(import.meta.url)

function presetOptional(name: string, group: string): string {
  try {
    return require.resolve(name)
  } catch {
    throw new PresetError(`The ${group} group needs ${name}: bun add -d ${name}`)
  }
}

const presetBuilders: PresetTypes.PresetBuilders = {
  style: styleGroup,
  imports: importsGroup,
  types: typesGroup,
  layout: layoutGroup,
  naming: namingGroup,
  comments: commentsGroup,
  basics: basicsGroup,
  console: consoleGroup,
  tests: testsGroup,
  schemas: schemasGroup,
  sql: sqlGroup,
  orpc: orpcGroup,
  effect: effectGroup,
  react: reactGroup,
  forms: formsGroup,
  tanstack: tanstackGroup,
  next: nextGroup,
  expo: expoGroup,
  backend: backendGroup,
  tailwind: tailwindGroup,
  shadcn: shadcnGroup,
  limits: limitsGroup,
  deny: denyGroup,
  top: topGroup,
  externals: externalsGroup,
}

function presetLevel(scope: PresetTypes.PresetScope): PresetTypes.PresetLevel {
  for (let current: PresetTypes.PresetScope | null = scope; current; current = current.parent) {
    if (current.folder.severity) {
      return current.folder.severity
    }
  }

  return 'error'
}

function presetSettings<K extends PresetTypes.PresetGroupName>(scope: PresetTypes.PresetScope, name: K): PresetTypes.PresetGroupSettings<K> | null {
  const settings: PresetTypes.PresetEffective[K] = scope.effective[name]

  if (name !== 'console') {
    return settings ?? null
  }

  // SAFETY: the console group has no options; its builder only reads the level.
  return settings ? null : ({ level: presetLevel(scope) } as PresetTypes.PresetGroupSettings<K>)
}

function presetKeyFiles(
  fileKey: PresetTypes.PresetFileKey,
  scope: PresetTypes.PresetScope,
  globs: string[],
  expand: (fileKey: PresetTypes.PresetFileKey) => string[],
): string[] {
  const scoped = globs.flatMap((glob) => presetIntersect(glob, scope.key))

  const within = (glob: string) => {
    const prefix = glob.slice(0, -`**/${presetExtensions}`.length).replace(/\/$/, '')

    return glob.endsWith(`**/${presetExtensions}`)
      && !/[*?{[]/.test(prefix)
      && (prefix === '' || fileKey.pattern.startsWith(`${prefix}/`))
      && /\.(?:ts|tsx|mts|cts)$/.test(fileKey.pattern)
  }

  return scoped.some(within)
    ? presetIntersect(fileKey.pattern, scope.key)
    : expand(fileKey).filter((path) => scoped.some((glob) => matchesGlob(path, glob))).map(presetGlobEscape)
}

function presetEmit<K extends PresetTypes.PresetGroupName>(
  project: PresetTypes.PresetProject,
  name: K,
  builder: PresetTypes.PresetBuilder<K>,
  expand: (fileKey: PresetTypes.PresetFileKey) => string[],
): OxlintOverride[] {
  const key = (scope: PresetTypes.PresetScope) => JSON.stringify(presetSettings(scope, name))
  const breaks = project.scopes.filter((scope) => scope.parent === null || key(scope) !== key(scope.parent))

  const region = (scope: PresetTypes.PresetScope | null) => {
    let current = scope

    while (current && !breaks.includes(current)) {
      current = current.parent
    }

    return current
  }

  const keyed = project.fileKeys.flatMap((fileKey) =>
    fileKey.scopes
      .filter((scope) => scope.parent && key(scope) !== key(scope.parent))
      .map((scope) => ({ owner: region(scope.parent), fileKey, scope })),
  )

  return breaks.flatMap((owner) => {
    const settings = presetSettings(owner, name)

    if (!settings) {
      return []
    }

    const nested = breaks.filter((scope) => scope !== owner && region(scope.parent) === owner).map((scope) => `${scope.key}/**`)
    const owned = keyed.filter((entry) => entry.owner === owner)

    return builder(project, settings, owner).flatMap((override) => {
      const files = override.files.flatMap((glob) => presetIntersect(glob, owner.key))

      if (files.length === 0 || !override.rules) {
        return []
      }

      const replaced = owned.flatMap((entry) => presetKeyFiles(entry.fileKey, entry.scope, override.files, expand))

      return [
        {
          ...override,
          files,
          excludeFiles: [...(override.excludeFiles ?? []), ...nested, ...replaced],
          rules: presetSeverity(override.rules, settings.level),
        },
      ]
    })
  })
}

function presetFileBroader<K extends PresetTypes.PresetGroupName>(
  project: PresetTypes.PresetProject,
  fileKey: PresetTypes.PresetFileKey,
  scope: PresetTypes.PresetScope,
  name: K,
  expand: (fileKey: PresetTypes.PresetFileKey) => string[],
): PresetTypes.PresetGroupSettings<K> | null {
  const paths = expand(fileKey)

  for (const other of project.fileKeys) {
    const same = other === fileKey ? undefined : other.scopes.find((candidate) => candidate.key === scope.key)
    const settings = same ? presetSettings(same, name) : null

    if (settings && paths.some((path) => matchesGlob(path, other.pattern))) {
      return settings
    }
  }

  return null
}

function presetFileEmit<K extends PresetTypes.PresetGroupName>(
  project: PresetTypes.PresetProject,
  name: K,
  builder: PresetTypes.PresetBuilder<K>,
  expand: (fileKey: PresetTypes.PresetFileKey) => string[],
): OxlintOverride[] {
  return project.fileKeys.flatMap((fileKey) =>
    fileKey.scopes.flatMap((scope) => {
      const owner = scope.parent
      const settings = presetSettings(scope, name)
      const used = settings ?? (owner ? presetFileBroader(project, fileKey, scope, name, expand) : null)

      if (!owner || !used || (settings && JSON.stringify(presetSettings(owner, name)) === JSON.stringify(settings))) {
        return []
      }

      const nested = project.scopes.filter((other) => other.parent === owner).map((other) => `${other.key}/**`)

      return builder(project, used, scope).flatMap((override) => {
        const files = presetKeyFiles(fileKey, scope, override.files, expand)

        if (files.length === 0 || !override.rules) {
          return []
        }

        const rules = settings ? presetSeverity(override.rules, settings.level) : Object.fromEntries(Object.keys(override.rules).map((rule) => [rule, 'off' as const]))

        return [{ ...override, files, excludeFiles: [...(override.excludeFiles ?? []), ...nested], rules }]
      })
    }),
  )
}

function presetPlugins(project: PresetTypes.PresetProject): Pick<OxlintConfig, 'plugins' | 'jsPlugins' | 'settings'> {
  const react = project.scopes.some((scope) => scope.effective.react)
  const effect = project.scopes.some((scope) => scope.effective.effect)
  const effectCode = project.scopes.some((scope) => scope.effective.effect?.code)
  const tailwinds = project.scopes.flatMap((scope) => (scope.effective.tailwind ? [scope.effective.tailwind] : []))
  const shadcns = project.scopes.flatMap((scope) => (scope.effective.shadcn ? [scope.effective.shadcn] : []))
  const tailwind = tailwinds.at(0)
  const shadcn = shadcns.at(0)

  if (new Set(tailwinds.map((settings) => settings.rem)).size > 1) {
    throw new PresetError('tailwind.rem is project-wide: set the same value in every folder, or set it once on `.`.')
  }

  if (new Set(shadcns.map((settings) => JSON.stringify([settings.ui, settings.components]))).size > 1) {
    throw new PresetError('shadcn.ui and shadcn.components are project-wide: set the same values in every folder, or set them once on `.`.')
  }

  const jsPlugins: PresetTypes.PresetJsPlugins = [
    { name: 'eslint-js', specifier: require.resolve('oxlint-plugin-eslint') },
    { name: 'import-extra', specifier: require.resolve('eslint-plugin-import') },
    require.resolve('@regru/eslint-plugin-prefer-early-return'),
    require.resolve('eslint-plugin-unused-imports'),
    require.resolve('eslint-plugin-perfectionist'),
    require.resolve('eslint-plugin-tsdoc'),
    require.resolve('@eslint-community/eslint-plugin-eslint-comments'),
    { name: 'arch', specifier: require.resolve('oxlint-plugin-arch') },
    { name: 'dillon-anti-slop', specifier: require.resolve('oxlint-plugin-arch/dillon-anti-slop') },
  ]

  const plugins: PresetTypes.PresetPlugins = ['typescript', 'react', 'react-perf', 'jsx-a11y', 'import', 'unicorn', 'promise', 'vitest', 'node', 'oxc']

  if (effectCode) {
    const { tsgo, linteffect } = presetEffectPackages()

    plugins.push(...(tsgo.correctness.plugins ?? []))
    jsPlugins.push(...linteffect.recommended.jsPlugins)
  }

  if (effect) {
    jsPlugins.push(...presetEffectStyle().jsPlugins)
  }

  const settings: PresetTypes.PresetSettings = {
    react: { version: '19' },
    'import/resolver': { node: { extensions: ['.js', '.jsx', '.ts', '.tsx', '.mts', '.cts'] } },
  }

  if (react) {
    jsPlugins.push(
      { name: 'react-extra', specifier: presetOptional('eslint-plugin-react', 'react') },
      presetOptional('eslint-plugin-react-you-might-not-need-an-effect', 'react'),
      presetOptional('eslint-plugin-svg-jsx', 'react'),
    )
  }

  if (!tailwind || Object.keys(project.css).length === 0) {
    return { plugins, jsPlugins, settings }
  }

  jsPlugins.push(presetOptional('oxlint-tailwindcss', 'tailwind'))
  settings.tailwindcss = { rootFontSize: tailwind.rem }

  if (shadcn) {
    jsPlugins.push(presetOptional('@shadcn/lint', 'shadcn'))
    settings.shadcn = { ui: shadcn.ui, componentImports: shadcn.components }
  }

  return { plugins, jsPlugins, settings }
}

const presetProjectFiles = ['arch/project-catalog', 'arch/project-env', 'arch/project-references', 'arch/project-template', 'arch/project-workflow']

function presetStandardRooted(root: string, entries: ReturnType<typeof standardCompile>['rules']): ReturnType<typeof standardCompile>['rules'] {
  return entries.map((entry) => (entry.id.startsWith('arch/project-') && entry.options !== undefined ? { ...entry, options: { root, ...entry.options } } : entry))
}

function presetStandardProjectFiles(
  root: string,
  entries: ReturnType<typeof standardCompile>['rules'],
  level: PresetTypes.PresetLevel,
): NonNullable<OxlintOverride['rules']> {
  const rules: NonNullable<OxlintOverride['rules']> = {}

  for (const id of presetProjectFiles) {
    let checks = entries
      .filter((entry) => entry.id === id && !entry.lift)
      .map((entry) => ({ place: entry.place, options: { root, file: entry.place, ...entry.options } }))

    for (const lift of entries.filter((entry) => entry.id === id && entry.lift)) {
      const lifted = checks.filter((check) => check.place === lift.place || standardPlaceMatch(lift.place, check.place) !== null)

      if (lifted.length === 0) {
        throw new PresetError(`allowed(rule('${id}')).in('${lift.place}') lifts nothing: no sentence turns ${id} on there.`)
      }

      checks = checks.flatMap((check) => {
        if (!lifted.includes(check)) {
          return [check]
        }

        return lift.off || lift.options === undefined ? [] : [{ place: check.place, options: { root, file: check.place, ...lift.options } }]
      })
    }

    if (checks.length > 0) {
      rules[id] = [level, ...checks.map((check) => check.options)]
    }
  }

  return rules
}

function presetStandardFolders(root: string, entries: ReturnType<typeof standardCompile>['rules']): PresetTypes.PresetFolders {
  const folders: Record<string, PresetTypes.PresetFolder> = {}

  for (const entry of entries.filter((item) => !item.lift)) {
    if (!/[*?{[]/.test(entry.place) && !presetStandardPresent(root, entry.place)) {
      continue
    }

    folders[entry.place] = { rules: { ...folders[entry.place]?.rules, [entry.id]: entry.options === undefined ? 'error' : ['error', entry.options] } }
  }

  return folders
}

function presetStandardLiftSeverity(entry: ReturnType<typeof standardCompile>['rules'][number]): 'off' | 'error' | ['error', object] {
  if (entry.off) {
    return 'off'
  }

  return entry.options === undefined ? 'error' : ['error', entry.options]
}

function presetStandardLiftOverrides(entries: ReturnType<typeof standardCompile>['rules']): OxlintOverride[] {
  return entries
    .filter((entry) => entry.lift)
    .map((entry) => ({
      files: entry.place === '.' ? ['**'] : [entry.place, `${entry.place}/**`],
      rules: { [entry.id]: presetStandardLiftSeverity(entry) },
    }))
}

function presetStandardPresent(root: string, place: string): boolean {
  const segments = place.split('/')
  const glob = segments.findIndex((segment) => /[*?{[]/.test(segment))

  return existsSync(join(root, ...(glob === -1 ? segments : segments.slice(0, glob))))
}

function presetStandardLifts(root: string, config: OxlintConfig, entries: ReturnType<typeof standardCompile>['rules']): void {
  const rules = [config.rules ?? {}, ...(config.overrides ?? []).map((override) => override.rules ?? {})]

  for (const entry of entries.filter((item) => item.lift && presetStandardPresent(root, item.place))) {
    const enabled = rules.some((set) => {
      const value = set[entry.id]

      return value !== undefined && value !== 'off' && !(Array.isArray(value) && value[0] === 'off')
    })

    if (!enabled) {
      throw new PresetError(`allowed(rule('${entry.id}')).in('${entry.place}') lifts nothing: no folder turns ${entry.id} on.`)
    }
  }
}

export function preset(config: PresetTypes.PresetConfig): OxlintConfig {
  const compiled = standardCompile(config.rules, config.stack)
  const entries = presetStandardRooted(config.root ?? process.cwd(), compiled.rules)
  const ruleEntries = entries.filter((entry) => !presetProjectFiles.includes(entry.id))
  const ruleFolders = presetStandardFolders(config.root ?? process.cwd(), ruleEntries)
  const project = presetProject(Object.keys(ruleFolders).length === 0 ? config : { ...config, extends: [{ folders: ruleFolders }, ...(config.extends ?? [])] })
  const [root] = project.scopes
  const level = presetLevel(root)

  const expanded = new Map<string, string[]>()

  const expand = (fileKey: PresetTypes.PresetFileKey) => {
    const paths = expanded.get(fileKey.pattern) ?? globSync(fileKey.pattern, { cwd: project.root, exclude: (path) => posix.basename(path) === 'node_modules' })

    expanded.set(fileKey.pattern, paths)

    return paths
  }

  const emitGroup = <K extends PresetTypes.PresetGroupName>(name: K) => {
    const builder: PresetTypes.PresetBuilders[K] = presetBuilders[name]

    return builder ? [...presetEmit(project, name, builder, expand), ...presetFileEmit(project, name, builder, expand)] : []
  }

  const severities = project.scopes
    .filter((scope) => scope.parent && presetLevel(scope) !== presetLevel(scope.parent))
    .toSorted((left, right) => left.depth - right.depth)
    .map((scope) => ({ files: [`${scope.key}/**`], rules: presetSeverity(presetCommonRules, presetLevel(scope)) }))

  const fileSeverities = project.fileKeys.flatMap((fileKey) =>
    fileKey.folder.severity ? [{ files: [fileKey.pattern], rules: presetSeverity(presetCommonRules, fileKey.folder.severity) }] : [],
  )

  const overrides = [...severities, ...fileSeverities, ...presetGroupOrder.flatMap(emitGroup)]

  for (const scope of project.scopes.toSorted((left, right) => left.depth - right.depth)) {
    if (scope.folder.rules) {
      overrides.push({ files: [scope.key === '.' ? '**' : `${scope.key}/**`], rules: scope.folder.rules })
    }
  }

  for (const fileKey of project.fileKeys) {
    if (fileKey.folder.rules) {
      overrides.push({ files: [fileKey.pattern], rules: fileKey.folder.rules })
    }
  }

  const lifts = presetStandardLiftOverrides(ruleEntries)

  presetStandardLifts(project.root, { rules: presetSeverity(presetCommonRules, level), overrides }, ruleEntries)
  overrides.push(...lifts)

  if (compiled.code.length > 0) {
    overrides.push({ files: [`**/${presetExtensions}`], rules: { 'arch/standard': [level, { root: project.root, sentences: compiled.code }] } })
  }

  if (compiled.project.length > 0) {
    overrides.push({ files: [config.config ?? 'oxlint.config.ts'], rules: { 'arch/project': [level, { root: project.root, sentences: compiled.project }] } })
  }

  const projectFiles = presetStandardProjectFiles(project.root, entries, level)

  if (Object.keys(projectFiles).length > 0) {
    overrides.push({ files: [config.config ?? 'oxlint.config.ts'], rules: projectFiles })
  }

  return {
    options: { typeAware: true },
    categories: { correctness: level },
    ignorePatterns: [
      '**/node_modules/**',
      ...project.outputs,
      ...(project.nextWeb.length > 0 ? ['**/.next/**', '**/next-env.d.ts'] : []),
      ...(project.expoWeb.length > 0 ? ['**/.expo/**', '**/expo-env.d.ts'] : []),
      ...project.generated,
      ...project.ignores,
    ],
    ...presetPlugins(project),
    rules: presetSeverity(presetCommonRules, level),
    overrides,
  }
}
