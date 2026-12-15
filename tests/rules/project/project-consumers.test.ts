import { describe, it } from 'vitest'
import { projectConsumers } from '../../../src/rules/project/project-consumers.ts'
import { testerRun } from '../../utils/tester.utils.ts'

const options = { root: '<root>', scan: ['src/**/*.{ts,tsx}', '!src/routes.tree.ts'], components: ['src/components/**'] }

describe('arch/project-consumers', () => {
  it.each([
    {
      name: 'an export two files use passes',
      filename: 'src/constants/app.constants.ts',
      code: 'export const appLimit = 10',
      files: { 'src/components/a.tsx': 'appLimit', 'src/components/b.tsx': 'appLimit' },
      options,
    },
    {
      name: 'an export its own file uses passes',
      filename: 'src/constants/app.constants.ts',
      code: 'export const appLimit = 10\nexport const appMax = appLimit * 2',
      files: { 'src/services/a.ts': 'appMax' },
      options,
    },
    {
      name: 'a helper one service uses passes',
      filename: 'src/services/app.client.ts',
      code: 'export function appFormat() {}',
      files: { 'src/services/b.client.ts': 'appFormat()' },
      options,
    },
    {
      name: 'a type one component uses passes',
      filename: 'src/types/app.types.ts',
      code: 'export interface AppParams { id: string }',
      files: { 'src/components/a.tsx': 'AppParams' },
      options,
    },
    {
      name: 'a helper reading a browser global passes',
      filename: 'src/services/app.client.ts',
      code: "export const appRead = () => localStorage.getItem('a')",
      files: { 'src/components/a.tsx': 'appRead()' },
      options,
    },
    {
      name: 'a constant longer than lines passes',
      filename: 'src/constants/app.constants.ts',
      code: 'export const appList = [\n  1,\n  2,\n]',
      files: { 'src/components/a.tsx': 'appList' },
      options: { ...options, lines: 3 },
    },
    {
      name: 'an export nothing uses',
      filename: 'src/constants/app.constants.ts',
      code: 'export const appLimit = 10',
      files: { 'src/components/a.tsx': 'other', 'src/routes.tree.ts': 'appLimit' },
      options,
      errors: ["'appLimit' is exported but no scanned file uses it; delete it."],
    },
    {
      name: 'a type nothing uses',
      filename: 'src/types/app.types.ts',
      code: 'export type AppId = string',
      files: {},
      options,
      errors: ['dead'],
    },
    {
      name: 'a small constant one component uses',
      filename: 'src/constants/app.constants.ts',
      code: 'export const appLimit = 10',
      files: { 'src/components/a.tsx': 'appLimit' },
      options,
      errors: ["'appLimit' (1 lines) is only used in src/components/a.tsx; move it into that file."],
    },
    {
      name: 'a small helper one component uses',
      filename: 'src/services/app.client.ts',
      code: 'export function appFormat(value: string) {\n  return value.trim()\n}',
      files: { 'src/components/a.tsx': 'appFormat()' },
      options,
      errors: ['solo'],
    },
  ])('$name', (row) => testerRun(projectConsumers, row))
})
