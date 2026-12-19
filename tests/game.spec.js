import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'

test('the production splash paints before the game bundle arrives', async ({ page }) => {
  const html = await readFile(new URL('../dist/index.html', import.meta.url))
  let resume
  const server = createServer((req, res) => {
    if (req.url !== '/') return res.writeHead(404).end()
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': html.length })
    res.write(html.subarray(0, 4096))
    resume = () => res.end(html.subarray(4096))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  try {
    await page.goto('http://127.0.0.1:' + server.address().port, { waitUntil: 'commit' })
    await expect(page.locator('#loading strong')).toHaveText('Gilt & Lead')
    await expect(page.locator('#loading-status')).toBeVisible()
    await page.waitForFunction(() => performance.getEntriesByName('first-contentful-paint').length > 0)
    resume()
    await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible({ timeout: 15000 })
    await expect(page.locator('#loading')).toBeHidden()
  } finally {
    server.close()
    server.closeAllConnections()
  }
})
test('menu, controls, play, slow, aim, restart and pause', async ({ page }, info) => {
  const errors = []
  page.on('pageerror', (e) => {
    console.error(e)
    errors.push(e.message)
  })
  page.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) console.log(m.text().slice(0, 360))
  })
  await page.goto('/')
  await expect(page.getByText('Start game')).toBeVisible({ timeout: 15000 })
  await page.waitForTimeout(750)
  await page.screenshot({ path: info.outputPath('title.jpg'), quality: 90 })
  await page.getByRole('button', { name: 'How to play' }).click()
  await expect(page.getByText('Right stick')).toBeVisible()
  await expect(page.getByText('Backspace')).toBeVisible()
  await page.screenshot({ path: info.outputPath('controls.jpg'), quality: 90 })
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Start game' }).click()
  await expect(page.locator('#room')).toHaveText('Lobby')
  await page.mouse.move(720, 210)
  await page.waitForTimeout(600)
  await page.screenshot({ path: info.outputPath('floor.jpg'), quality: 90 })
  await page.keyboard.down('Shift')
  await expect(page.locator('body')).toHaveClass(/slow/)
  await page.mouse.down()
  await page.waitForTimeout(380)
  await page.mouse.up()
  await expect(page.locator('#ammo span')).not.toHaveText('16')
  await page.keyboard.down('KeyD')
  await page.keyboard.down('Space')
  await expect(page.locator('#dodge')).toHaveClass(/active/)
  await page.keyboard.up('KeyD')
  await page.screenshot({ path: info.outputPath('dodge.jpg'), quality: 92 })
  await page.keyboard.up('Space')
  await page.keyboard.up('Shift')
  await page.keyboard.press('KeyR')
  await expect(page.locator('#ammo span')).not.toHaveText('16')
  await page.keyboard.press('Backspace')
  await expect(page.locator('#ammo span')).toHaveText('16')
  await expect(page.locator('#dodge')).not.toHaveClass(/recovering/)
  // Press jump first, then tap a direction between frames.
  await page.evaluate(() => {
    for (const code of ['Space', 'KeyA']) {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }))
      document.body.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }))
    }
  })
  await expect(page.locator('#dodge')).toHaveClass(/recovering/)
  await page.keyboard.press('Backspace')
  await page.keyboard.down('w')
  await expect(page.locator('#room')).toHaveText('The Lounge', { timeout: 16000 })
  await page.keyboard.up('w')
  await page.screenshot({ path: info.outputPath('combat.jpg'), quality: 90 })
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Escape')
  await expect(page.getByText('Paused')).toBeVisible()
  await expect(page.locator('#shot-count')).toHaveText('0 / 0')
  await expect(page.locator('#accuracy')).toHaveText('—')
  expect(errors).toEqual([])
})

