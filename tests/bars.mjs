// Draws the bars of a package code, for the tests of the camera. A module is one narrow bar.
const left = '0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011'.split(' ')
const flip = (bits) => bits.replace(/\d/g, (b) => 1 - b)
const back = (bits) => [...bits].reverse().join('')
const order = 'LLLLLL LLGLGG LLGGLG LLGGGL LGLLGG LGGLLG LGGGLL LGLGLG LGLGGL LGGLGL'.split(' ')
const pairs = '00110 10001 01001 11000 00101 10100 01100 00011 10010 01010'.split(' ')
const right = (digits) => [...digits].map((d) => flip(left[d])).join('')

export function bars(code) {
  const quiet = '0'.repeat(12)
  if (code.length === 8)
    return (
      quiet +
      '101' +
      [...code.slice(0, 4)].map((d) => left[d]).join('') +
      '01010' +
      right(code.slice(4)) +
      '101' +
      quiet
    )
  if (code.length === 14) {
    let bits = '1010'
    for (let i = 0; i < 14; i += 2)
      for (let k = 0; k < 5; k++)
        bits += (pairs[code[i]][k] === '1' ? '111' : '1') + (pairs[code[i + 1]][k] === '1' ? '000' : '0')
    return quiet + bits + '11101' + quiet
  }
  const digits = code.padStart(13, '0')
  const first = [...digits.slice(1, 7)].map((d, i) =>
    order[digits[0]][i] === 'L' ? left[d] : back(flip(left[d])),
  )
  return quiet + '101' + first.join('') + '01010' + right(digits.slice(7)) + '101' + quiet
}
