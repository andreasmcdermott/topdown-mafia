import { test, expect } from '@playwright/test'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

test('the title menu fits every Play label and arrow inside the gold border', async ({ page }) => {
  await page.goto('/')
  const play = page.locator('#home [data-action=play]')
  await expect(play).toBeVisible({ timeout: 15000 })
  await page.evaluate(() => document.fonts.ready)
  for (const [width, height] of [[1920, 1200], [1280, 720], [390, 844], [320, 568]]) {
    await page.setViewportSize({ width, height })
    const crowded = await play.evaluate((button) => {
      const label = button.querySelector('span')
      const arrow = button.querySelector('.arrow')
      const names = [...document.querySelectorAll('#levels button span')].map((s) => s.firstChild.textContent)
      return names.filter((name) => {
        label.textContent = 'Play ' + name
        const box = button.getBoundingClientRect()
        const text = label.getBoundingClientRect()
        const icon = arrow.getBoundingClientRect()
        const em = parseFloat(getComputedStyle(button).fontSize)
        return box.left < 0 || box.right > innerWidth || text.height > 1.5 * em ||
          text.left - box.left < em || box.right - icon.right < em || icon.left - text.right < em
      })
    })
    expect(crowded, `Play labels at ${width} × ${height}`).toEqual([])
  }
})

test('offline level picker, mode-specific help, retry and switching back to the hotel', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(pathToFileURL(resolve('dist/index.html')).href)
  const choose = () => page.getByRole('button', { name: 'Choose level' }).click()
  const pause = () => page.keyboard.press('Escape')
  await choose()
  await expect(page.locator('#levels button')).toHaveCount(7)
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page.locator('#room')).toHaveText('River Run')
  await page.keyboard.down('Shift')
  await page.mouse.click(500, 300)
  await expect(page.locator('#ammo span')).toHaveText('15')
  await page.keyboard.press('Space')
  await expect(page.locator('#dodge')).toHaveClass(/active/)
  await page.keyboard.press('h')
  await expect(page.locator('#manual')).toContainText('Duck')
  await expect(page.locator('#road-controls tr').filter({ hasText: 'Reload' }).locator('td')).toHaveText([
    'Reload',
    'Right click',
    'RB / R1',
  ])
  await page.keyboard.up('Shift')
  await page.keyboard.press('h')
  await page.keyboard.press('Backspace')
  await expect(page.locator('#ammo span')).toHaveText('16')
  await expect(page.getByText('Shot down')).toBeVisible({ timeout: 15000 })
  await expect(page.locator('#score')).toHaveText('0 / 6')
  await choose()
  await page.locator('#levels [data-action=freight]').click()
  await expect(page.locator('#room')).toHaveText('Receiving')
  await expect(page.locator('#tally')).toHaveText('0 / 29')
  await page.mouse.click(800, 550)
  await expect(page.locator('#ammo span')).toHaveText('15')
  await pause()
  await choose()
  await page.locator('#levels [data-action=getaway]').click()
  await expect(page.locator('#timer')).toHaveText('31.0 s')
  await expect(page.locator('#ammo')).toBeHidden()
  await page.keyboard.down('w')
  const car = page.locator('#integrity progress')
  await expect(car).toBeVisible()
  await expect(car).toHaveJSProperty('value', 1)
  await expect(page.locator('#timer')).not.toHaveText('31.0 s')
  await expect(car).not.toHaveJSProperty('value', 1, { timeout: 15000 })
  await page.keyboard.press('Backspace')
  await expect(car).toHaveJSProperty('value', 1)
  await page.keyboard.up('w')
  await pause()
  await expect(page.locator('#results')).toContainText('Crashes')
  await choose()
  await page.locator('#levels [data-action=marlowe]').click()
  await expect(page.locator('#room')).toHaveText('Lobby')
  await expect(page.locator('#ammo span')).toHaveText('16')
  await expect(page.locator('#timer')).toBeHidden()
  await expect(car).toBeHidden()
  await expect(page.locator('#abilities')).toBeVisible()
  expect(errors).toEqual([])
})

