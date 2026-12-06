import { readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import { spawnSync } from 'node:child_process'

function collectTests(dir, acc = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      collectTests(full, acc)
    } else if (entry.isFile() && entry.name.endsWith('.test.ts')) {
      acc.push(relative(process.cwd(), full))
    }
  }
  return acc
}

const extraArgs = process.argv.slice(2)
const testFiles = extraArgs.length > 0 ? extraArgs : collectTests(join(process.cwd(), 'src')).sort()

if (testFiles.length === 0) {
  console.error('No test files found under src/')
  process.exit(1)
}

const tsxCli = join(process.cwd(), 'node_modules', 'tsx', 'dist', 'cli.mjs')
const result = spawnSync(
  process.execPath,
  [
    tsxCli,
    '--tsconfig',
    'tsconfig.test.json',
    '--import',
    './scripts/test-assets.mjs',
    '--test',
    '--test-force-exit',
    ...testFiles,
  ],
  { stdio: 'inherit' },
)

process.exit(result.status ?? 1)
