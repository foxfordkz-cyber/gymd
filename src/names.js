// Names are compared without case, extra spaces and the difference between е and ё.
const plainNames = new Map()
export function exercise(name) {
  if (typeof name !== 'string') return ''
  if (!plainNames.has(name)) {
    if (plainNames.size > 2000) plainNames.clear()
    const plain = name.normalize('NFC').toLowerCase().replaceAll('ё', 'е').trim().replace(/\s+/g, ' ')
    plainNames.set(name, plain)
  }
  return plainNames.get(name)
}
