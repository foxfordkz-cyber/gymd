import { test } from '@playwright/test'

// Temporary: records how WebKit orders focus, caret and click after a tap. Removed in the next commit.
const variants = {
  focus: `el.onfocus = () => el.select()`,
  mouseup: `el.onfocus = () => { el.select(); fresh = true }; el.onmouseup = (e) => { if (fresh) e.preventDefault(); fresh = false }`,
  click: `el.onfocus = () => { el.select(); fresh = true }; el.onclick = () => { if (fresh) el.select(); fresh = false }`,
  timeout: `el.onfocus = () => setTimeout(() => el.select())`,
  frame: `el.onfocus = () => requestAnimationFrame(() => el.select())`,
  range: `el.onfocus = () => { fresh = true }; el.onclick = () => { if (fresh) el.setSelectionRange(0, 9); fresh = false }`,
  mousedown: `el.onmousedown = (e) => { if (document.activeElement !== el) { e.preventDefault(); el.focus(); el.select() } }`,
}

for (const how of ['tap', 'click'])
  test('probe ' + how, async ({ page }) => {
    for (const [name, code] of Object.entries(variants)) {
      await page.goto('about:blank')
      await page.setContent('<input value="40" style="font-size:17px;width:90px;height:46px;text-align:center">')
      await page.evaluate((code) => {
        const el = document.querySelector('input')
        window.log = []
        for (const type of 'touchstart touchend pointerdown mousedown focus select pointerup mouseup click selectionchange'.split(' '))
          (type === 'selectionchange' ? document : el).addEventListener(
            type,
            () => window.log.push(type + ' ' + el.selectionStart + '-' + el.selectionEnd),
            true,
          )
        new Function('el', 'let fresh = false;' + code)(el)
      }, code)
      await page.locator('input')[how]()
      await page.waitForTimeout(200)
      const at = await page.evaluate(() => {
        const el = document.querySelector('input')
        return el.selectionStart + '-' + el.selectionEnd
      })
      await page.keyboard.type('52,5')
      const log = await page.evaluate(() => window.log)
      console.log('PROBE', how, name, 'selection', at, 'value', await page.locator('input').inputValue(), log.slice(0, 14).join(' | '))
    }
  })
