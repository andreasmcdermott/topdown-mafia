import { test, before } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Scene, Vector3 } from 'three'
import { loadModels, person } from '../src/assets.js'
import { Ragdolls, initPhysics } from '../src/ragdolls.js'
import { MAX_SHARDS } from '../src/glass.js'
import { Game, STEP } from '../src/sim.js'
import { bank } from '../src/bank.js'
import { freight } from '../src/freight.js'

before(async () => {
  const sources = {}
  for (const name of ['Rook', 'Nell', 'Bruno', 'Slug', 'Vince', 'Pearl', 'Onyx', 'Duet', 'Orchestra']) {
    const data = await readFile(new URL('../models/' + name + '.glb', import.meta.url))
    sources[name] = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
  }
  await Promise.all([loadModels(sources), initPhysics()])
})

function fixture() {
  const game = new Game(),
    scene = new Scene(),
    physics = new Ragdolls(scene, game)
  function fall(index, x, y, dir, loose = true, pose = {}, impact = 1) {
    const a = game.actors[index],
      rig = person(a.model)
    Object.assign(a, { x, y, yaw: dir + Math.PI, ...pose })
    scene.add(rig.base)
    rig.update(a, 0.125)
    game.kill(a, dir, impact)
    const hit = game.events.at(-1)
    const body = physics.add(rig, a, hit, loose)
    return { body, rig }
  }
  return { scene, game, physics, fall }
}

test('the three costume rigs collapse from their current poses and keep their bone lengths', () => {
  const { scene, physics, fall, game } = fixture()
  const entries = [
    fall(0, 6, 17, Math.PI, true, { dodge: 0.07, dodgeDir: 0, vx: 3 }),
    fall(1, 6, 13, -Math.PI / 2, true, { stun: 1 }),
    fall(2, 9, 16, -1, false),
  ]
  const origins = entries.map(({ rig }) => rig.bones.Head.getWorldPosition(new Vector3()))
  const arms = entries.map(({ rig }) => rig.bones.ForearmL.position.length())
  assert.equal(physics.world.impulseJoints.len(), 30)
  assert.equal(scene.children.filter((o) => o.name === 'LooseHat').length, 2)
  assert.ok(entries[2].rig.bones.Head.getObjectByName('LooseHat'))
  assert.equal(game.drops.length, 2)
  physics.tick(0)
  entries.forEach(({ rig }, i) =>
    assert.ok(rig.bones.Head.getWorldPosition(new Vector3()).distanceTo(origins[i]) < 0.001),
  )
  for (let i = 0; i < 240; i++) physics.tick(2 * STEP)
  for (const [i, { rig, body }] of entries.entries()) {
    const now = rig.bones.Head.getWorldPosition(new Vector3())
    assert.ok(now.y < 0.9, 'head should be down ' + now.y)
    assert.equal(rig.bones.ForearmL.position.length(), arms[i])
    assert.ok(body.asleep)
    for (const part of body.parts) {
      const { x, y, z } = part.rb.translation()
      assert.ok(Number.isFinite(x + y + z) && y > 0 && y < 2)
    }
  }
  physics.dispose()
  assert.equal(scene.children.filter((o) => o.name === 'LooseHat').length, 0)
})

test('Slug drops the bat and loses his flat cap when hit mid-swing', () => {
  const { game, scene, physics, fall } = fixture()
  const slug = game.enemies.find((guard) => guard.model === 'Slug')
  const { rig } = fall(slug.id, 6, 17, Math.PI, true, {
    swing: { time: 0, windup: 0.36, yaw: 0 },
  })
  assert.equal(rig.bones.CoatHem, undefined)
  assert.equal(game.drops[0].gun, 'Bat')
  assert.equal(scene.getObjectByName('LooseHat').parent, scene)
  physics.dispose()
})

test('physics respects pause and game time, and a wall blocks a moving body', () => {
  const { physics, fall } = fixture()
  const { body } = fall(1, 0.7, 15, Math.PI, true, { vx: -4 })
  const start = body.parts[0].rb.translation()
  physics.tick(0)
  assert.deepEqual(body.parts[0].rb.translation(), start)
  for (let i = 0; i < 30; i++) physics.tick(STEP * 0.27)
  assert.ok(body.parts[0].rb.translation().y > 0.7)
  for (let i = 0; i < 200; i++) {
    physics.tick(2 * STEP)
    for (const { rb } of body.parts) assert.ok(rb.translation().x > 0.1)
  }
  physics.dispose()
})

