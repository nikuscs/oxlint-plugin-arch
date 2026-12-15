# arch/project-catalog

Checks the root `package.json` and the workspace manifests it declares against each other: every `catalog:` reference has a catalog entry, every catalog entry is used, a package sits in one dependency section per manifest, and `workspace:` names a workspace package.

```jsonc
// ❌ package.json
{ "workspaces": ["apps/*"], "catalog": { "effect": "4.0.0", "zod": "4.1.0" } }
// ❌ apps/web/package.json
{ "dependencies": { "kysely": "catalog:", "@app/kit": "workspace:*" }, "devDependencies": { "kysely": "catalog:" } }

// ✅ package.json
{ "workspaces": ["apps/*"], "catalog": { "effect": "4.0.0", "kysely": "0.28.0" } }
// ✅ apps/web/package.json
{ "dependencies": { "effect": "catalog:", "kysely": "catalog:", "@app/ui": "workspace:*" } }
```

The default catalog is `catalog` or `workspaces.catalog`; named catalogs (`catalogs`, `workspaces.catalogs`) are read by `catalog:<name>`. Workspaces are the `workspaces` globs (or `workspaces.packages`); a `!` glob excludes. Enable it on one file, such as `oxlint.config.ts`: it reports there once per problem, each message starting with the real `file:line`. Each option object checks its own `file`; the preset writes them from `required(rule(id, options)).in(file)` sentences ([standard.md](../standard.md)). No `file` on disk reports nothing.

| Option | Type | Default | |
| --- | --- | --- | --- |
| `root` | `string` | required | Absolute project root |
| `file` | `string` | required | The root manifest, relative to `root` |
| `sections` | `string[]` | `['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']` | Dependency sections read |

```ts
'arch/project-catalog': ['error', { root: import.meta.dirname, file: 'package.json' }]
```
