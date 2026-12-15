export interface ProjectFileOptions {
  root: string
  file: string
}

export interface ProjectProblem {
  messageId: string
  data: Record<string, string | number>
}

export interface ProjectCatalogOptions extends ProjectFileOptions {
  sections?: string[]
}

export type ProjectCatalogVersions = Partial<Record<string, string>>

export interface ProjectCatalogCatalogs {
  catalog?: ProjectCatalogVersions
  catalogs?: Partial<Record<string, ProjectCatalogVersions>>
}

export interface ProjectCatalogJson extends ProjectCatalogCatalogs {
  name?: string
  workspaces?: string[] | (ProjectCatalogCatalogs & { packages?: string[] })
}

export interface ProjectCatalogManifest {
  path: string
  text: string
  json: ProjectCatalogJson
  sections: Partial<Record<string, ProjectCatalogVersions>>
}

export interface ProjectWorkflowOptions extends ProjectFileOptions {
  uses: string
  permissions: Record<string, string>
}

export interface ProjectWorkflowNode {
  line: number
  value: string | Map<string, ProjectWorkflowNode>
}

export interface ProjectWorkflowCursor {
  index: number
}

export interface ProjectWorkflowLine {
  line: number
  indent: number
  text: string
}

export interface ProjectEnvOptions extends ProjectFileOptions {
  first?: string
  copies?: string[]
}

export interface ProjectTemplateOptions extends ProjectFileOptions {
  template: string
  block?: string
}

export interface ProjectTemplateHeading {
  text: string
  line: number
}

export interface ProjectReferencesOptions extends ProjectFileOptions {
  citations?: string[]
  prefix?: string
  heading?: string
  column?: string
}

export interface ProjectReferencesRow {
  line: number
  cells: string[]
}

export interface ProjectConsumersOptions {
  root: string
  scan: string[]
  components: string[]
  lines?: number
}

export interface ProjectConsumersTokens {
  mtime: number
  tokens: Map<string, number>
}
