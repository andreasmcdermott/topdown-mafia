import assert from 'node:assert/strict'
import test from 'node:test'
import { Scene } from 'three'
import { Game, STEP } from '../src/sim.js'
import { floorPlan, rect } from '../src/level.js'
import { bank } from '../src/bank.js'
import { speakeasy } from '../src/speakeasy.js'
import { Ragdolls, initPhysics } from '../src/ragdolls.js'

function runShots(g, seconds) {
  for (let i = 0; i < seconds / STEP; i++) g.advanceShots(STEP)
}

test('firing under a chandelier spares it but can drop the next one', () => {
  const g = new Game(1929, 'Medium', speakeasy)
  const [near, far] = g.overhead
  Object.assign(g.player, { x: near.x, y: near.y })
  g.fire(g.player, 0, far)
  runShots(g, 0.8)
  assert.equal(near.hp, 1)
  assert.equal(far.hp, 0)
  assert.ok(g.player.alive)
})

test('all pellets clear the chandelier above the shooter even as they move away', () => {
  const g = new Game(1929, 'Medium', bank)
  const light = g.overhead[0]
  Object.assign(g.player, { x: light.x, y: light.y + 1, gun: 'Duet', ammo: 2 })
  g.fire(g.player, -Math.PI / 2)
  g.player.y += 0.5
  runShots(g, 0.2)
  assert.equal(light.hp, 1)
})

test('a guard can still drop a chandelier on the player with a near miss', () => {
  const g = new Game(1929, 'Medium', bank)
  const light = g.overhead[0]
  Object.assign(g.player, { x: light.x, y: light.y + 0.7 })
  const guard = g.enemies[0]
  Object.assign(guard, { x: light.x - 3, y: light.y, gun: 'Orchestra', ammo: 40 })
  g.fire(guard, 0)
  runShots(g, 0.3)
  assert.ok(light.fall > 0 && g.player.alive)
  runShots(g, 0.5)
  assert.equal(g.status, 'dead')
})

test('a shot through a chandelier drops it after a beat and the band stops', () => {
  const g = new Game(1929, 'Medium', speakeasy)
  const light = g.overhead[1]
  const guard = g.enemies[0]
  Object.assign(guard, { x: light.x, y: light.y + 0.6 })
  g.fire(g.player, 0, { x: light.x, y: light.y - 0.6 })
  runShots(g, 0.25)
  assert.ok(g.panic)
  assert.ok(light.drop > 0 && light.fall > 0)
  assert.ok(guard.alive)
  runShots(g, 0.4)
  assert.equal(g.events.filter((e) => e.chandelier).length, 1)
  assert.ok(!guard.alive)
  assert.equal(g.hits, 1)
  assert.equal(g.fired, 1)
  const next = new Game(1929, 'Medium', speakeasy)
  assert.ok(!next.panic && next.overhead.every((l) => l.hp === 1))
})

function barrels() {
  return new Game(
    1929,
    'Hard',
    floorPlan({
      rooms: [{ x: 0, y: 0, w: 15, h: 12 }],
      spawn: [1.5, 5],
      portals: [],
      furniture: () => [
        rect(6, 5, 0.94, 0.94, 'barrel', 1),
        rect(8.6, 5, 0.94, 0.94, 'barrel', 1),
        rect(6, 6.3, 2.8, 0.65, 'crate', 2),
        rect(6, 3.75, 3, 0.3),
        rect(6, 2.8, 0.94, 0.94, 'barrel', 1),
      ],
      guards: [
        [6, 7.5],
        [6, 2.2],
        [4.1, 5.6],
        [10, 5],
      ].map((pos) => ['Vince', [pos], 0]),
    }),
  )
}

test('a single round chains through exposed barrels, stops at cover and earns one hit', () => {
  const g = barrels()
  g.fire(g.player, 0, { x: 6, y: 5 })
  runShots(g, 0.2)
  assert.equal(g.fuses.size, 1)
  assert.ok(!g.solid.some((r) => r.kind === 'crate'))
  assert.deepEqual(
    g.enemies.map((e) => e.alive),
    [true, true, false, true],
  )
  runShots(g, 0.4)
  assert.equal(g.fuses.size, 0)
  assert.deepEqual(
    g.enemies.map((e) => e.alive),
    [true, true, false, false],
  )
  assert.equal(g.solid.filter((r) => r.kind === 'barrel').length, 1)
  assert.equal(g.hits, 1)
})

test('a nearby barrel can kill Rook too', () => {
  const g = barrels()
  g.player.x = 4
  g.fire(g.player, 0)
  runShots(g, 0.2)
  assert.equal(g.status, 'dead')
})

test('the hidden shelf takes its bottles with it, dishes shatter and poker chips scatter', async () => {
  await initPhysics()
  const g = new Game(1929, 'Hard', speakeasy)
  const physics = new Ragdolls(new Scene(), g)
  const { loose } = physics
  try {
    const shelf = g.solid.find((r) => r.secret)
    const row = loose.shelves.get(shelf)
    assert.ok(row.length > 0)
    g.hitShot({ x: shelf.x, y: shelf.y, dir: -Math.PI / 2 }, shelf)
    assert.ok(row.every((b) => b.broken))
    const plate = loose.items.find((i) => i.kind === 'plate')
    const chip = loose.items.find((i) => i.kind === 'chip')
    for (const item of [plate, chip]) {
      const { x, z } = item.position
      loose.sweep(x - 0.5, z, { x, y: z, dir: 0 })
    }
    assert.ok(plate.broken)
    assert.ok(chip.rb.linvel().y > 0)
    assert.ok(loose.glass.shards.length > 15 * row.length)
  } finally {
    physics.dispose()
  }
})
