// Type-checks every ```ts / ```tsx code block in docs/ against the real
// zustand, react and immer packages, and reports errors as doc file:line.
//
// - A block with `title="src/store.ts"` is written to that path, so other
//   blocks on the same page can import it (`./store`, `@/store`). When a page
//   shows a new version of a file it already showed, a new "scene" starts that
//   holds the latest version of every file seen so far.
// - Blocks without a title are compiled as standalone modules.
// - Blocks that are intentionally partial (fragments, signatures, pseudo-code)
//   opt out with `nocheck` in the fence meta: ```ts nocheck
//   GitHub and Rspress ignore the extra word, so the docs render the same.
// - Third-party packages we don't install are typed `any` (see SHIMS below).
//
// Usage: node scripts/check-examples.mjs [--keep]   (--keep leaves the generated files
// in node_modules/.cache/doc-examples-<pid> for debugging)
import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const docsDir = join(root, 'docs')
const outDir = join(root, 'node_modules', '.cache', `doc-examples-${process.pid}`)
const tsc = join(root, 'node_modules', '.bin', 'tsc')

// Packages the examples use that this repo doesn't install. Their exports are `any`.
const SHIMS = [
  '@fastify/deepmerge',
  '@react-native-async-storage/async-storage',
  '@reduxjs/toolkit',
  '@testing-library/jest-dom',
  '@testing-library/jest-dom/vitest',
  '@testing-library/react',
  '@testing-library/user-event',
  'express',
  'idb-keyval',
  'jotai',
  'next',
  'next/app',
  'next/font/google',
  'react-redux',
  'recoil',
  'redux',
  'superjson',
  'ts-jest',
  'valtio',
  'vite',
  'vitest',
  'vitest/config',
  'vitest/globals',
]
const SHIM_SOURCE = `${SHIMS.map((m) => `declare module '${m}'`).join('\n')}
declare module '*.css'
declare const describe: any, it: any, test: any, expect: any, vi: any, jest: any
declare const beforeEach: any, afterEach: any, beforeAll: any, afterAll: any
`

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(p)
    else if (/\.mdx?$/.test(entry.name)) yield p
  }
}

const FENCE = /^(\s*)(`{3,})(\w+)?(.*)$/
const scenes = [] // { dir, files: Map<path, block> }
const blocks = new Map() // absolute generated path -> { doc, startLine, offset }

for (const file of walk(docsDir)) {
  const doc = relative(root, file)
  const pageDir = doc.replace(/\.mdx?$/, '').replace(/[^\w-]+/g, '_')
  const lines = readFileSync(file, 'utf8').split('\n')
  let scene = null
  let untitled = 0
  const newScene = (carry) => {
    scene = { dir: join(outDir, `${pageDir}__${scenes.length}`), files: new Map(carry) }
    scenes.push(scene)
  }
  for (let i = 0; i < lines.length; i++) {
    const open = lines[i].match(FENCE)
    if (!open) continue
    const [, indent, ticks, lang = '', meta] = open
    let j = i + 1
    while (j < lines.length && !lines[j].trimStart().startsWith(ticks)) j++
    if ((lang === 'ts' || lang === 'tsx') && !/\bnocheck\b/.test(meta)) {
      const body = lines
        .slice(i + 1, j)
        .map((l) => (l.startsWith(indent) ? l.slice(indent.length) : l))
        .join('\n')
      const title = meta.match(/title="([^"]+)"/)?.[1]
      const path = title ?? `__example_${untitled++}.${lang}`
      if (!scene || (title && scene.files.has(path))) newScene(scene?.files ?? [])
      // A block without its own exports would otherwise be a global script.
      scene.files.set(path, { doc, startLine: i + 2, body: `${body}\nexport {}\n` })
    }
    i = j
  }
}

rmSync(outDir, { recursive: true, force: true })
mkdirSync(outDir, { recursive: true })
writeFileSync(join(outDir, 'shims.d.ts'), SHIM_SOURCE)

for (const scene of scenes) {
  for (const [path, block] of scene.files) {
    const abs = join(scene.dir, path)
    mkdirSync(dirname(abs), { recursive: true })
    writeFileSync(abs, block.body)
    blocks.set(abs, block)
  }
  writeFileSync(
    join(scene.dir, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        target: 'es2022',
        lib: ['dom', 'dom.iterable', 'es2023'],
        module: 'esnext',
        moduleResolution: 'bundler',
        jsx: 'react-jsx',
        strict: true,
        noEmit: true,
        skipLibCheck: true,
        allowImportingTsExtensions: true,
        types: ['node'],
        paths: { '@/*': ['./src/*', './*'] },
      },
      include: ['**/*.ts', '**/*.tsx', '../shims.d.ts'],
    }),
  )
}

// Each scene has its own tsconfig, so pages cannot see each other's files.
const errors = []
let checked = 0
for (const scene of scenes) {
  checked += [...scene.files.values()].length
  let output = ''
  try {
    execFileSync(tsc, ['-p', scene.dir, '--pretty', 'false'], { encoding: 'utf8' })
  } catch (error) {
    output = String(error.stdout ?? '') + String(error.stderr ?? '')
  }
  for (const line of output.split('\n')) {
    const m = line.match(/^(.+?)\((\d+),(\d+)\): (error TS\d+: .*)$/)
    if (!m) {
      if (line.trim() && !line.startsWith(' ')) errors.push(line)
      continue
    }
    const block = blocks.get(join(scene.dir, m[1].replace(/^.*?__\d+\//, '')))
    const where = block
      ? `${block.doc}:${block.startLine + Number(m[2]) - 1}:${m[3]}`
      : `${m[1]}:${m[2]}:${m[3]}`
    errors.push(`${where} ${m[4]}`)
  }
}

if (!process.argv.includes('--keep')) rmSync(outDir, { recursive: true, force: true })

const unique = [...new Set(errors)]
console.log(`Checked ${checked} TypeScript examples in ${scenes.length} groups.`)
if (unique.length) {
  console.log(unique.join('\n'))
  console.log(
    `\n${unique.length} error(s). Fix the example, or mark an intentional fragment with \`nocheck\`.`,
  )
  process.exit(1)
}
console.log('All examples type-check.')