test('a shot-open door cannot fling a falling guard even across a long render frame', (t) => {
  t.mock.method(Math, 'random', () => 0.55)
  const { physics, game, fall } = fixture()
  t.after(() => physics.dispose())
  const door = game.doors[4]
  const { body } = fall(1, door.x + 0.9, door.y + 0.52, 0, false)
  game.hitShot({ x: door.x, y: door.y, owner: game.player, dir: Math.PI / 2, age: 0 }, door.panels[1])
  // Rendering can advance the swing by ten 120 Hz steps before Rapier sees it.
  for (let frame = 0; frame < 24; frame++) {
    for (let i = 0; i < 10; i++) game.updateDoors(STEP)
    physics.tick(10 * STEP)
    if (frame === 2) assert.equal(door.open, 1)
    for (const { rb } of body.parts) {
      const v = rb.linvel()
      assert.ok(Math.hypot(v.x, v.y, v.z) < 10, 'a leaf accelerated a limb')
    }
  }
})

test('a ragdoll across either threshold holds the door until the body clears', (t) => {
  t.mock.method(Math, 'random', () => 0.55)
  for (const index of [2, 4]) {
    const { physics, game, fall } = fixture()
    t.after(() => physics.dispose())
    const door = game.doors[index]
    const step = () => {
      game.updateDoors(STEP)
      physics.tick(STEP)
    }
    Object.assign(door, { open: 1, hold: 5, direction: 1 })
    game.updateDoors(0)
    const { body } = fall(1, 6, 17, 0, false)
    for (let i = 0; i < 4 / STEP; i++) step()
    // Move the entire settled pose with the chest across one leaf.
    function place(x, z) {
      const chest = body.chest.translation()
      for (const { rb } of body.parts) {
        const p = rb.translation()
        rb.setTranslation({ x: x + p.x - chest.x, y: p.y, z: z + p.z - chest.z }, false)
      }
      step()
    }
    // In one orientation the body arrives when the door is already closing.
    if (door.v) {
      door.hold = 0
      for (let i = 0; i < 0.2 / STEP; i++) step()
      assert.ok(door.open > 0 && door.open < 1)
    }
    place(door.x + (door.v ? 0 : 0.5), door.y + (door.v ? 0.5 : 0))
    const rest = body.chest.translation()
    for (let i = 0; i < 2 / STEP; i++) step()
    assert.equal(door.open, 1)
    assert.ok(new Vector3().copy(rest).distanceTo(body.chest.translation()) < 0.02)
    place(6, 17)
    for (let i = 0; i < 1 / STEP; i++) step()
    assert.equal(door.open, 0)
  }
})

test('a closed door still catches a body thrown against it after a swing', (t) => {
  const { physics, game, fall } = fixture()
  t.after(() => physics.dispose())
  const door = game.doors[4]
  door.hold = 0.45
  for (let i = 0; i < 1.2 / STEP; i++) {
    game.updateDoors(STEP)
    physics.environment.sync()
  }
  assert.equal(door.open, 0)
  const { body } = fall(0, door.x, door.y + 1, -Math.PI / 2, false, { vy: -2 }, 2.4)
  for (let i = 0; i < 2 / STEP; i++) {
    physics.tick(STEP)
    assert.ok(body.chest.translation().z > door.y)
  }
})

test('destructible furniture supports a fall and releases it when removed', () => {
  const { physics, game, fall } = fixture()
  const crate = game.solid.find((s) => s.kind === 'crate' && s.x === 28)
  const { body } = fall(2, 28, 15.65, Math.PI / 2, true)
  // Drop the loose hat directly onto the crate so the support test is independent of spin.
  const hat = body.parts.find((p) => p.hat).rb
  hat.setTranslation({ x: crate.x, y: 2.6, z: crate.y }, true)
  hat.setLinvel({ x: 0, y: 0, z: 0 }, true)
  hat.setAngvel({ x: 0, y: 0, z: 0 }, true)
  hat.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
  for (let i = 0; i < 100; i++) physics.tick(2 * STEP)
  assert.ok(hat.translation().y > 1.6)
  physics.environment.remove(crate.x, crate.y)
  for (let i = 0; i < 150; i++) physics.tick(2 * STEP)
  assert.ok(hat.translation().y < 0.8)
  physics.dispose()
})

test('a moving body can land across a table, and its landing sound plays once', () => {
  const { physics, fall } = fixture()
  const { body } = fall(1, 3.32, 5.65, -Math.PI / 2, false, { vy: -3.8 })
  let sounds = 0,
    highest = 0
  for (let i = 0; i < 160; i++) {
    physics.tick(2 * STEP, () => sounds++)
    const p = body.chest.translation()
    if (p.z < 5.2) highest = Math.max(highest, p.y)
  }
  assert.equal(sounds, 1)
  assert.ok(highest > 1, 'torso reaches tabletop')
  physics.dispose()
})

