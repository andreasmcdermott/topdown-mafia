import { test, expect } from '@playwright/test'

test('drive to a job, win, follow leads, and leave the standalone chapters intact', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  const city = page.getByRole('button', { name: /City drive/i })
  await expect(city).toBeVisible({ timeout: 15000 })
  // Finish each job on its first tick, keeping the real entrance, results and return flow.
  await page.evaluate(async () => {
    const { Game } = await import('/src/sim.js')
    const { Crossing, Escape } = await import('/src/road.js')
    for (const type of [Game, Crossing, Escape])
      type.prototype.tick = function () {
        this.status = 'won'
      }
    const { CityDrive } = await import('/src/city.js')
    const tick = CityDrive.prototype.tick
    CityDrive.prototype.tick = function (...args) {
      window.drive = this
      tick.apply(this, args)
    }
  })
  await city.click()
  const hint = page.locator('#take span')
  await expect(page.locator('#room')).toHaveText('Port Mercy')
  await expect(hint).toHaveText('The Marlowe · 32 m · Change job')
  await page.keyboard.press('h')
  await expect(page.locator('#manual')).toContainText('Handbrake')
  await page.keyboard.press('h')
  await page.keyboard.down('m')
  await page.keyboard.press('Tab')
  await expect(hint).toHaveText('Freight Terminal · Change job')
  await page.keyboard.up('m')
  await page.keyboard.down('w')
  await page.waitForFunction(() => document.querySelector('#take kbd').textContent === 'E')
  await page.keyboard.press('e')
  await page.keyboard.up('w')
  const primary = page.locator('#options .primary')
  for (const [i, name] of [
    'The Marlowe',
    'River Run',
    'The Getaway',
    'Freight Terminal',
    'The Speakeasy',
    'The Night Express',
    'Mercy Bank',
  ].entries()) {
    if (i) {
      // Skip travel between later stops and enter the newly selected job.
      await page.evaluate(() => {
        const g = window.drive
        Object.assign(g.player, { x: g.target.x, y: g.target.y })
      })
      await expect(hint).toHaveText('Enter ' + name)
      await page.keyboard.press('e')
    }
    await expect(primary).toHaveText('Return to city', { timeout: 10000 })
    await expect(page.locator('#chapter span')).toHaveText(name)
    await page.keyboard.press('Enter')
    await expect(page.locator('#tally')).toHaveText(i + 1 + ' / 7 jobs')
  }
  await page.keyboard.press('Backspace')
  await expect(hint).toHaveText('Replay Mercy Bank')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Choose level' }).click()
  await expect(page.locator('#levels button')).toHaveCount(7)
  expect(errors).toEqual([])
})

test('gamepad changes route on a paused city map, drives and recovers', async ({ page }) => {
  await page.addInitScript(() => {
    const pad = {
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] })
  })
  await page.goto('/')
  await page.getByRole('button', { name: /City drive/i }).click()
  const hold = (...keys) =>
    page.evaluate((keys) => {
      navigator.getGamepads()[0].buttons.forEach((b, i) => {
        b.pressed = keys.includes(i)
        b.value = Number(b.pressed)
      })
    }, keys)
  await hold(8, 5, 7)
  await expect(page.locator('#take span')).toHaveText('Freight Terminal · Change job')
  await expect(page.locator('#gun')).toHaveText('Lark · 0 mph')
  await hold(7)
  await expect(page.locator('#gun')).not.toHaveText('Lark · 0 mph')
  await hold(3)
  await expect(page.locator('#gun')).toHaveText('Lark · 0 mph')
  await expect(page.locator('#take kbd')).toHaveText('RB')
})

test('Speakeasy side entrances survive a restart and return to the same street', async ({ page }) => {
  await page.goto('/')
  const city = page.getByRole('button', { name: /City drive/i })
  await expect(city).toBeVisible({ timeout: 15000 })
  await page.evaluate(async () => {
    const { CityDrive } = await import('/src/city.js')
    const tick = CityDrive.prototype.tick
    CityDrive.prototype.tick = function (...args) {
      window.drive = this
      tick.apply(this, args)
    }
  })
  await city.click()
  await page.waitForFunction(() => window.drive)
  for (const [entrance, room] of [
    ['kitchen', 'Kitchen'],
    ['alley', 'Back Alley'],
  ]) {
    await page.evaluate((entrance) => {
      const g = window.drive
      const { x, y } = g.known.find((j) => j.entrance === entrance)
      Object.assign(g.player, { x, y })
    }, entrance)
    await expect(page.locator('#take span')).toContainText('Enter Speakeasy')
    await page.keyboard.press('e')
    await expect(page.locator('#room')).toHaveText(room)
    await page.mouse.click(800, 380)
    await expect(page.locator('#ammo span')).toHaveText('15')
    await page.keyboard.press('Backspace')
    await expect(page.locator('#ammo span')).toHaveText('16')
    await expect(page.locator('#room')).toHaveText(room)
    await page.keyboard.press('Escape')
    await page.locator('#options [data-action=city]').click()
    await expect(page.locator('#room')).toHaveText('Port Mercy')
    await expect(page.locator('#take span')).toContainText('Enter Speakeasy')
  }
})
