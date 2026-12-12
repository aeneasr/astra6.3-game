import assert from 'node:assert/strict'
import test from 'node:test'
import { chromium } from 'playwright'
import { createServer } from 'vite'

async function placeTag(t, hasTouch) {
  const server = await createServer({
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  })
  t.after(() => server.close())
  await server.listen()
  const browser = await chromium.launch({ channel: 'chromium', args: ['--enable-gpu'] })
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 960, height: 540 }, hasTouch })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto(server.resolvedUrls.local[0])
  assert.deepEqual(errors, [], 'The game must start without browser errors')

  const pulse = page.getByRole('button', { name: 'pulse', pressed: true })
  await pulse.waitFor()
  if (hasTouch) await page.getByRole('button', { name: 'Pause' }).waitFor()
  await page.keyboard.press('2')
  await page.getByRole('button', { name: 'tag', pressed: true }).waitFor()
  await page.mouse.click(480, 270)
  await page.locator('#trigger').getByText(/^1\//).waitFor()
  return { page, pulse, errors }
}

test('a quick click plants a tag and holding X rebuilds the damaged district', async t => {
  const { page, pulse, errors } = await placeTag(t, false)
  await page.keyboard.press('e')
  await page.locator('#trigger').waitFor({ state: 'hidden' })

  await page.keyboard.press('p')
  const summary = page.locator('#summary')
  await summary.waitFor()
  const damage = await summary.textContent()
  assert.match(damage, /[1-9]\d* objects? broken/)
  await page.keyboard.press('h')
  const guide = page.getByRole('heading', { name: 'Field guide' })
  await guide.waitFor()
  await page.keyboard.press('x', { delay: 900 })
  assert.ok(await guide.isVisible(), 'The field guide must ignore rebuild requests')
  await page.keyboard.press('Escape')
  await summary.waitFor()
  assert.equal(await summary.textContent(), damage)

  await page.keyboard.down('x')
  await page.getByText('District rebuilt').waitFor()
  await page.keyboard.up('x')
  await pulse.waitFor()
  await page.keyboard.press('p')
  await summary.waitFor()
  assert.equal(await summary.textContent(), '0 / 3 cells recovered · 0 objects broken')
  assert.deepEqual(errors, [])
})

test('a touch screen accepts the first mouse click and a tap can pause the game', async t => {
  const { page, errors } = await placeTag(t, true)
  await page.touchscreen.tap(480, 270)
  await page.getByRole('button', { name: 'Trigger tags' }).getByText('1').waitFor()
  await page.getByRole('button', { name: 'Pause' }).tap()
  await page.getByRole('heading', { name: 'Paused' }).waitFor()
  assert.deepEqual(errors, [])
})