test('all 24 guards can fall, settle and be removed together', (t) => {
  const { physics, game, fall, scene } = fixture()
  // Use varied, repeatable spins for the fixed settling deadline.
  t.mock.method(Math, 'random', () => game.random())
  for (const e of game.enemies) fall(e.id, e.x, e.y, e.id * 1.86, e.id % 2 === 0)
  let sounds = 0
  for (let i = 0; i < 220; i++) physics.tick(2 * STEP, () => sounds++)
  assert.equal(sounds, 24)
  for (const body of physics.bodies) {
    assert.ok(body.asleep)
    for (const { rb } of body.parts) {
      const { x, y, z } = rb.translation()
      assert.ok(x > 0 && x < 54 && y > 0 && y < 3 && z > -10 && z < 20, JSON.stringify({ x, y, z }))
    }
  }
  physics.dispose()
  assert.equal(scene.children.filter((o) => o.name === 'LooseHat').length, 0)
})

test('knockback follows the fired weapon even if the player swaps before impact', (t) => {
  t.mock.method(Math, 'random', () => 0.5)
  const distances = [],
    heights = []
  for (const gun of ['Twins', 'Orchestra', 'Revolver', 'Duet']) {
    const { scene, game, physics } = fixture()
    const target = game.enemies[0]
    Object.assign(game.player, { x: 6.5, y: 18, gun })
    Object.assign(target, { x: 6.5, y: 16, yaw: Math.PI / 2 })
    const rig = person(target.model)
    scene.add(rig.base)
    rig.update(target, 0.1)
    game.fire(game.player, -Math.PI / 2)
    game.player.gun = 'Twins'
    for (let i = 0; i < 18; i++) game.shots = game.shots.filter((s) => game.shot(s, STEP))
    const hits = game.events.filter((e) => e.type === 'blood')
    assert.equal(hits.length, 1)
    const body = physics.add(rig, target, hits[0], false)
    for (let i = 0; i < 18; i++) physics.tick(STEP)
    heights.push(body.chest.translation().y)
    // Include the landing and slide when measuring the throw.
    for (let i = 18; i < 2 / STEP; i++) physics.tick(STEP)
    distances.push(16 - body.chest.translation().z)
    physics.dispose()
  }
  const [pistols, tommy, revolver, shotgun] = distances
  assert.ok(pistols < tommy && tommy < revolver && revolver < shotgun, distances.join(','))
  assert.ok(revolver > 1.9 * pistols, distances.join(','))
  assert.ok(Math.abs(shotgun - 3) < 0.15, distances.join(','))
  assert.ok(heights.every((height, i) => !i || height > heights[i - 1]), heights.join(','))
})

test('a shot across the empty lobby scatters papers without waking props in other rooms', () => {
  const { game, physics } = fixture()
  const props = physics.loose.items
  const papers = props.filter((p) => p.kind === 'paper' && p.position.x < 5 && p.position.z > 10)
  assert.equal(papers.length, 4)
  Object.assign(game.player, { x: 4.12, y: 17 })
  game.fire(game.player, -Math.PI / 2)
  for (let i = 0; i < 40; i++) {
    game.shots = game.shots.filter((s) => game.shot(s, STEP))
    physics.tick(STEP)
  }
  assert.ok(papers.every((p) => p.position.y > 1.37))
  assert.ok(props.filter((p) => !papers.includes(p)).every((p) => p.sleeping))
  assert.equal(game.shots.length, 0)
  assert.ok(game.events.some((e) => e.type === 'impact' && e.kind === 'wall'))
  assert.equal(physics.bodies.length, 0)
  for (let i = 0; i < 320; i++) physics.tick(2 * STEP)
  assert.ok(papers.every((p) => p.position.y > 0 && p.sleeping))
  physics.dispose()
})

test('a volley tips the candle once, puts out its flame and passes through to a guard', () => {
  const { game, physics } = fixture()
  const candle = physics.loose.items.find((p) => p.kind === 'candle')
  Object.assign(game.player, { x: 1.1, y: 14.35, gun: 'Duet' })
  Object.assign(game.enemies[0], { x: 6.2, y: 14.35 })
  game.fire(game.player, 0)
  const shot = game.shots[3]
  game.shot(shot, 0.09)
  const first = candle.rb.linvel()
  assert.ok(first.x > 0)
  physics.loose.sweep(1.1, 14.35, { ...shot, dir: Math.PI })
  assert.deepEqual(candle.rb.linvel(), first)
  for (let i = 0; i < 100; i++) {
    game.shots = game.shots.filter((s) => game.shot(s, STEP))
    physics.tick(STEP)
  }
  assert.equal(game.enemies[0].alive, false)
  assert.equal(candle.lit, false)
  assert.ok(candle.position.x > 3.4)
  physics.dispose()
})

