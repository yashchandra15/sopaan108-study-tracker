// Run only with the local fixture and test build described in docs/STUDY-COMPANION.md.
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
const require = createRequire(import.meta.url)
const { chromium } = require('playwright-core')
const url = 'http://127.0.0.1:3122'
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH })
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, timezoneId: 'Asia/Kolkata' })
  const page = await context.newPage()
  const uid = '8be650d4-6c02-46f0-9d25-3dd88cbba759',
    exp = Math.floor(Date.now() / 1000) + 86400
  const encode = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const token = [
    { alg: 'HS256', typ: 'JWT' },
    { sub: uid, role: 'authenticated', exp, iat: exp - 86400 },
    'local',
  ]
    .map(encode)
    .join('.')
  await page
    .context()
    .addCookies([
      {
        name: 'sb-localhost-auth-token',
        value:
          'base64-' +
          encode({
            access_token: token,
            expires_at: exp,
            refresh_token: 'local',
            token_type: 'bearer',
            user: { id: uid },
          }),
        url,
      },
    ])
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  const btn = (name) => page.getByRole('button', { name, exact: true }).first()
  const fits = async (name) => {
    const [w, doc] = await page.evaluate(() => [innerWidth, document.documentElement.scrollWidth])
    assert.equal(doc, w, name + ' overflow at ' + w)
    console.log(name, w, 'OK')
  }
  await page.goto(url)
  await btn('Start Focus').waitFor()
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') })
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme })
    await page.waitForFunction((s) => document.documentElement.dataset.theme === s, colorScheme)
    for (const width of [320, 375, 425, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: width < 500 ? 850 : 960 })
      await page.waitForTimeout(400)
      await fits(colorScheme)
      if (process.env.CAPTURE_DIR && [375, 1440].includes(width))
        await page.screenshot({ path: process.env.CAPTURE_DIR + '/' + colorScheme + width + '.png' })
      if (width === 1440) {
        const violations = await page.evaluate(async () =>
          (
            await window.axe.run(document, {
              runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa'] },
            })
          ).violations.map((x) => [x.id, x.nodes.map((n) => n.target)]),
        )
        assert.deepEqual(violations, [])
        console.log('axe', colorScheme, 'OK')
      }
    }
  }
  await page.setViewportSize({ width: 320, height: 830 })
  await btn('Focus Mode').click()
  await page.reload()
  await btn('Exit Focus Mode').click()
  await btn('Generate revised study plan').click()
  await btn('Preview plan').click()
  await fits('preview')
  await btn('Cancel').click()
  for (const name of [
    'Study backlog',
    'Weekly reports',
    'Exam readiness',
    'Study heatmap',
    'Mistake notebook',
    'Progress',
    'Focus Timer',
    'Dashboard',
  ]) {
    await btn('Menu').click()
    await page.locator('aside').getByRole('button', { name, exact: true }).click()
    await page.waitForTimeout(450)
    await fits(name)
    if (name === 'Study heatmap') {
      const selected = page.locator('.activity-calendar button[aria-pressed=true]')
      const date = await selected.getAttribute('data-day')
      await selected.press('ArrowLeft')
      assert.notEqual(await selected.getAttribute('data-day'), date)
    }
    if (name === 'Mistake notebook') {
      await btn('Add mistake').click()
      await fits('add mistake')
      await btn('Cancel').click()
    }
  }
  await page.setViewportSize({ width: 1440, height: 960 })
  const second = await page.context().newPage()
  await second.goto(url)
  await second.locator('#active-goal').selectOption('5')
  await second.getByText('Goal switched', { exact: true }).waitFor()
  await page.bringToFront()
  await page.evaluate(() => window.dispatchEvent(new Event('focus')))
  await page.waitForFunction(() => document.querySelector('#active-goal')?.value === '5')
  await second.close()
  await page.locator('#active-goal').selectOption('4')
  await page.locator('.next').getByText('Process synchronization').waitFor()
  console.log('two-tab plan refresh OK')
  await btn('Start Focus').click()
  await btn('Pause').click()
  await btn('Resume').click()
  await page.waitForTimeout(1500)
  await btn('Finish & save').click()
  await page.waitForTimeout(700)
  await btn('Dashboard').click()
  await btn('Continue studying').click()
  await btn('Pause').waitFor()
  assert.deepEqual(errors, [])
  console.log('timer start, pause, resume, finish and continue OK')
} finally {
  await browser.close()
}
