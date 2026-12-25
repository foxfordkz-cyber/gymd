// Lists every Russian text of the site, the way it reaches the screen: `{}` stands for a value.
//   node tools/words.mjs            all texts by file
//   node tools/words.mjs --missing  only those without a Kazakh text
import { readFileSync, readdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { parseSync, Visitor } from 'rolldown/utils'

const russian = /[А-Яа-яЁё]/
const kazakh = /[әғқңөұүһі]/i
const pattern = /\\[dpsb]|\(\?|\$\d/
const tidy = (text) => text.replace(/[\s\u00a0]+/g, ' ').trim()

// A chain of 'text ' + value + ' text' and a template literal read the same.
function flat(node) {
  if (node.type === 'Literal') return typeof node.value === 'string' ? [node.value] : [null]
  if (node.type === 'TemplateLiteral')
    return node.quasis.flatMap((q, i) => (i ? [null, q.value.cooked] : [q.value.cooked]))
  if (node.type === 'BinaryExpression' && node.operator === '+')
    return [...flat(node.left), ...flat(node.right)]
  if (node.type === 'ParenthesizedExpression') return flat(node.expression)
  return [null]
}
const joined = (parts) => tidy(parts.map((part) => part ?? '{}').join('')).replace(/(\{\})+/g, '{}')

// JSX drops line breaks with the spaces around them.
const jsxText = (raw) =>
  raw
    .split(/\r?\n/)
    .map((line, i, all) => (i ? line.trimStart() : line).replace(i < all.length - 1 ? /\s+$/ : /$^/, ''))
    .filter(Boolean)
    .join(' ')
    .replaceAll('&nbsp;', ' ')

export function wordsOf(file, source) {
  const found = new Set()
  const inside = new Set()
  const add = (text) =>
    russian.test(text) && !kazakh.test(text) && !pattern.test(text) && found.add(text)
  const chain = (node) => {
    if (inside.has(node)) return
    add(joined(flat(node)))
    const mark = (n) => {
      inside.add(n)
      if (n.type === 'BinaryExpression') (mark(n.left), mark(n.right))
      if (n.type === 'ParenthesizedExpression') mark(n.expression)
    }
    mark(node)
  }
  const { program } = parseSync(file, source)
  new Visitor({
    ImportDeclaration: (n) => inside.add(n.source),
    Property: (n) => !n.computed && inside.add(n.key),
    BinaryExpression(n) {
      if (n.operator === '+') chain(n)
      else for (const side of [n.left, n.right]) if (side.type === 'Literal') inside.add(side)
    },
    TemplateLiteral: chain,
    Literal: (n) => typeof n.value === 'string' && chain(n),
    'JSXElement:exit'() {},
    JSXElement: (n) => run(n.children),
    JSXFragment: (n) => run(n.children),
  }).visit(program)
  function run(children) {
    let parts = []
    const flush = () => {
      if (parts.some((p) => p != null)) add(joined(parts))
      parts = []
    }
    for (const child of children) {
      if (child.type === 'JSXText') parts.push(jsxText(child.value))
      else if (child.type === 'JSXExpressionContainer') {
        if (child.expression.type === 'JSXEmptyExpression') continue
        parts.push(...flat(child.expression))
      } else flush()
    }
    flush()
  }
  return [...found]
}

// Texts that only the program reads: patterns of pasted plans and of questions, instructions and tools for
// Claude, food data. The lines of the pet hold both languages themselves.
const unseen = new Set([
  'goalWords.js',
  'weekText.js',
  'kazakh.js',
  'kazakhLifts.js',
  'outline.js',
  'foodTable.js',
  'foodWords.js',
  'kazakhFoods.js',
  'sw.js',
  'ai.js',
  'askedAbout.js',
  'careWords.js',
  'plain.js',
  'chatRules.js',
  'chatTools.js',
  'courseWeek.js',
  'eatWords.js',
  'foodSaid.js',
  'numbers.js',
  'looseWords.js',
  'kk.js',
  'kkAccount.js',
  'kkDates.js',
  'translate.js',
  'petLines.js',
])
export function allWords(root = new URL('..', import.meta.url)) {
  const files = ['src/', 'server/'].flatMap((dir) =>
    readdirSync(new URL(dir, root))
      .filter((name) => /\.jsx?$/.test(name) && !unseen.has(name))
      .map((name) => dir + name),
  )
  return Object.fromEntries(
    files
      .map((file) => [file, wordsOf(file, readFileSync(new URL(file, root), 'utf8'))])
      .filter(([, list]) => list.length),
  )
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { default: known } = await import('../src/kk.js')
  const missing = process.argv.includes('--missing')
  for (const [file, all] of Object.entries(allWords())) {
    const list = missing ? all.filter((text) => !(text in known)) : all
    if (!list.length) continue
    console.log('\n' + file + ' ' + list.length)
    if (!process.argv.includes('--count')) for (const text of list) console.log('  ' + text)
  }
}