test('bullet time meter drains, freezes on pause, refills and resets on restart', async ({ page }, info) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start game' }).click()
  const meter = page.getByRole('progressbar', { name: 'Bullet time remaining', includeHidden: true })
  const charge = () => meter.evaluate((el) => el.value)
  const release = page.locator('#release')
  await expect(meter).toBeVisible()
  expect(await charge()).toBe(1)
  await page.keyboard.down('Shift')
  await expect(page.locator('body')).toHaveClass(/slow/)
  await expect.poll(charge).toBeLessThan(0.75)
  await page.screenshot({ path: info.outputPath('bullet-time.jpg'), quality: 90 })
  await expect(release).toBeVisible({ timeout: 9000 })
  await expect(release).toHaveText('Release Shift')
  await expect(page.locator('body')).not.toHaveClass(/slow/)
  await page.keyboard.up('Shift')
  await expect(release).toBeHidden()
  const low = await charge()
  await expect.poll(charge).toBeGreaterThan(low + 0.06)
  await page.keyboard.press('Escape')
  await expect(page.getByText('Paused')).toBeVisible()
  const paused = await charge()
  await page.waitForTimeout(250)
  expect(await charge()).toBe(paused)
  await page.keyboard.press('Escape')
  await page.keyboard.down('Shift')
  await expect(page.locator('body')).toHaveClass(/slow/)
  await page.keyboard.up('Shift')
  await page.keyboard.press('Backspace')
  await expect.poll(charge).toBe(1)
})

test('standard gamepad menus, triggers, sticks and restart', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    window.pad = {
      mapping: 'standard',
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.pad] })
  })
  await page.goto('/')
  await expect(page.getByText('Start game')).toBeVisible({ timeout: 15000 })
  const set = async (buttons = [], axes = [0, 0, 0, 0]) => {
    await page.evaluate(
      async ([buttons, axes]) => {
        pad.axes = axes
        pad.buttons.forEach((b, i) => {
          b.value = Number(buttons.includes(i))
          b.pressed = !!b.value
        })
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
      },
      [buttons, axes],
    )
  }
  await set([13])
  await set([0])
  await set()
  await expect(page.getByText('Right stick')).toBeVisible()
  await set([1])
  await set()
  await set([0])
  await set()
  await expect(page.locator('#room')).toHaveText('Lobby')
  await set([0, 6], [1, 0, 0, -1])
  await expect(page.locator('#dodge')).toHaveClass(/active/)
  await expect.poll(() => page.locator('#recovery').evaluate((el) => el.value)).toBeLessThan(1)
  await set([3])
  await set([5], [0, 0, 0, 1])
  await expect(page.locator('#gun')).toHaveText('Unarmed')
  await set([3])
  await set()
  await set([6, 7], [0, 0, 1, 0])
  await expect(page.locator('body')).toHaveClass(/slow/)
  await expect.poll(() => page.locator('#charge').evaluate((el) => el.value)).toBeLessThan(1)
  await expect(page.locator('#ammo span')).not.toHaveText('16')
  await set([3])
  await set([], [0, -1, 0, -1])
  await expect(page.locator('#ammo span')).toHaveText('16')
  await expect(page.locator('#room')).toHaveText('The Lounge', { timeout: 16000 })
  await set([9])
  await expect(page.getByText('Paused')).toBeVisible()
  expect(errors).toEqual([])
})

test('offline game keeps lobby shots local, then guards react in the lounge', async ({ page }, info) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.context().setOffline(true)
  await page.goto(new URL('../dist/index.html', import.meta.url).href)
  await page.getByRole('button', { name: 'Start game' }).click({ timeout: 15000 })
  await page.mouse.click(508, 694)
  await expect(page.locator('#ammo span')).toHaveText('15')
  await page.waitForTimeout(2050)
  await expect(page.locator('#room')).toHaveText('Lobby')
  await page.keyboard.down('w')
  await expect(page.locator('#room')).toHaveText('The Lounge', { timeout: 16000 })
  await page.keyboard.up('w')
  await page.mouse.click(987, 690)
  await page.screenshot({ path: info.outputPath('engagement.jpg'), quality: 92 })
  await expect(page.getByText('Shot down')).toBeVisible({ timeout: 18000 })
  await expect(page.locator('#accuracy')).toHaveText('0%')
  await expect(page.locator('#elapsed')).toHaveText(/\d+\.\d s/)
  await page.getByRole('button', { name: 'Retry' }).click()
  await expect(page.locator('#ammo span')).toHaveText('16')
  await expect(page.locator('#room')).toHaveText('Lobby')
  expect(errors).toEqual([])
})