test('balls, cash and cards scatter, a grazed bottle tips and reset restores each prop', () => {
  const { game, physics, scene } = fixture()
  const items = physics.loose.items
  const props = ['ball', 'bottle', 'card', 'bill'].map((kind) => items.find((p) => p.kind === kind))
  const start = props.map((p) => p.position.clone())
  for (const [i, p] of props.entries()) {
    const x = p.position.x,
      z = p.position.z + (p.kind === 'bottle' ? 0.16 : 0)
    physics.loose.sweep(x - 0.12, z, { id: i, dir: 0, x: x + 0.12, y: z, impact: 1.45 })
  }
  physics.tick(0)
  assert.ok(props.every((p, i) => p.position.distanceTo(start[i]) < 0.01))
  for (let i = 0; i < 25; i++) physics.tick(STEP)
  assert.ok(props.every((p, i) => p.position.distanceTo(start[i]) > 0.15))
  physics.dispose()
  const fresh = new Ragdolls(scene, game)
  assert.ok(props.every((p, i) => fresh.loose.items[items.indexOf(p)].position.equals(start[i])))
  fresh.dispose()
})

test('a wall stops the shot before it can scatter papers in the lobby', () => {
  const { game, physics } = fixture()
  Object.assign(game.player, { x: 4.12, y: 9 })
  game.fire(game.player, Math.PI / 2)
  // The unblocked segment would cross the entire desk in one step.
  assert.equal(game.shot(game.shots[0], 0.22), false)
  assert.ok(game.events.some((e) => e.type === 'impact' && e.kind === 'wall'))
  assert.equal(physics.loose.active, false)
  physics.dispose()
})

test('a direct hit shatters a tabletop bottle once, the chips settle and reset restores the bottle', () => {
  const { game, physics, scene } = fixture()
  const { items, glass } = physics.loose
  const bottle = items.find((p) => p.kind === 'bottle' && p.rb)
  const { x, z } = bottle.position
  Object.assign(game.player, { x, y: 6.5 })
  game.fire(game.player, -Math.PI / 2, { x, y: z })
  for (let i = 0; i < 15; i++) {
    game.shots = game.shots.filter((s) => game.shot(s, STEP))
    physics.tick(STEP)
  }
  assert.ok(bottle.broken)
  assert.equal(bottle.rb.isEnabled(), false)
  assert.equal(game.shots.length, 1)
  const count = glass.shards.length
  assert.ok(count > 5)
  physics.loose.sweep(x - 0.15, z, { x: x + 0.15, y: z, dir: 0 })
  assert.equal(glass.shards.length, count)
  assert.equal(game.events.filter((e) => e.type === 'glass').length, 1)
  for (let i = 0; i < 240; i++) physics.tick(2 * STEP)
  assert.ok(glass.shards.every((s) => !s.rb && s.position.y > 0))
  assert.ok(glass.shards.some((s) => s.position.distanceTo(bottle.position) > 0.5))
  physics.dispose()
  const reset = new Ragdolls(scene, game)
  assert.equal(reset.loose.glass.shards.length, 0)
  assert.ok(reset.loose.items[items.indexOf(bottle)].rb.isEnabled())
  reset.dispose()
})

test('falling bottles break on hard contact and the glass pool stays bounded', () => {
  const { physics } = fixture()
  const { items, glass } = physics.loose
  const bottles = items.filter((p) => p.kind === 'bottle' && p.rb)
  bottles[0].rb.setTranslation({ x: 6, y: 1.45, z: 15 }, true)
  physics.loose.active = true
  physics.tick(STEP)
  assert.ok(!bottles[0].broken)
  for (let i = 0; i < 60; i++) physics.tick(2 * STEP)
  assert.ok(bottles[0].broken)
  assert.ok(bottles.slice(1).every((p) => !p.broken))
  for (const b of bottles) glass.shatter(b)
  assert.equal(glass.shards.length, MAX_SHARDS)
  physics.dispose()
})

