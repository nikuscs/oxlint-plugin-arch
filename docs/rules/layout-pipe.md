# arch/layout-pipe

No `).pipe(` after a call that spans lines, and no multi-line call passed to a pipe step. A step may still span lines through a callback, object or array. No fix.

```ts
// ❌
load({
  id,
}).pipe(retry(schedule({
  times,
})))

// ✅
const user = load({
  id,
})
const policy = schedule({
  times,
})
user.pipe(retry(policy))
```

| Option | Type | Default | |
| --- | --- | --- | --- |
| `methods` | `string[]` | `['pipe']` | Method names that count as a pipe. Replaces the default |
| `allow` | `string[]` | `[]` | Dotted names (`*` matches any text) a pipe may take as plain references, with no call, so `load({…}).pipe(Kit.declared)` stays on one line after a multi-line call. Every step must match |

```ts
'arch/layout-pipe': 'error'
'arch/layout-pipe': ['error', { methods: ['pipe', 'chain'] }]
'arch/layout-pipe': ['error', { allow: ['*.declared'] }]
```
