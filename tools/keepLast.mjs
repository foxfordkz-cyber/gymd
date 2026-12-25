// For some seconds after a deploy a phone can still get the page of the version before, which asks for
// the scripts and the styles of that version. An open page asks for its later screens as well. They stay
// on the server for the last three deploys.
//   npm run deploy runs this between the build and the upload.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const MOST = 3

// `dist` is the new build, `store` remembers the files of the deploys before it.
export function keepLast(dist, store) {
  mkdirSync(store, { recursive: true })
  const list = join(store, 'deploys.json')
  const before = existsSync(list) ? JSON.parse(readFileSync(list, 'utf8')) : []
  const built = readdirSync(join(dist, 'assets')).filter((name) => /\.(js|css)$/.test(name))
  for (const name of before.flat())
    if (!existsSync(join(dist, 'assets', name)) && existsSync(join(store, name)))
      copyFileSync(join(store, name), join(dist, 'assets', name))
  for (const name of built) copyFileSync(join(dist, 'assets', name), join(store, name))
  // The same build deployed twice is one deploy.
  const deploys = [built, ...before.filter((names) => names.join() !== built.join())].slice(0, MOST)
  writeFileSync(list, JSON.stringify(deploys))
  return deploys
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href)
  console.log('Kept deploys: ' + keepLast('dist', '.deployed').length)