test('breaking a bottle on a shelf leaves the shelf blocking the shot', () => {
  const { physics, game } = fixture()
  const [shelf, row] = physics.loose.shelves.entries().next().value
  const bottle = row[5]
  Object.assign(game.player, { x: bottle.position.x, y: shelf.y + 1.42 })
  game.fire(game.player, -Math.PI / 2, { x: bottle.position.x, y: bottle.position.z })
  assert.equal(game.shot(game.shots[0], 0.075), false)
  assert.ok(bottle.broken)
  assert.equal(row.filter((b) => b.broken).length, 1)
  assert.ok(game.events.some((e) => e.type === 'impact' && e.kind === 'shelf'))
  assert.ok(game.cover.includes(shelf))
  physics.dispose()
})

test('the flash tracks the equipped pistol during a dodge and only that hand recoils', () => {
  const game = new Game(),
    p = game.player,
    rig = person(p.model)
  Object.assign(p, { yaw: 0.63, dodge: 0.16, dodgeDir: -0.35 })
  for (const index of [0, 1]) {
    if (index === 1) {
      Object.assign(p, { x: 4.1, y: 16, dodge: 0 })
      game.movePlayer({ dodge: true, y: -1 }, 0.16)
      assert.ok(p.vault)
    }
    p.cool = p.flash = 0
    rig.update(p, 0)
    const pair = rig.hands.children[0]
    const before = pair.children.map((hand) => hand.localToWorld(new Vector3(0.2545, 0.05, 0)))
    game.fire(p, p.yaw)
    const shot = game.shots.at(-1)
    assert.ok(before[index].distanceTo(new Vector3(shot.x, shot.height, shot.y)) < 0.01)
    rig.update(p, 0)
    const after = pair.children.map((hand) => hand.localToWorld(new Vector3(0.2545, 0.05, 0)))
    assert.ok(before[index].distanceTo(after[index]) > 0.08)
    assert.ok(before[1 - index].distanceTo(after[1 - index]) < 0.001)
  }
})

test('diving across the lobby desk scatters paperwork without firing', () => {
  const { game, physics } = fixture()
  const p = game.player
  const papers = physics.loose.items.filter((item) => item.kind === 'paper' && item.position.z > 10)
  Object.assign(p, { x: 4.1, y: 16 })
  for (let i = 0; i < 42; i++) {
    game.tick(i === 0 ? { dodge: true, y: -1 } : {})
    physics.tick(STEP)
  }
  assert.equal(papers.length, 4)
  assert.ok(papers.every((item) => !item.sleeping && item.position.y > 1.35))
  assert.ok(game.events.every((e) => e.type !== 'fire'))
  assert.equal(p.vault, null)
  physics.dispose()
})

test('pool balls roll on the felt, bank off a cushion, slow down and sleep', () => {
  const { physics, game } = fixture()
  const { balls } = physics.loose
  const ball = balls[3],
    start = ball.position.clone()
  const { x, z } = start
  physics.loose.sweep(x - 0.25, z, { x: x + 0.1, y: z, dir: 0, id: 17 })
  const initial = ball.rb.linvel().x
  let bounced = false
  for (let i = 0; i < 540; i++) {
    game.time += STEP
    physics.tick(STEP)
    if (i === 7) assert.ok(Math.abs(ball.rotation.z) > 0.1)
    assert.ok(Math.abs(ball.position.y - start.y) < 1e-5)
    assert.ok(Math.abs(ball.position.x - ball.table.x) < ball.table.halfWidth)
    assert.ok(Math.abs(ball.position.z - ball.table.z) < ball.table.halfDepth)
    if (ball.rb.linvel().x < 0) bounced = true
    assert.ok(Math.abs(ball.rb.linvel().x) <= initial)
  }
  assert.ok(bounced)
  assert.ok(game.events.some((e) => e.type === 'cushion'))
  assert.ok(ball.sleeping)
  assert.ok(balls.slice(5).every((b) => b.sleeping))
  assert.equal(physics.loose.active, false)
  physics.dispose()
})

test('a rolling ball transfers momentum to another ball without a second hit', () => {
  const { physics, game } = fixture()
  const [a, b] = physics.loose.balls
  const { x, z } = a.table,
    y = a.position.y
  for (const [i, ball] of [a, b].entries()) {
    ball.rb.setTranslation({ x: x - 0.65 + i * 0.65, y, z: z - 0.2 }, false)
    ball.position.copy(ball.rb.translation())
  }
  physics.loose.sweep(x - 0.85, z - 0.2, { x: x - 0.5, y: z - 0.2, dir: 0, id: 1 })
  assert.equal(b.rb.linvel().x, 0)
  for (let i = 0; i < 21; i++) {
    game.time += STEP
    physics.tick(STEP)
  }
  assert.ok(b.rb.linvel().x > 2.8)
  assert.ok(a.rb.linvel().x < 0.5)
  assert.ok(game.events.filter((e) => e.type === 'billiard').length >= 2)
  physics.dispose()
})