test('right click throws the equipped pair and E recovers it without changing the ammo count', async ({
  page,
}, info) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page.getByRole('button', { name: 'Start game' }).click()
  await page.mouse.click(590, 865, { button: 'right' })
  await expect(page.locator('#gun')).toHaveText('Unarmed')
  await page.mouse.click(585, 305)
  await page.keyboard.down('s')
  await expect(page.locator('#take')).toContainText('Pearl & Onyx')
  await page.keyboard.up('s')
  await page.screenshot({ path: info.outputPath('pickup.jpg'), quality: 90 })
  await page.keyboard.press('e')
  await expect(page.locator('#gun')).toHaveText('Pearl & Onyx')
  await expect(page.locator('#ammo span')).toHaveText('16')
  await page.keyboard.press('Backspace')
  await page.mouse.down({ button: 'left' })
  await expect(page.locator('#ammo span')).not.toHaveText('16')
  await page.mouse.down({ button: 'right' })
  await page.mouse.up({ button: 'right' })
  await page.mouse.up({ button: 'left' })
  await expect(page.locator('#gun')).toHaveText('Unarmed')
  expect(errors).toEqual([])
})

for (const [model, name, count] of [
  ['Nell', 'Duet', 2],
  ['Bruno', 'Orchestra', 40],
  ['Vince', 'Revolver', 6],
  ['Slug', 'Baseball bat', null],
]) {
  test(
    'stealing from ' + model + ' transfers the full count and offers the thrown pair',
    async ({ page }, info) => {
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      // Give the first guard a short lobby patrol for a repeatable throw without changing the game.
      await page.route('**/src/level.js*', async (route) => {
        const response = await route.fetch()
        await route.fulfill({
          response,
          body: (await response.text()) + `\nguards[0] = ['${model}', [[6.55, 14], [6.55, 12]]]\n`,
        })
      })
      await page.goto('/')
      await page.getByRole('button', { name: 'Start game' }).click()
      await page.mouse.click(588, 300, { button: 'right' })
      await expect(page.locator('#gun')).toHaveText('Unarmed')
      await page.keyboard.down('Shift')
      await page.keyboard.down('w')
      await expect(page.locator('#take span')).toHaveText(`Steal ${name}` + (count ? ` · ${count}` : ''))
      await expect(page.locator('#take kbd')).toHaveText('E')
      await page.keyboard.up('w')
      await page.screenshot({ path: info.outputPath('steal.jpg'), quality: 90 })
      await page.keyboard.press('e')
      await expect(page.locator('#gun')).toHaveText(name)
      if (count) await expect(page.locator('#ammo span')).toHaveText(String(count).padStart(2, '0'))
      else await expect(page.locator('#ammo')).toBeHidden()
      await expect(page.locator('#ammo i:not(.spent)')).toHaveCount(count ?? 0)
      await page.screenshot({ path: info.outputPath('equipped.jpg'), quality: 90 })
      await expect(page.locator('#take')).toContainText('Pearl & Onyx · 16')
      if (count) {
        await page.keyboard.up('Shift')
        // Let the weapon finish equipping at normal speed before firing.
        await page.waitForTimeout(350)
        await page.mouse.click(590, 830)
        await expect(page.locator('#ammo i:not(.spent)')).toHaveCount(count - 1)
      }
      await page.keyboard.press('e')
      await expect(page.locator('#gun')).toHaveText('Pearl & Onyx')
      await expect(page.locator('#take')).toBeHidden()
      expect(errors).toEqual([])
    },
  )
}
test('a guard falls in bullet time and a restart clears the ragdoll and drop', async ({ page }, info) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.route('**/src/level.js*', async (route) => {
    const response = await route.fetch()
    await route.fulfill({
      response,
      body: (await response.text()) + '\nguards[0][1] = [[6.55, 14], [6.55, 12]]\n',
    })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Start game' }).click({ timeout: 15000 })
  await page.keyboard.down('Shift')
  await page.mouse.click(588, 300)
  await expect(page.locator('#tally')).toHaveText('1 / 24')
  await page.waitForTimeout(800)
  await page.screenshot({ path: info.outputPath('fall.jpg'), quality: 90 })
  await page.keyboard.up('Shift')
  await page.waitForTimeout(1100)
  await page.screenshot({ path: info.outputPath('landed.jpg'), quality: 90 })
  await page.keyboard.press('Backspace')
  await expect(page.locator('#tally')).toHaveText('0 / 24')
  await expect(page.locator('#ammo span')).toHaveText('16')
  expect(errors).toEqual([])
})

test('offline audio plays recorded shots and rotates through the playlist with independent settings', async ({ page }) => {
  await page.addInitScript(() => {
    window.Audio = class extends Audio {
      constructor(url) {
        super(url)
        window.track = this
      }
    }
    window.recordings = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      // The synthesized fallback uses a one-second white noise buffer.
      if (this.buffer.duration !== 1) window.recordings.push(this.playbackRate.value)
      return start.apply(this, args)
    }
  })
  await page.context().setOffline(true)
  await page.goto(new URL('../dist/index.html', import.meta.url).href)
  await page.getByRole('button', { name: 'Settings' }).click()
  await page.locator('#music').focus()
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('#music')).toHaveValue('50')
  await expect(page.locator('#effects')).toHaveValue('100')
  await page.getByRole('button', { name: /Guard callouts/ }).click()
  const playing = () => page.evaluate(() => !window.track.paused && window.track.currentTime > 0)
  await expect.poll(playing).toBe(true)
  await expect(page.locator('#track')).toHaveText('Hard Boiled')
  await page.evaluate(() => { window.track.currentTime = window.track.duration - 0.1 })
  await expect(page.locator('#track')).toHaveText('No Good Layabout')
  await expect.poll(playing).toBe(true)
  await page.getByRole('button', { name: 'Next track' }).click()
  await expect(page.locator('#track')).toHaveText('Bass Walker')
  await expect.poll(playing).toBe(true)
  await page.getByRole('button', { name: 'Next track' }).click()
  await expect(page.locator('#track')).toHaveText('Hard Boiled')
  await expect.poll(playing).toBe(true)
  await page.keyboard.press('Escape')
  await page.getByText('Start game').click()
  await page.keyboard.down('Shift')
  await expect(page.locator('body')).toHaveClass(/slow/)
  await page.mouse.click(610, 580)
  await expect.poll(() => page.evaluate(() => window.recordings[0])).toBeLessThan(0.65)
  await page.keyboard.up('Shift')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByRole('button', { name: /Guard callouts/ })).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('#music')).toHaveValue('50')
})


