import test from 'node:test'
import assert from 'node:assert/strict'
import { Game, STEP, dist } from '../src/sim.js'
import { bank } from '../src/bank.js'

test('both wings and the reserve are reachable and all bank patrols stay quiet at spawn', () => {
  const g = new Game(1929, 'Hard', bank)
  for (const e of g.enemies) {
    let previous = g.player
    for (const point of g.route(previous, e)) {
      assert.ok(g.clear(previous, point, true), 'blocked route to guard ' + e.id)
      previous = point
    }
  }
  const legs = g.enemies.map(() => new Set())
  for (let i = 0; i < 32 / STEP; i++) {
    g.tick({})
    for (const e of g.enemies) {
      assert.equal(bank.roomAt(e), bank.roomAt(e.path[0]))
      legs[e.id - 1].add(e.leg)
    }
  }
  assert.ok(g.enemies.every((e) => e.state === 'patrol' && legs[e.id - 1].size === e.path.length))
  assert.ok(g.doors.every((d) => d.open === 0))
  assert.equal(g.panic, false)
})

test('a teller pane stops the first shot and leaves a low counter between the intact windows', () => {
  const g = new Game(1929, 'Medium', bank)
  const guard = g.enemies.find((e) => e.x === 18.8)
  Object.assign(g.player, { x: guard.x, y: 19 })
  assert.ok(!g.clear(g.player, guard))
  const fire = () => g.shot({ x: guard.x, y: 19, dir: -Math.PI / 2, age: 0, speed: 30, owner: g.player }, 0.2)
  fire()
  assert.ok(guard.alive && g.clear(g.player, guard))
  assert.ok(!g.clear(g.player, guard, true))
  assert.equal(g.solid.filter((r) => r.pane).length, 5)
  assert.ok(g.events.some((e) => e.type === 'shatter' && e.pane))
  fire()
  assert.ok(!guard.alive)
  g.movePlayer({ y: -1, dodge: true }, STEP)
  assert.ok(g.player.vault)
  assert.equal(new Game(1929, 'Medium', bank).solid.filter((r) => r.pane).length, 6)
})

test('the heavy vault opens by shot or on foot and stays open until restart', () => {
  for (const shot of [true, false]) {
    const g = new Game(1929, 'Medium', bank)
    const door = g.doors.find((d) => d.vault)
    assert.equal(door.open, 0)
    if (shot) {
      g.shot({ x: 23, y: 12, dir: -Math.PI / 2, age: 0, speed: 30, owner: g.player }, 0.1)
      assert.ok(g.enemies.some((e) => bank.roomAt(e) === 2 && e.state === 'investigate'))
    } else Object.assign(g.player, { x: 23, y: 10.95 })
    for (let i = 0; i < 0.2 / STEP; i++) g.updateDoors(STEP)
    assert.ok(door.open > 0 && door.open < 0.5)
    g.player.y = 18
    for (let i = 0; i < 5 / STEP; i++) g.updateDoors(STEP)
    assert.equal(door.open, 1)
    assert.ok(g.clear({ x: 23, y: 12 }, { x: 23, y: 8 }))
  }
})

test('clear all nine rooms on Medium, flanking through Records and picking up dropped guns', () => {
  const goals = [
    [8, 31],
    [8, 32.8],
    [4, 32.8],
    [4, 30.2],
    [5.4, 30.15],
    [5.4, 27],
    [4, 27],
    [4, 20],
    [9, 20],
    [9, 12],
    [11.5, 12.7],
    [11.5, 6.8],
    [4, 6.8],
    [11.5, 6.8],
    [11.5, 12.7],
    [19, 12.7],
    [19, 14.8],
    [23, 14.8],
    [23, 20],
    [16, 20],
    [30, 20],
    [34.6, 20],
    [34.6, 21.9],
    [42, 21.9],
    [42, 28.4],
    [37.7, 28.4],
    [37.7, 32.9],
    [44.2, 32.9],
    [44.2, 28],
    [42, 28],
    [42, 21.9],
    [43.3, 21.9],
    [43.3, 18.3],
    [37, 18.3],
    [37, 11.4],
    [39.5, 11.4],
    [39.5, 6.25],
    [39.5, 2.5],
    [39.5, 11],
    [37, 11.7],
    [37, 12.7],
    [27, 12.7],
    [27, 14.5],
    [23, 14.5],
    [23, 5],
    [19, 5],
    [19, 2.3],
  ]
  const g = new Game(1929, 'Medium', bank),
    p = g.player
  const visited = new Set()
  let i = 0
  for (let t = 0; t < 8200 && g.status === 'playing'; t++) {
    const [x, y] = goals[i] ?? [p.x, p.y]
    const len = Math.hypot(x - p.x, y - p.y)
    if (len < 0.13 && i < goals.length) {
      i++
      continue
    }
    const target = g.enemies
      .filter((e) => e.alive && g.clear(p, e) && dist(p, e) < 10)
      .sort((a, b) => dist(p, a) - dist(p, b))[0]
    g.tick({
      x: (x - p.x) / (len || 1),
      y: (y - p.y) / (len || 1),
      pick: g.near?.ammo > p.ammo && g.near.ammo > 1,
      fire: !!target && !p.cool,
      target,
      yaw: target ? Math.atan2(target.y - p.y, target.x - p.x) : p.yaw,
    })
    visited.add(bank.roomAt(p))
  }
  assert.equal(g.status, 'won')
  assert.equal(visited.size, bank.rooms.length)
  assert.equal(g.enemies.filter((e) => !e.alive).length, 26)
  assert.ok(g.events.some((e) => e.type === 'equip'))
})
