import type { BoundariesDenyOnly } from './boundaries.types.ts'
import type { EffectYieldNameOptions } from './effect.types.ts'
import type { FilesTopLevelEntry, FilesTopLevelOptions } from './files.types.ts'
import type { NamingCaptureOptions, NamingImportsEntry, NamingLabelsEntry } from './naming.types.ts'
import type { OptionsPattern } from './options.types.ts'
import type { StandardRules } from './standard.types.ts'
import type * as EffectTsgo from '@effect/tsgo/oxlint-presets'
import type * as EffectLinteffect from '@opsydyn/oxlint-effect'
import type { OxlintConfig, OxlintOverride } from 'oxlint'

export type PresetLevel = 'error' | 'warn'
export type PresetSwitch = boolean | 'warn'
export type PresetLayoutMode = 'flat' | 'domain'
export type PresetOperations = 'flat' | 'folders'

export interface PresetLayoutOptions {
  services?: PresetLayoutMode | false
  hooks?: PresetLayoutMode | false
  components?: PresetLayoutMode | false
  files?: string[]
  folders?: string[]
  strict?: boolean
  operations?: PresetOperations
  service?: string[]
}

export interface PresetLimitsOptions {
  lines?: number
  types?: number
  complexity?: number
}

export interface PresetStyleOptions {
  quotes?: 'single' | 'double'
  semicolons?: boolean
  multiline?: boolean
  padding?: boolean
  dashes?: boolean
}

export interface PresetBasicsOptions {
  trivial?: boolean
  state?: boolean
  switch?: boolean
  negation?: boolean
}

export interface PresetNamingOptions {
  files?: boolean | string
  exports?: boolean | string
  folders?: boolean
  unique?: string
  imports?: Record<string, string | string[] | false | Pick<NamingImportsEntry, 'name' | 'namespace' | 'drop'>>
}

export interface PresetCommentsOptions {
  directives?: boolean
}

export interface PresetTypesOptions {
  placement?: boolean
  safety?: boolean
  colocated?: string[]
}

export interface PresetImportsOptions {
  sort?: boolean
  boundaries?: boolean
  aliases?: Record<string, string | false>
  internal?: string[]
}

export interface PresetMockingApi {
  api: string
  message?: string
}

export interface PresetMockingException {
  files: string[]
  apis: string[]
}

export type PresetMockingPreset = 'modules' | 'strict'

export interface PresetMockingOptions {
  preset?: PresetMockingPreset
  deny?: (string | PresetMockingApi)[]
  allow?: PresetMockingException[]
}

export interface PresetTestsOptions {
  assertions?: string[]
  functions?: string[]
  mocking?: PresetMockingPreset | PresetMockingOptions
  titles?: boolean
  fixtures?: boolean
}

export interface PresetReactOptions {
  a11y?: boolean
  effects?: boolean
  memo?: boolean
  props?: boolean
  perf?: boolean
  compiler?: boolean
}

export interface PresetFrameworkOptions {
  server?: string[]
  client?: string[]
  dynamic?: string[]
}

export interface PresetExpoOptions {
  server?: string[]
}

export interface PresetTailwindOptions {
  css?: string
  rem?: number
}

export interface PresetShadcnOptions {
  ui?: string
  components?: string[]
}

export interface PresetRegistryOptions {
  file?: string
  skip?: string[]
  object?: string
}

export interface PresetBackendOptions {
  exports?: string[]
  registry?: false | string | PresetRegistryOptions
}

export interface PresetDenyOptions extends Pick<NamingCaptureOptions, 'file' | 'placeholder' | 'stem' | 'singularize'> {
  imports?: Record<string, string | false>
  calls?: Record<string, string | false>
  only?: PresetDenyOnly[]
}

export interface PresetDenyOnly extends BoundariesDenyOnly {
  each?: string
}

export type PresetSet = string[] | Record<string, string>

export type PresetSets = Record<string, PresetSet>

export type PresetSetValue = string | number | boolean | null | undefined | PresetSetValue[] | PresetSetObject

export interface PresetSetObject {
  [key: string]: PresetSetValue
}

export interface PresetOrpcOptions {
  public?: string[]
  client?: string
}

export interface PresetEffectModuleTests {
  folder?: string
  support?: string
  factories?: string
  fixtures?: string[]
}

export interface PresetEffectModule {
  name?: string
  kinds?: string[]
  parts?: string[]
  spans?: string | false
  imports?: boolean
  tests?: PresetEffectModuleTests | false
  migrations?: string | false
}

export interface PresetEffectErrors {
  files?: string
  base?: string
  constructors?: string[]
  message?: string
  tag?: string
  code?: string | false
}

export type PresetEffectStrictArea = 'code' | 'places' | 'domains' | 'rpc' | 'mails' | 'tests' | 'kinds' | 'service' | 'errors'

export interface PresetEffectOperations {
  actions?: string
  queries?: string
}

