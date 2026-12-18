import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, STEP, weapons, dist } from '../src/sim.js'
import { rect } from '../src/level.js'

function drill(gun, distance = 1.2, difficulty = 'Hard') {
  const game = new Game(1929, difficulty)
  const p = game.player
  const e = game.enemies.find((guard) => guard.gun === gun)
  game.enemies = [e]
  game.actors = [p, e]
  Object.assign(p, { x: 4, y: 16, yaw: 0 })
  Object.assign(e, { x: p.x + distance, y: 16, yaw: Math.PI })
  function advance(t, input = {}) {
    for (let i = 0; i < Math.round(t / STEP); i++) game.tick(input)
  }
  return { game, p, e, advance }
}

test('accuracy counts one hit for a multi-kill blast and ignores cooldowns and dry fire', () => {
  const { game, p, e, advance } = drill('Revolver', 5)
  // Keep both targets inside the same pellet cone while testing volley accounting.
  e.stun = 1
  const other = { ...e, id: 33, y: 16.5 }
  e.y = 15.5
  game.enemies.push(other)
  game.actors.push(other)
  Object.assign(p, { gun: 'Duet', ammo: 2 })
  game.fire(p, Math.PI)
  game.fire(p, Math.PI)
  assert.equal(game.fired, 1)
  assert.equal(game.shots.length, 7)
  assert.ok(Math.abs(game.shots.at(-1).dir - game.shots[0].dir - 0.21) < 1e-6)
  advance(0.56)
  assert.equal(game.hits, 0)
  game.fire(p, 0)
  p.cool = 0
  game.fire(p, 0)
  advance(0.23)
  assert.equal(game.status, 'won')
  assert.equal(game.fired, 2)
  assert.equal(game.hits, 1)
  assert.equal(game.drops.length, 2)
})

test('a point blank revolver hit counts even when the muzzle is obstructed', () => {
  const { game, p, e } = drill('Revolver', 0.8)
  e.stun = 1
  game.pickup()
  assert.equal(p.ammo, 6)
  p.cool = 0
  game.fire(p, 0)
  assert.equal(p.ammo, 5)
  assert.equal(game.shots.length, 0)
  assert.equal(game.hits, 1)
  assert.equal(game.fired, 1)
})

test('Vince aims, fires six single shots, then reloads without affecting player accuracy', () => {
  for (const difficulty of ['Easy', 'Medium', 'Hard']) {
    const { game, e, advance } = drill('Revolver', 4, difficulty)
    game.shot = () => false
    advance(game.difficulty.Revolver - 0.02)
    assert.equal(e.ammo, 6)
    advance(0.04)
    assert.equal(e.ammo, 5)
    for (let i = 0; !e.reload && i < 12 / STEP; i++) game.tick({})
    assert.equal(e.ammo, 0)
    assert.ok(e.reload > 2)
    assert.equal(game.events.filter((event) => event.type === 'fire').length, 6)
    advance(weapons.Revolver.reload + 0.02)
    assert.equal(e.ammo, 6)
    assert.equal(game.fired, 0)
    assert.equal(game.hits, 0)
  }
})

test('Slug closes distance and commits to a dodgeable swing', () => {
  for (const dodge of [true, false]) {
    const { game, e, p, advance } = drill('Bat', 4)
    advance(0.8)
    assert.ok(dist(p, e) < 1.31 && e.swing.time < 0)
    assert.ok(p.alive)
    advance(0.2)
    if (dodge) game.tick({ dodge, y: 1 })
    advance(0.29)
    assert.equal(game.events.filter((event) => event.type === 'swing').length, 1)
    assert.equal(p.alive, dodge)
    assert.equal(game.shots.length, 0)
    assert.equal(game.fired, 0)
  }
})

test('stun interrupts a wind-up and the stolen bat can swing, fly and be recovered', () => {
  const { game, p, e, advance } = drill('Bat')
  p.ammo = 0 // The stolen bat should take priority over the empty pistols on the floor.
  game.tick({})
  assert.ok(e.swing)
  game.tick({ throw: true })
  advance(0.1)
  assert.ok(e.stun && !e.swing)
  game.tick({ pick: true })
  assert.equal(p.gun, 'Bat')
  assert.equal(e.gun, null)
  advance(0.2)
  game.tick({ throw: true })
  advance(0.1)
  assert.equal(game.pickupTarget().gun, 'Bat')
  game.tick({ pick: true })
  advance(0.2)
  game.tick({ fire: true })
  assert.ok(e.alive)
  advance(0.1)
  assert.equal(game.status, 'won')
  assert.equal(game.fired, 0)
  assert.equal(game.hits, 0)
})

test('bat cannot strike through a desk, behind Rook, or beyond reach', () => {
  const { game, e, p, advance } = drill('Bat')
  Object.assign(p, { gun: 'Bat', ammo: null })
  e.stun = 2.5
  game.solid.push(rect(4.6, 16, 0.2, 1.3, 'desk'))
  game.tick({ fire: true })
  advance(0.7)
  assert.ok(e.alive)
  game.solid.pop()
  game.tick({ fire: true, yaw: Math.PI })
  advance(0.7)
  assert.ok(e.alive)
  e.x = 5.65
  game.tick({ fire: true, yaw: 0 })
  advance(0.7)
  assert.ok(e.alive)
})