test('settings share sound and fullscreen with the title controls and pause menu', async ({ page }) => {
  // Headless Chrome may deny fullscreen. Drive the browser's change event for both exit paths.
  await page.addInitScript(() => {
    let current = null
    Object.defineProperty(document, 'fullscreenElement', { get: () => current })
    const change = async (element) => {
      current = element
      document.dispatchEvent(new Event('fullscreenchange'))
    }
    Element.prototype.requestFullscreen = function () { return change(this) }
    document.exitFullscreen = () => change(null)
  })
  await page.setViewportSize({ width: 1280, height: 720 })
  await page.goto('/')
  const sound = page.locator('#settings [data-action=audio]')
  const full = page.locator('#settings [data-action=full]')
  await page.locator('#audio').click()
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(sound).toHaveText('Sound Off')
  await expect(page.getByRole('button', { name: 'Back' })).toBeInViewport({ ratio: 1 })
  await full.click()
  await expect(full).toHaveText('Fullscreen On')
  await expect(page.locator('#full')).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => document.exitFullscreen())
  await expect(full).toHaveText('Fullscreen Off')
  await page.reload()
  await expect(page.locator('#audio .slash')).toBeVisible()
  await page.getByText('Start game').click()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(sound).toHaveText('Sound Off')
  await sound.click()
  await expect(sound).toHaveText('Sound On')
  await expect(page.locator('#audio')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#music')).toHaveValue('60')
  await expect(page.locator('#effects')).toHaveValue('100')
  await full.click()
  await expect(full).toHaveText('Fullscreen On')
  await full.click()
  await expect(full).toHaveText('Fullscreen Off')
})

