import { test, expect } from '@playwright/test'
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
  await page.getByRole('button', { name: 'Controls' }).click()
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
  await expect(page.locator('#slowkey')).toHaveText('Active')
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
  expect(errors).toEqual([])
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
  await expect(page.locator('#dodgekey')).toHaveText('A')
  await set([3])
  await set([5], [0, 0, 0, 1])
  await expect(page.locator('#gun')).toHaveText('Unarmed')
  await set([3])
  await set()
  await set([6, 7], [0, 0, 1, 0])
  await expect(page.locator('#slowkey')).toHaveText('Active')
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
      await expect(page.locator('#take')).toContainText(`Steal ${name} · ${count} rounds`)
      await page.keyboard.up('w')
      await page.screenshot({ path: info.outputPath('steal.jpg'), quality: 90 })
      await page.keyboard.press('e')
      await expect(page.locator('#gun')).toHaveText(name)
      await expect(page.locator('#ammo span')).toHaveText(String(count).padStart(2, '0'))
      await expect(page.locator('#ammo i')).toHaveCount(count)
      await page.screenshot({ path: info.outputPath('equipped.jpg'), quality: 90 })
      await expect(page.locator('#take')).toContainText('Take Pearl & Onyx · 16 rounds')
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
