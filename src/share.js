import { back, front } from './outline.js'
import { num } from './day.js'
import { lang, t } from './lang.js'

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

// The road to the flag, for a training or a week without exercises: [path, colour, width of a line].
const WAY = 'M-6 128C60 134 70 98 132 104C194 110 186 128 246 116C296 106 250 84 312 74'
const SCENE = [
  ['M0 -60h350v200H0z', '#cfe0f5'],
  ['M197 40a17 17 0 1 0 34 0a17 17 0 1 0 -34 0z', '#f7b04a'],
  ['M-20 120l60-58 30 20 44-40 60 66z', '#b4c6e2'],
  ['M92 108l46-32 26 8 44-62 48 48 30-28 74 50v48H92z', '#9db4d6'],
  ['M208 22l48 48 30-28 74 50v48H214c14-40 10-80-6-118z', '#86a1ca'],
  ['M208 22l19 19-9 7-8-6-9 8-9-9zM286 42l19 13-10 5-9-5-8 4-7-5z', '#fff'],
  ['M-10 100c60-26 110-18 160-2s130-34 210-22v80H-10z', '#dc9a5e'],
  ['M-10 122c70-18 120-6 180 2s110-18 190-14v40H-10z', '#c67f43'],
  [WAY, '#a5622d', 13],
  [WAY, '#fff', 9],
  ['M322 72V36', '#17181b', 3],
  ['M323 36l20 7-20 8z', '#d9303c'],
  ['M299 78l-4 10M301 78l5 9', '#17181b', 4],
  ['M295 66c0-3 2-5 5-5s5 2 5 5v12h-10z', '#d9303c'],
  ['M303 66l6-8M296 66l-7-7', '#d9303c', 3.5],
  ['M295 56a5 5 0 1 0 10 0a5 5 0 1 0 -10 0z', '#f0c39c'],
  ['M295 56c0-4 2-6 5-6s5 2 5 5z', '#17181b'],
]
function drawRoad(ctx) {
  const k = W / 350
  ctx.save()
  ctx.translate(0, H - 140 * k)
  ctx.scale(k, k)
  ctx.lineCap = 'round'
  for (const [d, colour, width] of SCENE) {
    ctx.fillStyle = ctx.strokeStyle = colour
    ctx.lineWidth = width
    if (width) ctx.stroke(new Path2D(d))
    else ctx.fill(new Path2D(d))
  }
  ctx.restore()
}

// The picture contains only what the summary screen shows: no name, food or body weight.
export async function drawDay({ title, date, facts, day, tone }) {
  const letters = lang === 'kk' ? 'Жұқа әғңөүһі 82,5' : 'Грудь 82,5'
  await Promise.all([
    document.fonts.load(`800 100px ${display}`, letters),
    document.fonts.load(`500 34px ${plain}`, letters),
  ])
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  // The Russian shapes of т, д and г, see plate-kk.css.
  ctx.lang = 'ru'
  const worked = [...front, ...back].some(([muscle]) => muscle !== 'hair' && tone(muscle))
  ctx.fillStyle = worked ? '#e6e8eb' : '#cfe0f5'
  ctx.fillRect(0, 0, W, H)
  if (!worked) drawRoad(ctx)
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#5f636b'
  ctx.font = `500 36px ${plain}`
  ctx.fillText(t(date), 72, 112)
  ctx.textAlign = 'right'
  ctx.fillText('gymd', W - 72, 112)
  ctx.textAlign = 'left'

  ctx.fillStyle = '#17181b'
  ctx.font = `800 150px ${display}`
  let y = 252
  for (const line of lines(ctx, t(title), W - 144).slice(0, 2)) {
    ctx.fillText(line, 68, y)
    y += 132
  }

  // Facts on the left, the body on the right.
  y += 16
  for (const [value, name] of facts.slice(0, 4)) {
    ctx.fillStyle = '#17181b'
    ctx.font = `800 124px ${display}`
    ctx.fillText(t(String(value)), 70, y + 84)
    ctx.fillStyle = '#5f636b'
    ctx.font = `500 34px ${plain}`
    ctx.fillText(t(name), 72, y + 130)
    y += 186
  }
  const height = day.records.length ? 700 : 860
  const top = 400
  const wide = (height * 484) / 1240
  if (worked) {
    drawBody(ctx, front, 120, W - 100 - 2 * wide, top, height, tone)
    drawBody(ctx, back, 844, W - 76 - wide, top, height, tone)
  }

  const best = day.records.slice(0, 2)
  best.forEach((r, i) => {
    const at = H - 72 - (best.length - i) * 104
    ctx.fillStyle = '#edb51c'
    ctx.beginPath()
    ctx.roundRect(72, at, W - 144, 92, 20)
    ctx.fill()
    ctx.fillStyle = '#17181b'
    ctx.font = `600 34px ${plain}`
    let name = t('Рекорд · ' + r.name)
    while (ctx.measureText(name).width > 620) name = name.slice(0, -2) + '…'
    ctx.fillText(name, 104, at + 58)
    ctx.font = `800 64px ${display}`
    ctx.textAlign = 'right'
    ctx.fillText(
      t(r.kg > 0 ? num(r.kg) + ' × ' + r.reps : r.reps + (r.timed ? ' сек' : ' повт.')),
      W - 104,
      at + 67,
    )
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
