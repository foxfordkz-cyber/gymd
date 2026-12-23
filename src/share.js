import { back, front } from './outline.js'
import { num } from './day.js'
import { inWords } from './gym.js'

const W = 1080,
  H = 1350
const display = "'Sofia Sans Extra Condensed Variable'",
  plain = "'Onest Variable'"

// Breaks a title into lines that fit the width.
function lines(ctx, text, width) {
  const out = ['']
  for (const word of text.split(' ')) {
    const longer = (out.at(-1) + ' ' + word).trim()
    if (ctx.measureText(longer).width > width && out.at(-1)) out.push(word)
    else out[out.length - 1] = longer
  }
  return out
}

function drawBody(ctx, parts, left, x, y, height, tone) {
  const k = height / 1240
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(k, k)
  ctx.translate(-left, -110)
  for (const [muscle, outlines] of parts) {
    const kind = tone(muscle)
    ctx.fillStyle =
      muscle === 'hair'
        ? '#3b3e44'
        : kind === 'main'
          ? '#c8202d'
          : kind === 'help'
            ? '#e79aa0'
            : '#aeb4bd'
    for (const d of outlines) ctx.fill(new Path2D(d))
  }
  ctx.restore()
}

// The picture contains only what the summary screen shows: no name, food or body weight.
export async function drawDay({ title, date, facts, day, tone }) {
  await Promise.all([
    document.fonts.load(`800 100px ${display}`, 'Грудь 82,5'),
    document.fonts.load(`500 34px ${plain}`, 'подход 2'),
  ])
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#e6e8eb'
  ctx.fillRect(0, 0, W, H)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#5f636b'
  ctx.font = `500 36px ${plain}`
  ctx.fillText(date, 72, 112)
  ctx.textAlign = 'right'
  ctx.fillText('gymd', W - 72, 112)
  ctx.textAlign = 'left'

  ctx.fillStyle = '#17181b'
  ctx.font = `800 150px ${display}`
  let y = 252
  for (const line of lines(ctx, title, W - 144).slice(0, 2)) {
    ctx.fillText(line, 68, y)
    y += 132
  }

  // Facts on the left, the body on the right.
  y += 16
  for (const [value, name] of facts.slice(0, 4)) {
    ctx.fillStyle = '#17181b'
    ctx.font = `800 124px ${display}`
    ctx.fillText(String(value), 70, y + 84)
    ctx.fillStyle = '#5f636b'
    ctx.font = `500 34px ${plain}`
    ctx.fillText(name, 72, y + 130)
    y += 186
  }
  const height = day.records.length ? 700 : 860
  const top = 400
  const wide = (height * 484) / 1240
  drawBody(ctx, front, 120, W - 100 - 2 * wide, top, height, tone)
  drawBody(ctx, back, 844, W - 76 - wide, top, height, tone)

  const best = day.records.slice(0, 2)
  best.forEach((r, i) => {
    const at = H - 72 - (best.length - i) * 104
    ctx.fillStyle = '#edb51c'
    ctx.beginPath()
    ctx.roundRect(72, at, W - 144, 92, 20)
    ctx.fill()
    ctx.fillStyle = '#17181b'
    ctx.font = `600 34px ${plain}`
    let name = 'Рекорд · ' + r.name
    while (ctx.measureText(name).width > 620) name = name.slice(0, -2) + '…'
    ctx.fillText(name, 104, at + 58)
    ctx.font = `800 64px ${display}`
    ctx.textAlign = 'right'
    const result = r.kg > 0 && !r.seconds ? num(r.kg) + ' × ' + r.reps : inWords(r, r.seconds)
    ctx.fillText(result, W - 104, at + 67)
    ctx.textAlign = 'left'
  })
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/png'))
  if (!blob) throw new Error('Не получилось собрать картинку. Попробуй ещё раз.')
  return blob
}

export async function sharePicture(blob, name) {
  const file = new File([blob], name, { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return ''
    } catch (e) {
      if (e.name === 'AbortError') return ''
      // Some browsers refuse to share after a pause. The file can still be saved.
    }
  }
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 60000)
  return 'Картинка сохранена в загрузки.'
}