test('all six pockets on both tables capture balls once, ignore later hits and reset on retry', () => {
  const { physics, scene, game } = fixture()
  const { balls } = physics.loose
  const original = balls.map((b) => b.position.clone())
  const tables = [balls[0].table, balls[5].table]
  for (const table of tables) {
    assert.equal(table.pockets.length, 6)
    const ball = balls.find((b) => b.table === table)
    for (const [index, pocket] of table.pockets.entries()) {
      const dx = pocket.x - table.x,
        dz = pocket.z - table.z,
        dir = Math.atan2(dz, dx)
      const x = pocket.x - 0.38 * Math.cos(dir),
        z = pocket.z - 0.38 * Math.sin(dir)
      ball.rb.setEnabled(true)
      ball.pocket = null
      ball.pocketed = false
      ball.rb.setTranslation({ x, y: original[0].y, z }, true)
      ball.position.copy(ball.rb.translation())
      const before = game.events.filter((e) => e.type === 'pocket').length
      physics.loose.sweep(x - 0.1 * Math.cos(dir), z - 0.1 * Math.sin(dir), { x, y: z, dir, id: index })
      for (let i = 0; i < 15; i++) physics.tick(STEP)
      assert.ok(ball.pocket && !ball.pocketed)
      assert.ok(ball.position.y < original[0].y)
      for (let i = 0; i < 25; i++) physics.tick(STEP)
      assert.ok(ball.pocketed)
      assert.equal(ball.rb.isEnabled(), false)
      const oldVolley = ball.volley
      physics.loose.sweep(pocket.x - 0.1, pocket.z, { x: pocket.x + 0.1, y: pocket.z, dir: 0, id: 99 })
      assert.equal(ball.volley, oldVolley)
      assert.equal(game.events.filter((e) => e.type === 'pocket').length, before + 1)
    }
  }
  physics.dispose()
  const reset = new Ragdolls(scene, game)
  assert.equal(reset.loose.balls.length, 10)
  assert.ok(
    reset.loose.balls.every((b, i) => b.position.equals(original[i]) && b.rb.isEnabled() && !b.pocketed),
  )
  reset.dispose()
})

test('a shot in bullet time can pocket a ball without stopping the projectile', () => {
  const { game, physics } = fixture()
  const p = game.player,
    ball = physics.loose.balls[3]
  const { x, z } = ball.table
  // Keep the first pistol, ball and middle pocket on one line.
  Object.assign(p, { x: x - 0.285, y: z + 2.2 })
  game.actors = [p]
  game.enemies = []
  ball.rb.setTranslation({ x, y: ball.position.y, z }, false)
  ball.position.copy(ball.rb.translation())
  const input = { slow: true, yaw: -Math.PI / 2 }
  for (let i = 0; i < 320; i++) {
    const time = game.time
    game.tick({ ...input, fire: i === 0 })
    physics.tick(game.time - time)
    if (i === 60) {
      assert.ok(ball.position.z < z)
      assert.ok(!ball.pocketed)
      assert.equal(game.shots.length, 1)
      assert.ok(game.shots[0].y < ball.position.z)
    }
  }
  assert.ok(ball.pocketed)
  assert.equal(ball.pocket.z, z - ball.table.halfDepth)
  assert.equal(p.ammo, 15)
  physics.dispose()
})

test('a shotgun fall keeps the head close to the captured neck pose on all three rigs', () => {
  const { physics, fall } = fixture()
  const entries = [
    fall(0, 6, 17, Math.PI, true, { dodge: 0.07, dodgeDir: 0, vx: 3 }, 2.4),
    fall(1, 6, 14, -Math.PI / 2, false, { stun: 1 }, 2.4),
    fall(2, 9, 16, -1, true, {}, 2.4),
  ]
  const start = entries.map(({ rig }) => rig.bones.Head.quaternion.clone())
  const maximum = [0, 0, 0]
  for (let i = 0; i < 400; i++) {
    physics.tick(STEP)
    entries.forEach(({ rig }, j) => {
      maximum[j] = Math.max(maximum[j], start[j].angleTo(rig.bones.Head.quaternion))
    })
  }
  physics.dispose()
  assert.ok(maximum.every((a) => a < 0.5), 'peak neck deflection in radians ' + maximum)
})

