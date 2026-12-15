# arch/project-references

A Markdown reference resolves: each example path of its examples table exists and declares the symbol it names, and each citation of its headings in other Markdown files names a real heading path.

```md
<!-- .agents/references/architecture.md -->
## Taste
### Domains
## You add
| Thing | Example |
| --- | --- |
| A service | `src/order/order.service.ts#Orders` |

<!-- ❌ src/order/order.service.ts declares no Orders; skills/kit/SKILL.md -->
See `architecture › Taste › Layers`.

<!-- ✅ src/order/order.service.ts: export class Orders …; skills/kit/SKILL.md -->
See `architecture › Taste › Domains`.
```

The examples table is the first table under the `heading` heading, up to the next heading as high; each `` `path` `` or `` `path#symbol` `` in its `column` cell is read relative to `root`, and a symbol is declared by a `const`, `let`, `var`, `function`, `class`, `interface`, `type` or `enum` of that name. A citation is a code span `` `<prefix> › A › B` `` (or `` `<prefix>.md › …` ``) outside fenced blocks; it passes when its headings end the path of one heading of `file`, so `Taste › Domains` needs a `Domains` heading right under `Taste`. Enable it on one file, such as `oxlint.config.ts`: it reports there once per problem, each message starting with the real `file:line`. Each option object checks its own `file`; the preset writes them from `required(rule(id, options)).in(file)` sentences ([standard.md](../standard.md)). No `file` on disk reports nothing.

| Option | Type | Default | |
| --- | --- | --- | --- |
| `root` | `string` | required | Absolute project root |
| `file` | `string` | required | The reference Markdown file, relative to `root` |
| `citations` | `string[]` | `[]` | Globs, relative to `root`, of the Markdown files whose citations are checked |
| `prefix` | `string` | `'architecture'` | The name a citation starts with |
| `heading` | `string` | `'You add'` | The heading over the examples table |
| `column` | `string` | `'Example'` | The examples table's column of paths |

```ts
'arch/project-references': ['error', {
  root: import.meta.dirname,
  file: '.agents/references/architecture.md',
  citations: ['node_modules/@acme/kit/skills/**/*.md'],
}]
```