test('screen shake cycles in Settings and persists across reload and pause', async ({ page }) => {
  await page.goto('/')
  const shake = page.getByRole('button', { name: /Screen shake/ })
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(shake).toHaveText('Screen shake Normal')
  await shake.click()
  await expect(shake).toHaveText('Screen shake Intense')
  await page.reload()
  await page.getByText('Start game').click()
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(shake).toHaveText('Screen shake Intense')
  await shake.focus()
  await page.keyboard.press('ArrowRight')
  await expect(shake).toHaveText('Screen shake Off')
  await page.keyboard.press('ArrowRight')
  await expect(shake).toHaveText('Screen shake Low')
  await page.keyboard.press('ArrowLeft')
  await expect(shake).toHaveText('Screen shake Off')
  await expect(page.getByRole('button', { name: /Difficulty/ })).toHaveText('Difficulty Hard')
})

test('firing moves the rendered scene without changing the aim ray on foot and in River Run', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Start game')).toBeVisible({ timeout: 15000 })
  const results = await page.evaluate(async () => {
    const { Game } = await import('/src/sim.js')
    const { Crossing, river } = await import('/src/road.js')
    const { makeView } = await import('/src/gameview.js')
    const { roadView } = await import('/src/roadview.js')
    const pointer = { x: 950, y: 460, pad: false }
    return [new Game(), new Crossing(river, 'Hard')].map((game) => {
      const settings = { shake: 'Intense' }
      const view = game.map === river ? roadView(game, settings) : makeView(game, settings)
      view.resize()
      view.update(0, 0, pointer)
      const before = view.aim(pointer.x, pointer.y)
      const start = view.cam.position.clone()
      if (game.map === river) game.fire(before.target)
      else game.fire(game.player, before.yaw, before.target)
      view.update(0, 0, pointer)
      const after = view.aim(pointer.x, pointer.y)
      const kick = start.distanceTo(view.cam.position)
      settings.shake = 'Off'
      view.update(0, 0, pointer)
      return { before, after, kick, drift: start.distanceTo(view.cam.position) }
    })
  })
  for (const { before, after, kick, drift } of results) {
    expect(kick).toBeGreaterThan(0.2)
    expect(after).toEqual(before)
    expect(drift).toBe(0)
  }
})

test('difficulty persists across restart, pause and page reload', async ({ page }, info) => {
  await page.goto('/')
  const difficulty = page.getByRole('button', { name: /Difficulty/ })
  await expect(difficulty).toHaveText('Difficulty Hard')
  await difficulty.click()
  await expect(difficulty).toHaveText('Difficulty Easy')
  await page.getByText('Start game').click()
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.locator('#difficulty-detail')).toHaveText('4 s bullet time · Guards aim for 1–1.15 s')
  await difficulty.click()
  await expect(page.locator('#difficulty-detail')).toHaveText('3 s bullet time · Guards aim for 0.7–0.82 s')
  await page.screenshot({ path: info.outputPath('difficulty.jpg'), quality: 90 })
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'How to play' }).click()
  await expect(page.locator('#manual-time')).toHaveText('Bullet time · 3 s')
  await page.reload()
  await expect(difficulty).toHaveText('Difficulty Medium')
})

