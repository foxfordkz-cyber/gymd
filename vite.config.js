import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const publicFiles = ['icon-192.png', 'icon.svg', 'manifest.webmanifest', 'start.js']

// Emits /sw.js with the exact file list of this build. Any changed file changes VERSION.
function serviceWorker() {
  return {
    name: 'gymd-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_, bundle) {
      const hash = createHash('sha256')
      const built = Object.values(bundle)
        .filter(({ fileName }) => /\.(js|css)$|-(cyrillic|latin)-wght-/.test(fileName))
        .sort((a, b) => a.fileName.localeCompare(b.fileName))
      for (const file of built) hash.update(file.fileName).update(file.code ?? file.source)
      for (const name of [
        ...readdirSync('public')
          .sort()
          .map((f) => 'public/' + f),
        'index.html',
      ])
        hash.update(readFileSync(name))
      const files = ['/', ...publicFiles.map((f) => '/' + f), ...built.map((f) => '/' + f.fileName)]
      const source = readFileSync('src/sw.js', 'utf8')
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `const VERSION = '${hash.update(source).digest('hex').slice(0, 16)}'
const FILES = ${JSON.stringify(files)}
${source}`,
      })
    },
  }
}

// Which version a phone shows, for a message about a fault. It stands in the page and not in a script, so a
// script that has not changed keeps its name and the phone keeps the file.
function version() {
  let content = 'dev'
  try {
    content = execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim()
  } catch {
    // Built from an archive without git.
  }
  return {
    name: 'gymd-version',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'version', content }, injectTo: 'head' }],
  }
}

// Inlined data: URLs would need a weaker Content-Security-Policy than public/_headers sets.
// Elements are made by src/jsx, which spells their texts in the chosen language.
const text = fileURLToPath(new URL('src/jsx', import.meta.url))
export default {
  build: {
    assetsInlineLimit: 0,
    // React stays the same from one version of the site to the next, so a phone keeps its file. Whatever
    // the first screen needs is one more file, see src/later.jsx for the others.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 1 },
            { name: 'first', test: /[\\/]src[\\/]main\.jsx$/ },
          ],
        },
      },
    },
  },
  oxc: { jsx: { runtime: 'automatic', importSource: 'gymd-text' } },
  resolve: { alias: { 'gymd-text': text } },
  plugins: [version(), serviceWorker()],
}