export interface PresetEffectRpc {
  file?: string
  names?: string[]
}

export interface PresetEffectServer {
  folders?: string[]
  kinds?: string[]
  operations?: PresetEffectOperations
  spans?: boolean
  rpc?: PresetEffectRpc
  tests?: string[] | false
}

export type PresetEffectTop = NonNullable<FilesTopLevelOptions['allow']>

export interface PresetEffectContractOptions {
  kinds?: Record<string, PresetEffectTop | boolean>
  root?: string[]
  service?: string | false
}

export type PresetEffectStrictEntry = [PresetEffectStrictArea, string, PresetFolder]

export interface PresetEffectServerSettings {
  folders: string[]
  kinds: string[]
  actions: string
  queries: string
  spans: boolean
  rpc: Required<PresetEffectRpc>
  tests: string[]
}

export interface PresetEffectHandlers {
  allow?: OptionsPattern
}

export interface PresetEffectOptions {
  code?: boolean
  width?: number
  exports?: OptionsPattern
  skip?: OptionsPattern
  entries?: string[]
  files?: string[]
  strict?: boolean | Partial<Record<PresetEffectStrictArea, boolean>>
  module?: string | PresetEffectModule
  errors?: PresetEffectErrors
  yields?: Pick<EffectYieldNameOptions, 'names' | 'allow'>
  labels?: Record<string, NamingLabelsEntry[]>
  handlers?: PresetEffectHandlers
  server?: PresetEffectServer
  contract?: PresetEffectContractOptions
}

export interface PresetEffectContract {
  name: string
  source: string
}

export interface PresetEffectStyle {
  rules: PresetRules
  jsPlugins: PresetJsPlugins
}

export interface PresetEffectPackages {
  tsgo: typeof EffectTsgo
  linteffect: typeof EffectLinteffect
}

export interface PresetGroups {
  layout?: PresetSwitch | PresetLayoutOptions
  limits?: PresetSwitch | PresetLimitsOptions
  style?: PresetSwitch | PresetStyleOptions
  basics?: PresetSwitch | PresetBasicsOptions
  naming?: PresetSwitch | PresetNamingOptions
  comments?: PresetSwitch | PresetCommentsOptions
  types?: PresetSwitch | PresetTypesOptions
  imports?: PresetSwitch | PresetImportsOptions
  tests?: PresetSwitch | PresetTestsOptions
  react?: PresetSwitch | PresetReactOptions
  tanstack?: PresetSwitch | PresetFrameworkOptions
  next?: PresetSwitch | PresetFrameworkOptions
  expo?: PresetSwitch | PresetExpoOptions
  tailwind?: PresetSwitch | PresetTailwindOptions
  shadcn?: PresetSwitch | PresetShadcnOptions
  kit?: boolean
  backend?: PresetSwitch | PresetBackendOptions
  orpc?: PresetSwitch | PresetOrpcOptions
  schemas?: PresetSwitch
  forms?: PresetSwitch
  sql?: PresetSwitch
  effect?: PresetSwitch | PresetEffectOptions
  console?: boolean
  deny?: PresetSwitch | PresetDenyOptions
  top?: PresetSwitch | FilesTopLevelOptions | (string | FilesTopLevelEntry)[]
  externals?: PresetSwitch
}

export type PresetGroupName = keyof PresetGroups

export interface PresetFolder extends PresetGroups {
  severity?: PresetLevel
  source?: string
  services?: string
  rules?: PresetRules
}

export type PresetFolders = Record<string, boolean | PresetFolder>

export type PresetEntry = [string, boolean | PresetFolder]

export type PresetSourced = [string, boolean | PresetFolder, boolean, number]

export interface PresetFragment {
  sets?: PresetSets
  folders?: PresetFolders
}

export interface PresetConfig extends PresetFragment {
  root?: string
  detect?: boolean
  extends?: PresetFragment[]
  rules?: StandardRules
  stack?: readonly string[]
  config?: string
}

export type PresetRecipe = PresetGroups & Partial<Record<symbol, string>>

export type PresetRules = NonNullable<OxlintConfig['rules']>
export type PresetJsPlugins = NonNullable<OxlintConfig['jsPlugins']>
export type PresetPlugins = NonNullable<OxlintConfig['plugins']>
export type PresetSettings = NonNullable<OxlintConfig['settings']>