test('results show a miss and a hit, then clear the stats for a fresh game', async ({ page }, info) => {
  await page.route('**/src/level.js*', async (route) => {
    const response = await route.fetch()
    await route.fulfill({
      response,
      body: (await response.text()) + "\nguards.splice(0, guards.length, ['Vince', [[6.55, 14]], Math.PI / 2])\n",
    })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Start game' }).click()
  await page.keyboard.down('Shift')
  await page.mouse.click(588, 840)
  await expect(page.locator('#ammo span')).toHaveText('15')
  await page.waitForTimeout(820)
  // Lead Vince as he moves to his right during the warning.
  await page.mouse.click(626, 300)
  await expect(page.locator('#tally')).toHaveText('1 / 1')
  await page.keyboard.up('Shift')
  await expect(page.getByText('All clear')).toBeVisible()
  await expect(page.locator('#shot-count')).toHaveText('1 / 2')
  await expect(page.locator('#accuracy')).toHaveText('50%')
  await page.screenshot({ path: info.outputPath('results.jpg'), quality: 92 })
  await page.getByRole('button', { name: 'Replay' }).click()
  await expect(page.locator('#room')).toHaveText('Lobby')
  await page.keyboard.press('Escape')
  await expect(page.locator('#accuracy')).toHaveText('—')
})

test('pistol rows alternate across help, a throw, pickup, empty magazines and restart', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start game' }).click()
  const ammo = page.locator('#ammo')
  async function magazines(pearl, onyx) {
    await expect(ammo.locator('span')).toHaveText(String(pearl + onyx).padStart(2, '0'))
    await expect(ammo.locator('[data-hand="Pearl"] i:not(.spent)')).toHaveCount(pearl)
    await expect(ammo.locator('[data-hand="Onyx"] i:not(.spent)')).toHaveCount(onyx)
  }
  await magazines(8, 8)
  await page.mouse.click(590, 865)
  await magazines(7, 8)
  await page.keyboard.press('h')
  await expect(page.locator('#manual')).toBeVisible()
  await expect(page.locator('#hud')).toBeHidden()
  await page.keyboard.press('h')
  await page.mouse.click(590, 865, { button: 'right' })
  await expect(ammo).toBeHidden()
  await page.keyboard.down('s')
  await expect(page.locator('#take span')).toHaveText('Pearl & Onyx · 15')
  await page.keyboard.up('s')
  await page.keyboard.press('e')
  await magazines(7, 8)
  await page.waitForTimeout(300)
  await page.mouse.click(590, 865)
  await magazines(7, 7)
  await page.mouse.down()
  await expect(ammo).toHaveClass(/empty/, { timeout: 9000 })
  await page.mouse.up()
  await magazines(0, 0)
  await page.keyboard.press('Backspace')
  await magazines(8, 8)
})

async function mockCapture(page) {
  // Chrome may deny capture in headless mode. Simulate frozen client
  // coordinates and count requests, including redundant reacquisitions.
  await page.addInitScript(() => {
    let locked = null
    window.requests = 0
    Object.defineProperty(document, 'pointerLockElement', { get: () => locked })
    HTMLCanvasElement.prototype.requestPointerLock = async function () {
      window.requests++
      locked = this
      document.dispatchEvent(new Event('pointerlockchange'))
    }
    document.exitPointerLock = () => {
      locked = null
      document.dispatchEvent(new Event('pointerlockchange'))
    }
    window.mouse = (type, movementX = 0, movementY = 0) => {
      const event = new MouseEvent(type, { bubbles: true, clientX: 500, clientY: 500, movementX, movementY })
      document.getElementById('game').dispatchEvent(event)
    }
    window.aimAt = (selector, fraction = 0.5) => {
      mouse('mousemove', -5000, -5000)
      const rect = document.querySelector(selector).getBoundingClientRect()
      mouse('mousemove', rect.x + rect.width * fraction, rect.y + rect.height / 2)
    }
    window.press = (selector) => {
      aimAt(selector)
      mouse('mousedown')
      mouse('mouseup')
    }
  })
}

test('one capture covers Pause, settings, help, level changes and restart until Escape or blur', async ({ page }) => {
  await mockCapture(page)
  await page.goto('/')
  const captured = () => page.evaluate(() => document.pointerLockElement?.id ?? null)
  const cursor = page.locator('#menu-cursor')
  await page.getByRole('button', { name: 'Start game' }).click()
  expect(await captured()).toBe('game')
  await page.evaluate(() => press('.pause'))
  await expect(page.getByText('Paused')).toBeVisible()
  await expect(page.locator('#shot-count')).toHaveText('0 / 0')
  await expect(cursor).toBeVisible()
  await page.evaluate(() => press('#options [data-action=settings]'))
  await page.evaluate(() => {
    aimAt('#music', 0.8)
    mouse('mousedown')
    aimAt('#music', 0.2)
    mouse('mouseup')
  })
  await expect(page.locator('#music')).toHaveValue('20')
  await page.evaluate(() => press('#options [data-action=back]'))
  await page.evaluate(() => press('#options [data-action=resume]'))
  await expect(cursor).toBeHidden()
  await page.keyboard.press('h')
  await expect(cursor).toBeVisible()
  await page.keyboard.press('h')
  await page.keyboard.press('p')
  await expect(cursor).toBeVisible()
  await page.keyboard.press('p')
  await expect(cursor).toBeHidden()
  await page.keyboard.press('Backspace')
  await page.evaluate(() => press('.pause'))
  await page.evaluate(() => press('#options [data-action=levels]'))
  await page.evaluate(() => press('#levels [data-action=freight] span'))
  await expect(page.locator('#room')).toHaveText('Receiving')
  expect(await captured()).toBe('game')
  expect(await page.evaluate(() => window.requests)).toBe(1)
  await page.evaluate(() => document.exitPointerLock())
  await expect(page.getByText('Paused')).toBeVisible()
  await expect(cursor).toBeHidden()
  await page.getByRole('button', { name: 'Resume' }).click()
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await expect(page.getByText('Paused')).toBeVisible()
  expect(await captured()).toBeNull()
})

test('denied capture keeps mouse input active and a later click can capture', async ({ page }) => {
  await page.addInitScript(() => {
    let locked = null
    let first = true
    Object.defineProperty(document, 'pointerLockElement', { get: () => locked })
    HTMLCanvasElement.prototype.requestPointerLock = async function () {
      if (first) {
        first = false
        throw new DOMException('Capture denied', 'NotAllowedError')
      }
      locked = this
      document.dispatchEvent(new Event('pointerlockchange'))
    }
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Start game' }).click()
  await page.evaluate(() => document.dispatchEvent(new Event('pointerlockchange')))
  await page.mouse.click(590, 840)
  await expect(page.locator('#ammo span')).toHaveText('15')
  expect(await page.evaluate(() => document.pointerLockElement?.id)).toBe('game')
})

test('keyboard and gamepad can restart during the death slowdown', async ({ page }) => {
  await page.addInitScript(() => {
    window.pad = { axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false })) }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.pad] })
  })
  await page.route('**/src/sim.js*', async (route) => {
    const response = await route.fetch()
    const body = (await response.text()) + `
      Game.prototype.tick = function (input) {
        if (input.fire) this.kill(this.player, 0)
      }
    `
    await route.fulfill({ response, body })
  })
  await page.goto('/')
  await page.getByText('Start game').click()
  for (const pad of [false, true]) {
    await page.mouse.click(588, 300)
    await page.waitForSelector('body.slow:not(.live)')
    await expect(page.locator('#overlay')).toBeHidden()
    if (pad) await page.evaluate(() => { window.pad.buttons[3].pressed = true })
    else await page.keyboard.press('Backspace')
    await expect(page.locator('body')).toHaveClass('live', { timeout: 900 })
    await expect(page.locator('#ammo span')).toHaveText('16')
    await expect(page.locator('#charge')).toHaveJSProperty('value', 1)
  }
})