test('victories advance in picker order and finish with a return to the menu', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('Start game')).toBeVisible({ timeout: 15000 })
  // Complete each encounter on its first tick to exercise the real results and transition flow.
  await page.evaluate(async () => {
    const { Game } = await import('/src/sim.js')
    const { Crossing, Escape } = await import('/src/road.js')
    for (const type of [Game, Crossing, Escape]) {
      type.prototype.tick = function () {
        this.status = 'won'
      }
    }
  })
  await page.getByText('Start game').click()
  const choices = page.locator('#options button:visible')
  for (const chapter of ['The Marlowe', 'River Run', 'Freight Terminal', 'The Getaway', 'The Speakeasy', 'The Night Express']) {
    await expect(choices).toHaveText(['Next level', 'Replay', 'Main menu'], { timeout: 10000 })
    await expect(page.locator('#chapter span')).toHaveText(chapter)
    if (chapter === 'The Speakeasy') await expect(page.locator('#ledger')).toContainText('Union Station')
    if (chapter === 'The Night Express') await expect(page.locator('#ledger')).toContainText('Mercy Bank')
    await expect(choices.first()).toHaveClass('primary')
    await expect(choices.nth(1)).toHaveClass('secondary')
    await page.keyboard.press('Enter')
    await expect(page.locator('#overlay')).toBeHidden()
  }
  await expect(choices).toHaveText(['Main menu', 'Replay'], { timeout: 10000 })
  await expect(page.locator('#chapter span')).toHaveText('Mercy Bank')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Choose level' })).toBeVisible()
})

test('gamepad navigates the picker, ducks, fires and drives', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    window.pad = {
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ value: 0, pressed: false })),
    }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.pad] })
  })
  await page.goto('/')
  await expect(page.getByText('Start game')).toBeVisible({ timeout: 15000 })
  const set = async (...buttons) =>
    page.evaluate(async (buttons) => {
      window.pad.buttons.forEach((b, i) => {
        b.pressed = buttons.includes(i)
        b.value = Number(b.pressed)
      })
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
    }, buttons)
  const tap = async (i) => {
    await set(i)
    await set()
  }
  await tap(13)
  await tap(13)
  await tap(0)
  await tap(13)
  await tap(0)
  await expect(page.locator('#room')).toHaveText('River Run')
  await set(6, 7)
  await expect(page.locator('#ammo span')).not.toHaveText('16')
  await set(6, 0, 5)
  await expect(page.locator('#dodge')).toHaveClass(/active/)
  await expect(page.locator('#gun')).toContainText('Reloading')
  await tap(9)
  await page.locator('#options [data-action=levels]').click()
  await page.locator('#levels [data-action=getaway]').click()
  await set(7)
  await expect(page.locator('#gun')).not.toHaveText('Lark · 0 mph')
  await set(6)
  await expect(page.locator('#gun')).toHaveText('Lark · 0 mph')
  await tap(3)
  await expect(page.locator('#timer')).toHaveText('31.0 s')
  expect(errors).toEqual([])
})

test('River Run reloads both pistols automatically when empty and early on right-click', async ({ page }) => {
  // Give the player a straight stretch to empty a full pair uninterrupted.
  await page.route('**/src/road.js*', async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, body: (await response.text()) + '\nriver.waves.length = 0\n' })
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page.getByRole('button', { name: 'Choose level' }).click()
  await page.locator('#levels [data-action=river]').click()
  await page.mouse.move(780, 190)
  await page.mouse.down()
  await expect(page.locator('#gun')).toContainText('Reloading', { timeout: 12000 })
  await page.mouse.up()
  await expect(page.locator('#ammo span')).toHaveText('00')
  await expect(page.locator('#ammo span')).toHaveText('16')
  await expect(page.locator('#ammo i:not(.spent)')).toHaveCount(16)
  await page.mouse.click(780, 190)
  await expect(page.locator('#ammo span')).toHaveText('15')
  await page.mouse.click(780, 190, { button: 'right' })
  await expect(page.locator('#gun')).toContainText('Reloading')
  await expect(page.locator('#ammo span')).toHaveText('16')
  await expect(page.locator('#ammo i:not(.spent)')).toHaveCount(16)
  await page.keyboard.press('Escape')
  await expect(page.locator('#shot-count')).toHaveText('0 / 17')
  expect(errors).toEqual([])
})

