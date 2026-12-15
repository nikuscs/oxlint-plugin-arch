# arch/project-consumers

An export in the linted file is used somewhere, and a small constant or helper only one component uses lives in that component.

```ts
// ❌ src/constants/app.constants.ts, nothing reads appOld and only src/components/header.tsx reads appTitle
export const appOld = 1
export const appTitle = 'Acme'

// ✅ src/components/header.tsx
const appTitle = 'Acme'
```

Enable it on the files whose exports are checked (such as `src/{constants,services,types}/**`). An export is a `const`, `function`, `type` or `interface` declared with `export`; it is used when its name appears in a `scan` file other than this one, or more than once in this file. An unused export is reported; so is a `const` or `function` of at most `lines` lines that this file does not use and exactly one scan file uses, when that file matches `components` and the export reads no `window.`, `document.`, `navigator.`, `localStorage` or `sessionStorage`. Names are matched as words in the file text, comments and strings included. Scan files are read once and cached until they change.

| Option | Type | Default | |
| --- | --- | --- | --- |
| `root` | `string` | required | Absolute project root |
| `scan` | `string[]` | required | Globs, relative to `root`, of the files whose names count as uses; a `!` glob excludes |
| `components` | `string[]` | required | Globs, relative to `root`, of component files a small export moves into |
| `lines` | `number` | `60` | The most lines an export moved into its one component has |

```ts
'arch/project-consumers': ['error', {
  root: import.meta.dirname,
  scan: ['{apps,packages}/*/{src,test}/**/*.{ts,tsx}', '!**/routes.tree.ts'],
  components: ['{apps,packages}/*/src/components/**'],
}]
```