test('the death screen counts a shot that lands after the usual transition', async ({ page }) => {
  await mockCapture(page)
  // Stage a trade with a round that needs more than a second of simulated travel.
  await page.route('**/src/sim.js*', async (route) => {
    const response = await route.fetch()
    const body = (await response.text()) + `
      Game.prototype.tick = function (input) {
        if (!input.fire) return
        const target = this.enemies[0]
        Object.assign(target, { x: this.player.x, y: 13 })
        this.fire(this.player, -Math.PI / 2, target)
        this.shots[0].speed = 2
        this.kill(this.player, 0)
      }
    `
    await route.fulfill({ response, body })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Start game' }).click()
  await page.mouse.click(588, 300)
  await expect(page.getByText('Shot down')).toBeVisible({ timeout: 12000 })
  await expect(page.locator('#score')).toHaveText('1 / 24')
  await expect(page.locator('#shot-count')).toHaveText('1 / 1')
  await expect(page.locator('#accuracy')).toHaveText('100%')
  await expect(page.locator('#menu-cursor')).toBeVisible()
  await page.evaluate(() => press('#options [data-action=again]'))
  await expect(page.locator('#menu-cursor')).toBeHidden()
  await expect(page.locator('#ammo span')).toHaveText('16')
  expect(await page.evaluate(() => window.requests)).toBe(1)
})
