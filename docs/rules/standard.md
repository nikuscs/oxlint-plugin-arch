# arch/standard

Runs the [sentences](../standard.md) about code on every source file: imports, calls, option keys, exports, syntax, file names and source-file registries. The preset writes its options from `rules`; write sentences, not options.

```ts
// rules: [forbidden(imports('queues')).in('src').fix('Use a workflow.')]
// ❌ src/order.ts
import { Queue } from 'queues'
// 'queues' is forbidden in src. Use a workflow.

// ✅ lib/order.ts
import { Queue } from 'queues'
```

| Option | Type | Default | |
| --- | --- | --- | --- |
| `root` | `string` | the working directory | Absolute project root; places are relative to it |
| `sentences` | `object[]` | `[]` | Compiled sentences, as the preset writes them |

```ts
preset({ root: import.meta.dirname, rules: [forbidden(imports('queues')).in('src')] })
```
