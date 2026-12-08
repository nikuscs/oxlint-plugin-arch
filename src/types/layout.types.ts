import type { OptionsPattern } from './options.types.ts'
import type { SourceIndent } from './source.types.ts'
import type { ESTree } from '@oxlint/plugins'

export interface LayoutEdit {
  range: [number, number]
  text: string
}

export interface LayoutCallArgumentsOptions {
  min?: number
  indent?: SourceIndent
  split?: boolean
  pipe?: { min: number; methods?: string[] }
  hug?: { max: number }
  join?: { max: number; nesting?: number; items?: number; keep?: string[] }
}

export interface LayoutCallArrayOptions {
  callees?: string[]
  min?: number
  indent?: SourceIndent
}

export interface LayoutChainGroup {
  min: number
  methods?: string[]
  only?: string[]
  root?: OptionsPattern
}

export interface LayoutChainOptions {
  groups: LayoutChainGroup[]
  indent?: SourceIndent
}

export interface LayoutChainCompiledGroup {
  min: number
  methods?: Set<string>
  only?: Set<string>
  rootPatterns: RegExp[]
}

export interface LayoutChainLink {
  member: ESTree.MemberExpression
  methodName: string | undefined
}

export interface LayoutJsxAttributesOptions {
  min?: number
  indent?: SourceIndent
  join?: { max: number }
}

export interface LayoutObjectOptions {
  min?: number
  scope?: LayoutObjectScope
  indent?: SourceIndent
  params?: boolean
  nested?: boolean
  siblings?: boolean
  inner?: number
  join?: { max: number; keep?: string[] }
}

export type LayoutObjectScope = 'call-args' | 'all'

export interface LayoutPaddingOptions {
  min?: number
  multiline?: boolean
}

export type LayoutPaddingKind = 'variable' | 'block' | 'control' | 'return' | 'other'

export interface LayoutPipeOptions {
  methods?: string[]
  allow?: string[]
}

export interface LayoutTypeArgumentsOptions {
  min?: number
  indent?: SourceIndent
}

export interface LayoutTernaryOptions {
  max?: number
  indent?: SourceIndent
  fit?: boolean
  branch?: { max: number }
}

export interface LayoutItemsOptions {
  indent?: SourceIndent
}

export interface LayoutCallDepthOptions {
  max?: number
  callbacks?: boolean
}

export interface LayoutArrowBodyOptions {
  max?: number
}
