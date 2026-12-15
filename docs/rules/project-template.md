# arch/project-template

A Markdown file follows its template: the same `##` headings in the same order, and the template's marked block copied byte for byte.

```md
<!-- template -->
## Read first
<!-- kit:agents begin -->
Read the kit.
<!-- kit:agents end -->
## Rules

<!-- ❌ AGENTS.md -->
## Rules
## Notes

<!-- ✅ AGENTS.md -->
## Read first
Own text.
<!-- kit:agents begin -->
Read the kit.
<!-- kit:agents end -->
## Rules
```

`template` is a path under `root`, or a module specifier resolved from `root` (`@acme/kit/templates/AGENTS.md`). Headings inside the marked block (`<!-- <block> begin -->` to `<!-- <block> end -->`) belong to the template's block and are not compared; a heading written twice is read once. A template that cannot be found is reported. Enable it on one file, such as `oxlint.config.ts`: it reports there once per problem, each message starting with the real `file:line`. Each option object checks its own `file`; the preset writes them from `required(rule(id, options)).in(file)` sentences ([standard.md](../standard.md)). No `file` on disk reports nothing.

| Option | Type | Default | |
| --- | --- | --- | --- |
| `root` | `string` | required | Absolute project root |
| `file` | `string` | required | The checked Markdown file, relative to `root` |
| `template` | `string` | required | The template: a path relative to `root` or a module specifier |
| `block` | `string` | `'kit:agents'` | The marked block's name |

```ts
'arch/project-template': ['error', { root: import.meta.dirname, file: 'AGENTS.md', template: '@acme/kit/templates/AGENTS.md' }]
```
