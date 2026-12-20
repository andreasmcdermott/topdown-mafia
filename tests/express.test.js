import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, STEP, dist } from '../src/sim.js'
import { express, coaches } from '../src/express.js'

test('Night Express patrols stay aboard and all six cars are reachable', () => {
  const g = new Game(1929, 'Hard', express)
  const visits = g.enemies.map(() => new Set())
  for (const e of g.enemies) {
    for (const p of e.path) assert.ok(g.clear(p, p, true), 'blocked guard ' + e.id)
    let from = g.player
    for (const to of g.route(from, e)) {
      assert.ok(g.clear(from, to, true), 'unreachable guard ' + e.id)
      from = to
    }
  }
  for (let i = 0; i < 16 / STEP; i++) {
    g.tick({})
    g.enemies.forEach((e, j) => visits[j].add(e.leg))
  }
  assert.equal(g.status, 'playing')
  g.enemies.forEach((e, j) => assert.equal(visits[j].size, e.path.length))
})

test('a bullet through a train window shatters only the struck pane once per run', () => {
  const g = new Game(1929, 'Medium', express)
  const pane = { x: 4.42, y: 0 }
  const p = g.player
  p.x = pane.x
  for (let i = 0; i < 2; i++) {
    g.fire(p, -Math.PI / 2, pane)
    for (let t = 0; t < 32; t++) g.tick({})
  }
  assert.equal(g.fired, 2)
  assert.equal(g.brokenWindows.size, 1)
  assert.equal(g.events.filter((e) => e.pane).length, 1)
  assert.equal(new Game(1929, 'Medium', express).brokenWindows, undefined)
})

test('the rear stays connected for stragglers and empty guns, then drops away and seals the gangway', () => {
  const g = new Game(1929, 'Easy', express)
  g.player.x = 18.6
  g.tick({})
  assert.equal(g.trainCut, undefined)
  g.kill(g.enemies[0], 0)
  g.kill(g.enemies[1], 0)
  g.player.ammo = 0
  g.tick({})
  assert.equal(g.trainCut, undefined)
  assert.equal(g.drops.length, 2)
  g.player.ammo = 1
  g.tick({})
  assert.equal(g.trainCut, 15.5)
  assert.equal(g.drops.length, 0)
  for (let i = 0; i < 100; i++) g.tick({ x: -1 })
  assert.ok(g.player.x > g.trainCut)
  assert.equal(g.events.filter((e) => e.type === 'uncouple').length, 1)
})

test('the Night Express can be cleared by fighting through to the Don with scavenged weapons', () => {
  const goals = [
    [7.4, 3.7],
    [8.3, 2.5],
    [11.35, 2.5],
    [12, 3.7],
    [19.55, 3.7],
    [22.25, 4.72],
    [26, 4.72],
    [28.46, 3.7],
    [36, 3.7],
    [40.6, 3.42],
    [43.12, 3.5],
    [46.75, 3.7],
    [54.22, 3.7],
    [55.14, 4.72],
    [59.1, 4.7],
    [60.25, 4.15],
    [63, 3.7],
    [72.25, 3.7],
    [77.36, 3.7],
    [82, 3.7],
    [87.35, 3.7],
    [87.35, 2.42],
    [90.64, 2.42],
    [90.64, 5.45],
    [92.47, 5.45],
    [95.94, 5.33],
  ]
  const g = new Game(1929, 'Medium', express)
  const p = g.player
  let i = 0
  for (let t = 0; t < 4200 && g.status === 'playing'; t++) {
    const [x, y] = goals[i] || [p.x, p.y]
    const len = Math.hypot(x - p.x, y - p.y)
    if (len < 0.12 && i < goals.length) {
      i++
      continue
    }
    const target = g.enemies
      .filter((e) => e.alive && g.clear(p, e) && dist(e, p) < 12.5)
      .sort((a, b) => dist(a, p) - dist(b, p))[0]
    const yaw = target ? Math.atan2(target.y - p.y, target.x - p.x) : p.yaw
    const pick = g.near?.ammo > p.ammo && g.near.ammo > 1
    g.tick({
      dodge: !p.dodgeCool && g.shots.some((s) => s.owner.id && dist(s, p) < 2.5),
      x: (x - p.x) / (len || 1),
      y: (y - p.y) / (len || 1),
      pick,
      fire: !!target && !p.cool,
      target,
      yaw,
    })
  }
  assert.equal(g.status, 'won')
  assert.ok(g.events.some((e) => e.type === 'equip'))
  assert.equal(g.events.filter((e) => e.type === 'uncouple').length, coaches.length - 1)
  assert.equal(g.enemies.at(-1).alive, false)
})
