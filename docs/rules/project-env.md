# arch/project-env

An env example file is laid out in groups, and each of its copies that exists has the same key names, none of them empty.

```sh
# ❌ .env.example
APP_URL=

# Storage

STORAGE_BUCKET=
# ❌ .env
APP_URL=
SECRET=x

# ✅ .env.example
# App
APP_URL=

# Storage
STORAGE_BUCKET=
# ✅ .env
APP_URL=http://localhost
# STORAGE_BUCKET=
```

A group is a `# Name` header and its `KEY=` lines; the first group is `first` when set, one blank line precedes each header and none sits inside a group, no key repeats, and every line is a header, a `KEY=` line or blank. A copy lists every key of the example, as `KEY=<value>` or commented as `# KEY=`, nothing else, in the example's order. Only key names are read; values never appear in a message. Enable it on one file, such as `oxlint.config.ts`: it reports there once per problem, each message starting with the real `file:line`. Each option object checks its own `file`; the preset writes them from `required(rule(id, options)).in(file)` sentences ([standard.md](../standard.md)). No `file` on disk reports nothing, and a copy that does not exist is skipped.

| Option | Type | Default | |
| --- | --- | --- | --- |
| `root` | `string` | required | Absolute project root |
| `file` | `string` | required | The env example, relative to `root` |
| `first` | `string` | none | The first group header, such as `'# App'` |
| `copies` | `string[]` | `[]` | Env files checked against the example, relative to `root` |

```ts
'arch/project-env': ['error', { root: import.meta.dirname, file: '.env.example', first: '# App', copies: ['.env', '.env.production'] }]
```
