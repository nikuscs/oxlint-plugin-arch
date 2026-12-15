# Sentences

A standard is a list of sentences, `verb(things).in(places)`, passed to the preset as `rules`. Each sentence fails in Oxlint's output: imports, calls, option keys, exports, file names, any syntax, JSON files, text lines.

```ts
// oxlint.config.ts
import { preset } from 'oxlint-plugin-arch/preset'
import { allowed, calls, files, forbidden, imports, json, only, required } from 'oxlint-plugin-arch/standard'

export default preset({
  root: import.meta.dirname,
  stack: ['d1'],
  rules: {
    data: [
      forbidden(imports('@scope/db/postgres')).outside('src/cli.ts'),
      forbidden(imports('@scope/db/d1')).outside('src/worker.ts').when('d1'),
      required(calls('Db.layer')).in(exports('Worker').in('src/worker.ts')),
    ],
    manifest: [only(json('dependencies.*').is(['catalog:', 'workspace:*'])).in('package.json').fix('Move the version to the catalog.')],
    app: [allowed(imports('@scope/db/postgres')).in('test/pool.ts').because('Tests seed a real database.')],
  },
})
```

`rules` is a list, or named groups of lists; a group's name ends its messages, `[data]`. One value stands bare, several go in a list: `forbidden([foo, bar]).in([x, y])` is four bans.

## Words

| Verb | Means |
| --- | --- |
| `forbidden(X).in(P)` | X may not be in P |
| `forbidden(X).outside(H)` | X may be nowhere but H; after `.in(P)`, nowhere in P but H |
| `required(X).in(P)` | P must have X |
| `only(X).in(P)` | P may have nothing but X |
| `exactly(X).in(P)` | P has X and nothing else |
| `listed(X).in(F)` | the file F names every X |
| `allowed(X).in(P).because('…')` | lifts a `forbidden`, or the upper bound of `only` and `exactly` |
| `optional(X).in(P).because('…')` | lifts a `required`, a `listed`, or the lower bound of `exactly` |

| Noun | Is |
| --- | --- |
| `imports('@scope/*/cli')` | import specifiers, by glob |
| `calls('Effect.catchTag')` | calls by dotted name or glob; `calls(…).in(file)` is a place for `keys` |
| `keys(['runtime', 'csp'])` | first-level keys of a call's one object argument |
| `exports('AppRoutes')` | exported names; `exports(…).in(file)` is a place for a required call |
| `files('{d}.layer.ts')` | file names, by glob |
| `syntax('ConditionalExpression')` | any other code, by selector |
| `json('catalog.*').is('catalog:')` | a path in a JSON or JSONC file and its value: text, number, boolean, pattern, `sorted` or `same` |
| `lines('exact = true')` | a line of any text file, by text or pattern |
| `rule('arch/tests-titles', options)` | a rule with its own logic, by its id |

| Ending | Says |
| --- | --- |
| `.when('d1')` | only when the preset's `stack` holds that word; once per sentence |
| `.fix('…')` | what to write instead, printed after the sentence |

Pairs with one reading only:

| | `imports` | `calls` | `keys` | `exports` | `files` | `syntax` | `json` | `lines` | `rule` |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `forbidden` | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | |
| `required` | | ✓ | ✓ | ✓ | ✓ | | ✓ | ✓ | ✓ |
| `only` | | | ✓ | ✓ | ✓ | | ✓ | | |
| `exactly` | | | ✓ | ✓ | ✓ | | | | |
| `listed` | | ✓ | | | ✓ | | | | |

`.outside()` takes `imports`, `calls`, `exports`, `files` and `syntax`.

## Places

A place is a folder or a file glob relative to `root`: `src`, `src/domains/*/*.ts`, `.` for everything. `{name}` in a place captures one folder, and the nouns of the sentence read it: `forbidden(imports('#domains/!({d})/**')).in('src/domains/{d}')`. Any other `{name}` in a noun matches one segment. A `files` noun is matched against the file name when the place is a file glob, and against the path below the place when it is a folder.

## What runs where

| Sentence about | Runs in | Reports on |
| --- | --- | --- |
| `imports`, `calls`, `keys`, `exports`, `syntax`, `files` naming the linted file (`forbidden`, `only`, the upper bound of `exactly`), `listed` into a source file | [`arch/standard`](rules/standard.md), every source file | the line to fix |
| `json`, `lines`, `files` that must exist, `listed` into another file | [`arch/project`](rules/project.md), `oxlint.config.ts` | `oxlint.config.ts:1:1`, the real `file:line` first in the message |
| `rule(id)` | that rule, in the place | where that rule reports |
| `rule('arch/project-<check>')` of a file check (`catalog`, `env`, `references`, `template`, `workflow`) | that rule on `oxlint.config.ts`, with `root` and `file` set to the place | `oxlint.config.ts:1:1`, the real `file:line` first |

Lint `oxlint.config.ts` itself for the project sentences to run (`oxlint oxlint.config.ts`); `config` names another file.

## Rules of the language

- **A lift names the same thing and a place inside the sentence's.** It lifts that thing there only; a lift that lifts nothing throws when the config loads. `allowed(rule(id))` turns the rule off in the place, `allowed(rule(id, options))` replaces its options, and either throws when no folder turns the rule on.
- **An exact name replaces a glob.** `forbidden(imports('@scope/orpc/client')).outside(…)` takes that entry out of `forbidden(imports('@scope/*/client')).outside(…)`. Two exact sentences that give one entry different homes throw.
- **One report per import or call.** When several sentences match, a ban without `.outside()` speaks before one with homes; among those, an import reports the sentence of the widest place and a call the one of the narrowest, as `arch/boundaries-deny` does with inherited folders.
- **A required call is part of the export's value.** `required(calls('Kit.layer')).in(exports('AppLayer').in('src/app.ts'))` follows the file's own constants, and the call's first name must be imported, so a shadowing local fails.
- **`keys` are checked on every matching call in the file,** on its one object argument; a spread or a second object is reported as uncheckable. Keys say which options exist, never what they hold.
- **`json`:** `only(json(p).is(v))` says every value at `p` is one of `v`; `required(json(p))` says each literal path exists, with `.is(v)` that its value (or an item of its array) is `v`. `sorted` and `same` judge the selected entries together. A key written twice in one object always fails. A path splits on dots; a key holding one goes in brackets, `scripts[lint:root]`.
- **Absent files:** a `json` or `lines` sentence skips a file that does not exist; `required(files(…))` reports it.
- **`listed`** looks for a quoted string that ends in the file's path, relative to the list file or to the noun's folder before its first glob, with or without its extension: `listed(files('src/routes/**/*.tsx')).in('src/app/routes.ts')` passes `route('index.tsx')` and `import '#src/routes/index.tsx'`. `listed(calls(…)).in(F)` looks for the call's first string argument as a word of F; its calls are read in every file, so `optional(calls(…)).in(P)` lifts it in any folder P.
- **File checks:** `required(rule('arch/project-env', { first: '# App' })).in('.env.example')` checks `.env.example`; several sentences of one check become one option object each, and `allowed(rule(id)).in(P)` drops those whose file is in P.
