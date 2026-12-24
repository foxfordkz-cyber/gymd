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
      // The coaching cards wait until somebody needs them, then they are kept too.
      const isLater = ({ moduleIds = [] }) => moduleIds.some((id) => /[\\/]src[\\/]cards[\\/]/.test(id))
      const paths = (list) => list.map((f) => '/' + f.fileName)
      const files = ['/', ...publicFiles.map((f) => '/' + f), ...paths(built.filter((f) => !isLater(f)))]
      const source = readFileSync('src/sw.js', 'utf8')
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: `const VERSION = '${hash.update(source).digest('hex').slice(0, 16)}'
const FILES = ${JSON.stringify(files)}
const LATER = ${JSON.stringify(paths(built.filter(isLater)))}
${source}`,
      })
    },
  }
}

// What a source says and when it was opened is for the authors, the page shows only the link.
function shortCards() {
  return {
    name: 'gymd-short-cards',
    apply: 'build',
    enforce: 'pre',
    transform(code, id) {
      if (!/[\\/]src[\\/]cards[\\/](training|food-recovery)\.json$/.test(id)) return null
      const cards = JSON.parse(code).map((card) => ({
        ...card,
        sources: card.sources.map(({ says, kind, opened, ...source }) => source),
      }))
      return { code: JSON.stringify(cards), map: null }
    },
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
  plugins: [shortCards(), serviceWorker()],
}
