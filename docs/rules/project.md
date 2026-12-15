# arch/project

Runs the [sentences](../standard.md) about repository files on `oxlint.config.ts`: JSON and JSONC paths and values, text lines, files that must exist, and registries that are not source files. Oxlint lints no JSON, TOML or Markdown, so each problem is reported at `oxlint.config.ts:1:1` with the real `file:line` first in the message.

```ts
// rules: [only(json('dependencies.*').is(['catalog:', 'workspace:*'])).in('package.json')]
// ❌ package.json
{ "dependencies": { "kysely": "0.29.9" } }
// oxlint.config.ts:1:1 package.json:1 dependencies.kysely is "0.29.9": only "catalog:" or "workspace:*" here.

// ✅
{ "dependencies": { "kysely": "catalog:" } }
```

| Option | Type | Default | |
| --- | --- | --- | --- |
| `root` | `string` | the working directory | Absolute project root; places are relative to it |
| `sentences` | `object[]` | `[]` | Compiled sentences, as the preset writes them |

```ts
preset({ root: import.meta.dirname, rules: [required(lines('exact = true')).in('bunfig.toml')] })
```