test('shoulders give under a shotgun hit without spinning around the torso', () => {
  const { physics, fall } = fixture()
  const arms = []
  for (let i = 0; i < 3; i++) {
    const { rig } = fall(i, 3 + i * 3, 16, i * 2.2, false, {}, 2.4)
    for (const bone of [rig.bones.ArmL, rig.bones.ArmR])
      arms.push({ bone, initial: bone.quaternion.clone(), peak: 0 })
  }
  for (let i = 0; i < 320; i++) {
    physics.tick(STEP)
    for (const arm of arms) arm.peak = Math.max(arm.peak, arm.initial.angleTo(arm.bone.quaternion))
  }
  physics.dispose()
  assert.ok(arms.every((a) => a.peak > 0.05 && a.peak < 1.95), arms.map((a) => a.peak).join(', '))
})

test('a pillar sheds facing stones, keeps its core as cover and resets on retry', () => {
  const { physics, game, scene } = fixture()
  const fixtures = physics.loose.fixtures
  const [column, rim] = fixtures.columns.entries().next().value
  const shot = { x: column.x, y: column.y + 1, age: 0, dir: -Math.PI / 2, speed: 30, impact: 2.4 }
  const size = rim.length
  assert.equal(game.shot(shot, 0.1), false)
  assert.equal(rim.length, size - 2)
  const debris = [...fixtures.moving]
  assert.equal(debris.length, 2)
  assert.ok(game.cover.includes(column))
  assert.ok(!game.clear({ x: column.x, y: column.y + 1 }, { x: column.x, y: column.y - 1 }))
  for (let i = 0; i < 260; i++) physics.tick(STEP * 2)
  assert.ok(debris.every((d) => !d.body && d.position.y > 0 && d.position.y < 1.8))
  assert.equal(fixtures.moving.size, 0)
  physics.dispose()
  const fresh = new Ragdolls(scene, game)
  assert.equal(fresh.loose.fixtures.columns.get(column).length, size)
  fresh.dispose()
})

test('piano strikes match the keys, suppress duplicate pellets and release after impact', () => {
  const { game, physics } = fixture()
  const [piano, keys] = physics.loose.fixtures.pianos.entries().next().value
  for (const index of [0, 7, 7, 14]) {
    const shot = { x: keys[index].position.x, y: piano.y + 1.2, volley: 23, age: 0, dir: -Math.PI / 2, speed: 30 }
    assert.equal(game.shot(shot, 0.04), false)
  }
  assert.deepEqual(game.events.filter((e) => e.type === 'piano').map((e) => e.note), [0, 7, 14])
  physics.tick(STEP)
  assert.ok(keys[7].position.y < keys[6].position.y)
  for (let i = 0; i < 40; i++) physics.tick(STEP)
  assert.equal(keys[7].position.y, keys[6].position.y)
  physics.dispose()
})

test('the lobby bell gives one reward after three separate volleys, ignoring dives and misses', () => {
  const { game, physics } = fixture()
  const { fixtures } = physics.loose
  const [bell] = fixtures.bells
  const { x, z } = bell.position
  const strike = (volley, side = 0, vault = null) =>
    physics.loose.sweep(x + side, z + 0.5, { x: x + side, y: z - 0.5, volley, vault, dir: -Math.PI / 2 })
  strike(1, 0, { dodgeDir: 0 })
  strike(2, 0.3)
  assert.equal(bell.rings, 0)
  for (let i = 0; i < 7; i++) strike(3)
  strike(4)
  assert.ok(bell.coins.every((c) => c.hidden))
  strike(5)
  strike(6)
  assert.deepEqual(game.events.filter((e) => e.type === 'bell').map((e) => e.jackpot), [false, false, true, false])
  assert.ok(bell.coins.every((c) => !c.hidden && c.body))
  for (let i = 0; i < 260; i++) physics.tick(STEP * 2)
  assert.ok(bell.coins.every((c) => !c.body && c.position.y > 0))
  physics.dispose()
})

test('every bank desk bell rings and pays out independently, once per round', (t) => {
  const game = new Game(1929, 'Medium', bank)
  const physics = new Ragdolls(new Scene(), game)
  t.after(() => physics.dispose())
  const { bells } = physics.loose.fixtures
  assert.equal(bells.length, 3)
  for (const bell of bells) {
    const { x, z } = bell.position
    for (let i = 0; i < 4; i++) {
      const volley = {}
      for (let pellet = 0; pellet < 7; pellet++)
        game.shot({ x, y: z + 0.49, dir: -Math.PI / 2, speed: 30, age: 0, volley }, 0.03)
      assert.equal(bell.rings, i + 1)
      assert.ok(bell.coins.every((c) => c.hidden === (i < 2)))
    }
  }
  const events = game.events.filter((e) => e.type === 'bell')
  assert.equal(events.length, 12)
  assert.equal(events.filter((e) => e.jackpot).length, 3)
})