test('sideswiping a rival updates the Getaway goal and retry clears it', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Choose level' }).click()
  await page.locator('#levels [data-action=getaway]').click()
  const goal = page.locator('#ram-goal')
  await expect(goal).toHaveText('Rivals out 0 / 3')
  await page.keyboard.down('w')
  await page.waitForFunction(() => parseInt(document.querySelector('#tally').textContent) <= 506)
  await page.keyboard.down('d')
  await expect(goal).toHaveText('Rivals out 1 / 3')
  await page.keyboard.up('d')
  await page.keyboard.up('w')
  await page.keyboard.press('Escape')
  await expect(page.locator('#accuracy')).toHaveText('1 / 3')
  await page.getByRole('button', { name: 'Restart' }).click()
  await expect(goal).toHaveText('Rivals out 0 / 3')
})

test('a wreck stays visible past the old cutoff and disappears only after sinking', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('button', { name: 'Start game' })).toBeVisible({ timeout: 15000 })
  const states = await page.evaluate(async () => {
    const { Escape, getaway } = await import('/src/road.js')
    const { roadView } = await import('/src/roadview.js')
    const { STEP } = await import('/src/sim.js')
    const g = new Escape(getaway, 'Hard')
    const car = g.obstacles.find((o) => o.car && !o.rival)
    // Brake after a rear-end collision so the wreck stays in the camera's field of view.
    car.x = 4
    car.y = 0
    const view = roadView(g)
    view.resize()
    const draw = () => view.update(STEP, STEP, {})
    draw()
    const model = view.scene.children.find(
      (o) => o.isGroup && o.position.x === car.x && o.position.z === car.y,
    )
    if (!model) throw new Error('Missing civilian sedan')
    for (let i = 0; i < 4 / STEP && !car.hit; i++) g.tick({ gas: 1 })
    const samples = []
    for (const age of [0.1, 0.9, 2.5]) {
      while (g.time < car.hitTime + age) g.tick({ brake: 1 })
      draw()
      samples.push([model.visible, car.sunk === true])
    }
    return samples
  })
  expect(states).toEqual([
    [true, false],
    [true, false],
    [false, true],
  ])
})

test('the Bluebird reacts to a shot, resets and leads into the train via the picker', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page.getByRole('button', { name: 'Choose level' }).click()
  await page.evaluate(async () => {
    const { Game } = await import('/src/sim.js')
    const tick = Game.prototype.tick
    Game.prototype.tick = function (...args) {
      window.run = this
      tick.apply(this, args)
    }
  })
  await page.locator('#levels [data-action=speakeasy]').click()
  await expect(page.locator('#room')).toHaveText('The Bluebird')
  await expect(page.locator('#tally')).toHaveText('0 / 29')
  await page.keyboard.press('h')
  await expect(page.locator('#manual')).toContainText('chandelier')
  await page.keyboard.press('h')
  await page.mouse.click(1010, 460)
  await page.waitForFunction(() => window.run?.panic && window.run.overhead.some((l) => l.drop > 2))
  await page.keyboard.press('Backspace')
  await page.waitForFunction(() => !window.run.panic && window.run.overhead.every((l) => l.hp === 1))
  await page.keyboard.press('Escape')
  await page.locator('#options [data-action=levels]').click()
  await page.locator('#levels [data-action=express]').click()
  await expect(page.locator('#room')).toHaveText('Brake Van')
  await expect(page.locator('#tally')).toHaveText('0 / 19')
  await page.mouse.click(555, 130)
  await expect(page.locator('#ammo span')).toHaveText('15')
  await page.keyboard.press('h')
  await expect(page.locator('#manual')).toContainText('gangway')
  await page.keyboard.press('h')
  await page.keyboard.press('Backspace')
  await expect(page.locator('#ammo span')).toHaveText('16')
  expect(errors).toEqual([])
})

test('Mercy Bank can be selected directly, fired into and restarted', async ({ page }) => {
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/')
  await page.getByRole('button', { name: 'Choose level' }).click()
  await page.locator('#levels [data-action=bank]').click()
  await expect(page.locator('#room')).toHaveText('Vestibule')
  await expect(page.locator('#tally')).toHaveText('0 / 26')
  await page.keyboard.press('h')
  await expect(page.locator('#manual')).toContainText('teller glass')
  await page.keyboard.press('h')
  await page.mouse.click(720, 100)
  await expect(page.locator('#ammo span')).toHaveText('15')
  await page.keyboard.press('Backspace')
  await expect(page.locator('#ammo span')).toHaveText('16')
  await expect(page.locator('#room')).toHaveText('Vestibule')
  expect(errors).toEqual([])
})
