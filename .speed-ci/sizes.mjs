// node sizes.mjs <repo> [outDir]: builds and lists modules per chunk
import { gzipSync } from 'node:zlib'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
const [repo, out] = process.argv.slice(2)
process.chdir(repo)
const { build } = await import(pathToFileURL(join(repo, 'node_modules/vite/dist/node/index.js')).href)
const result = await build({ root: repo, logLevel: 'warn', build: { outDir: out, emptyOutDir: true } })
const rows = []
for (const f of result.output) {
  const code = f.code ?? f.source
  rows.push({ file: f.fileName, bytes: Buffer.byteLength(code), gzip: /\.(js|css)$/.test(f.fileName) ? gzipSync(code).length : null, entry: f.isEntry, imports: f.imports, dynamic: f.dynamicImports,
    modules: f.modules && Object.entries(f.modules).map(([id, m]) => [id.replace(/\\/g,'/').replace(/.*(node_modules|gymd-fast)\//, ''), m.renderedLength ?? m.code?.length]).sort((a, b) => b[1] - a[1]) })
}
rows.sort((a, b) => b.bytes - a.bytes)
writeFileSync(process.env.STATS || out + '.json', JSON.stringify(rows, null, 1))
for (const r of rows.filter((r) => r.gzip)) console.log(r.file, r.bytes, r.gzip, r.entry ? 'ENTRY' : '', r.imports?.length ? 'imports ' + r.imports.join(' ') : '')