test('a desk lamp shatters once without stopping the shot and returns on restart', () => {
  const { scene, game, physics } = fixture()
  const { lamps, glass } = physics.loose
  const lamp = lamps.tables.find((l) => l.kind === 'desk' && l.y > 10)
  const target = game.enemies[0]
  Object.assign(target, { x: lamp.x + 1.7, y: lamp.y })
  const shot = { x: lamp.x - 0.8, y: lamp.y, dir: 0, speed: 30, age: 0, owner: game.player }
  game.shot(shot, 0.1)
  assert.ok(lamp.broken)
  assert.equal(target.alive, false)
  assert.equal(lamps.broken, 1)
  const pieces = glass.shards.length
  assert.ok(pieces > 0)
  physics.loose.sweep(lamp.x - 0.4, lamp.y, { x: lamp.x + 0.4, y: lamp.y, dir: 0 })
  assert.equal(glass.shards.length, pieces)
  assert.equal(game.events.filter((e) => e.type === 'lamp').length, 1)
  assert.equal(game.events.filter((e) => e.type === 'glass').length, 1)
  physics.dispose()
  const reset = new Ragdolls(scene, game)
  assert.equal(reset.loose.lamps.broken, 0)
  assert.ok(reset.loose.lamps.items.every((l) => !l.broken))
  reset.dispose()
})

test('a wall lamp only breaks on its own wall and its glass lands on the struck side', () => {
  const { game, physics } = fixture()
  const { lamps, glass } = physics.loose
  const lamp = lamps.items.find((l) => l.kind === 'wall' && l.y === 10 && l.x < 6)
  const shot = (x) => ({ x, y: 12, dir: -Math.PI / 2, speed: 30, age: 0, owner: game.enemies[0] })
  game.shot(shot(lamp.x - 0.65), 0.1)
  assert.equal(lamps.broken, 0)
  game.shot(shot(lamp.x), 0.1)
  assert.ok(lamp.broken)
  assert.equal(lamps.broken, 1)
  assert.ok(glass.shards.length > 0)
  for (let i = 0; i < 60; i++) {
    physics.tick(STEP)
    assert.ok(glass.shards.every((s) => s.position.z > 10))
  }
  physics.dispose()
})

test('freight work lights ignore vaults and cover stops shots before the wall lamp', () => {
  const game = new Game(1929, 'Hard', freight)
  const physics = new Ragdolls(new Scene(), game)
  const { lamps } = physics.loose
  const work = lamps.tables.find((l) => l.kind === 'work')
  physics.loose.sweep(work.x - 0.6, work.y, { x: work.x + 0.6, y: work.y, dodgeDir: 0, vault: {} })
  assert.equal(lamps.broken, 0)
  const wall = lamps.items.find((l) => l.x === 9 && l.y > 8 && l.y < 9)
  const shot = (x, y, target) => ({
    x, y, dir: Math.atan2(target.y - y, target.x - x), speed: 32, age: 0, owner: game.player,
  })
  game.shot(shot(4.6, 13, wall), 0.25)
  assert.ok(game.events.some((e) => e.type === 'impact' && e.kind === 'crate'))
  assert.equal(lamps.broken, 0)
  game.shot(shot(4.6, 13, work), 0.2)
  assert.ok(work.broken)
  assert.equal(lamps.broken, 1)
  physics.dispose()
})

test('shooting a reserve cart scatters gold and bills without disturbing the other carts', (t) => {
  t.mock.method(Math, 'random', () => 0.55)
  const game = new Game(1929, 'Medium', bank)
  const physics = new Ragdolls(new Scene(), game)
  t.after(() => physics.dispose())
  const { tabletop } = physics.loose
  const bars = tabletop.filter((item) => item.kind === 'ingot')
  const bills = tabletop.filter((item) => item.kind === 'bill')
  const shot = { x: 18.8, y: 6.2, dir: Math.PI, speed: 30, age: 0, owner: game.player, impact: 1.45 }
  game.shot(shot, 0.15)
  assert.ok(bars.some((item) => item.rb.linvel().x < -1))
  assert.ok(bills.some((item) => item.rb.linvel().y > 1))
  assert.ok(bars.filter((item) => item.position.x > 20).every((item) => item.rb.isSleeping()))
  for (let i = 0; i < 1 / STEP; i++) physics.tick(STEP)
  assert.ok(bars.some((item) => item.position.y < 1))
})