export interface PresetResolvedGroups {
  layout: PresetLayoutOptions & Required<Pick<PresetLayoutOptions, 'files' | 'strict' | 'operations' | 'service'>>
  limits: Required<PresetLimitsOptions>
  style: Required<PresetStyleOptions>
  basics: Required<PresetBasicsOptions>
  naming: Required<Omit<PresetNamingOptions, 'unique'>> & Pick<PresetNamingOptions, 'unique'>
  comments: Required<PresetCommentsOptions>
  types: Required<PresetTypesOptions>
  imports: Omit<Required<PresetImportsOptions>, 'internal'> & Pick<PresetImportsOptions, 'internal'>
  tests: Required<PresetTestsOptions>
  react: Required<Pick<PresetReactOptions, 'a11y' | 'effects' | 'props' | 'compiler'>> & Pick<PresetReactOptions, 'memo' | 'perf'>
  tanstack: Required<PresetFrameworkOptions>
  next: Required<PresetFrameworkOptions>
  expo: Required<PresetExpoOptions>
  tailwind: Pick<PresetTailwindOptions, 'css'> & { rem: number }
  shadcn: Required<PresetShadcnOptions>
  kit: PresetEmptyOptions
  backend: PresetBackendOptions
  orpc: PresetOrpcOptions
  schemas: PresetEmptyOptions
  forms: PresetEmptyOptions
  sql: PresetEmptyOptions
  effect: Pick<PresetEffectOptions, 'exports' | 'skip' | 'module' | 'errors' | 'yields' | 'labels' | 'handlers' | 'server' | 'contract'> & {
    code: boolean
    width: number
    entries: string[]
    files: string[]
    strict: NonNullable<PresetEffectOptions['strict']>
  }
  console: PresetEmptyOptions
  deny: { imports: Record<string, string | false>; calls: Record<string, string | false>; only: BoundariesDenyOnly[] } & {
    [K in 'file' | 'placeholder' | 'stem' | 'singularize']: NamingCaptureOptions[K] | undefined
  }
  top: { [K in keyof Required<FilesTopLevelOptions>]: FilesTopLevelOptions[K] | undefined }
  externals: PresetEmptyOptions
}

export interface PresetEmptyOptions {
  empty?: never
}

export type PresetGroupSettings<K extends PresetGroupName> = PresetResolvedGroups[K] & { level: PresetLevel }

export type PresetEffective = { [K in PresetGroupName]?: PresetGroupSettings<K> | null }

export type PresetGroupDefaults = { [K in PresetGroupName]: PresetGroupSettings<K> }

export type PresetKind = 'web' | 'backend' | 'library' | 'console'
export type PresetFramework = 'tanstack' | 'next' | 'expo'
export type PresetKindGroup = PresetFramework | 'backend' | 'console'

export interface PresetScope {
  key: string
  parent: PresetScope | null
  depth: number
  folder: PresetFolder
  effective: PresetEffective
}

export interface PresetFileKey {
  pattern: string
  folder: PresetFolder
  scopes: PresetScope[]
}

export interface PresetUnit {
  key: string
  scope: PresetScope
  kind: PresetKind
  framework?: PresetFramework
  source: string
  services: string
  layout: Record<string, PresetLayoutMode>
}

export interface PresetLayoutScope {
  path: string
  folder: string
  mode: PresetLayoutMode
}

export interface PresetRuntimeOptions {
  web: string[]
  backend: string[]
  aliases: Record<string, string>
  backendPackages: string[]
  server: string[]
  client: string[]
  dynamic: string[]
  rpc?: string[]
}

export interface PresetImportRestriction {
  group: string[]
  message: string
}

export type PresetImportTarget = string | null | PresetImportTarget[] | { [condition: string]: PresetImportTarget }

export interface PresetManifest {
  name?: string
  dependencies?: Record<string, string>
  devDependencies?: Record<string, string>
  peerDependencies?: Record<string, string>
  workspaces?: string[] | { packages?: string[] }
  imports?: Record<string, PresetImportTarget>
  exports?: unknown
}

export interface PresetProject {
  root: string
  serviceFolders: Record<string, string>
  scopes: PresetScope[]
  fileKeys: PresetFileKey[]
  units: PresetUnit[]
  fileKinds: string[]
  colocated: string[]
  orpc: Required<PresetOrpcOptions>
  layouts: PresetLayoutScope[]
  rpcClients: string[]
  operations: string[]
  packages: string[]
  scripts: string[]
  web: string[]
  tanstackWeb: string[]
  nextWeb: string[]
  expoWeb: string[]
  backend: string[]
  backendRoots: string[]
  packageSources: string[]
  reactPackages: string[]
  aliases: Record<string, Record<string, string>>
  serviceRoots: string[]
  app: string[]
  appFiles: string[]
  webFiles: string[]
  reactFiles: string[]
  backendFiles: string[]
  services: string[]
  utilities: string[]
  types: string[]
  uiRoots: string[]
  webUiRoots: string[]
  ui: string[]
  generated: string[]
  testFiles: string[]
  safetyFiles: string[]
  components: string[]
  hooks: string[]
  publicEntrypoints: string[]
  baseImports: PresetImportRestriction[]
  css: Record<string, string>
  registries: string[]
  ignores: string[]
  outputs: string[]
}

export type PresetBuilder<K extends PresetGroupName> = (project: PresetProject, settings: PresetGroupSettings<K>, scope: PresetScope) => OxlintOverride[]

export type PresetBuilders = { [K in PresetGroupName]?: PresetBuilder<K> }
