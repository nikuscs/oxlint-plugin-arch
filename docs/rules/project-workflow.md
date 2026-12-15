# arch/project-workflow

A GitHub workflow has a job that calls the reusable workflow `uses`, and that job grants each listed permission scope its value.

```yaml
# ❌ .github/workflows/ci.yml
jobs:
  ci:
    uses: acme/kit/.github/workflows/app-ci.yml@v1
    permissions:
      contents: write

# ✅
jobs:
  ci:
    uses: acme/kit/.github/workflows/app-ci.yml@v1
    permissions: { contents: read, statuses: read }
```

The job's own `permissions:` count, or the workflow's top-level ones when the job has none; `read-all` grants every scope `read`, and `write-all` every scope `write`. The file is read as block YAML: mappings by indentation, flow mappings (`{ a: read }`), quotes and comments; sequences and block scalars (`run: |`) are skipped. Enable it on one file, such as `oxlint.config.ts`: it reports there once per problem, each message starting with the real `file:line`. Each option object checks its own `file`; the preset writes them from `required(rule(id, options)).in(file)` sentences ([standard.md](../standard.md)). No `file` on disk reports nothing.

| Option | Type | Default | |
| --- | --- | --- | --- |
| `root` | `string` | required | Absolute project root |
| `file` | `string` | required | The workflow file, relative to `root` |
| `uses` | `string` | required | The called workflow without its `@<ref>` |
| `permissions` | `Record<string, string>` | required | Each scope the calling job must grant, and its value |

```ts
'arch/project-workflow': ['error', {
  root: import.meta.dirname,
  file: '.github/workflows/ci.yml',
  uses: 'acme/kit/.github/workflows/app-ci.yml',
  permissions: { contents: 'read', statuses: 'read' },
}]
```
