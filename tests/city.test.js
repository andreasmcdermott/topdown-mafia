import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CityDrive,
  blocks,
  bridges,
  carPose,
  channel,
  jobs,
  pavementHeight,
  river,
  route,
} from '../src/city.js'
import { STEP } from '../src/sim.js'

function advance(game, seconds, input = {}) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) game.tick(input)
}

test('drive to the hotel, freeze traffic on the map, and enter a job regardless of the selected route', () => {
  const g = new CityDrive()
  advance(g, 2.3, { gas: 1 })
  assert.equal(g.nearby, jobs[0])
  const snapshot = structuredClone(g.cars)
  g.bigMap = true
  advance(g, 1, { gas: 1, pick: true })
  assert.deepEqual(g.cars, snapshot)
  assert.ok(!g.enter)
  g.cycle()
  assert.equal(g.target, jobs[1])
  g.bigMap = false
  g.tick({ pick: true })
  assert.equal(g.enter, jobs[0])
  assert.equal(g.speed, 0)
  assert.equal(g.cleared.size, 0)
})

test('turn right at the first intersection and brake at Pier 7', () => {
  const g = new CityDrive()
  g.cycle()
  advance(g, 1, { gas: 1 })
  advance(g, 0.65, { gas: 1, x: 1 })
  advance(g, 1.6, { gas: 1 })
  advance(g, 1.5, { handbrake: true })
  assert.ok(g.speed < 0.01)
  assert.equal(g.nearby, jobs[1])
  assert.equal(g.events.length, 0)
})

test('only distinct wins uncover new jobs, and recovery keeps the last stop and leads', () => {
  const g = new CityDrive()
  assert.deepEqual(g.known.slice(0, 2), jobs.slice(0, 2))
  assert.equal(g.known.filter((j) => j.id === 'speakeasy').length, 3)
  Object.assign(g.player, { x: jobs[2].x, y: jobs[2].y })
  g.tick({ pick: true })
  assert.ok(!g.enter)
  Object.assign(g.player, { x: jobs[1].x, y: jobs[1].y })
  g.tick({ pick: true })
  g.complete(g.enter)
  g.complete(g.enter)
  assert.equal(g.target, jobs[2])
  assert.equal(g.known.length, 6)
  g.player.y = 65
  g.recover()
  assert.equal(g.nearby, jobs[1])
  assert.equal(g.cleared.size, 1)
  g.complete(jobs[2])
  assert.equal(g.target, jobs[3])
  assert.ok(!g.known.includes(jobs[5]))
  g.complete(jobs[0])
  g.complete(jobs[3])
  assert.ok(!g.known.includes(jobs[5]))
  g.complete(jobs[4])
  assert.equal(g.target, jobs[5])
  assert.ok(!g.known.includes(jobs[6]))
  g.complete(jobs[5])
  assert.equal(g.target, jobs[6])
  g.complete(jobs[6])
  assert.match(g.message, /Free drive/)
})

test('all pairs of job markers have street routes outside city blocks', () => {
  const g = new CityDrive()
  g.complete(jobs[4])
  g.complete(jobs[5])
  for (const a of g.known)
    for (const b of g.known) {
      const points = route(a, b)
      assert.equal(points[0], a)
      assert.equal(points.at(-1), b)
      for (let i = 1; i < points.length; i++) {
        const start = points[i - 1],
          end = points[i]
        for (let j = 0; j <= 100; j++) {
          const x = start.x + ((end.x - start.x) * j) / 100,
            y = start.y + ((end.y - start.y) * j) / 100
          assert.ok(!channel.some((b) => Math.abs(x - b.x) < b.w && Math.abs(y - b.y) < b.h))
          assert.ok(!blocks.some((b) => Math.abs(x - b.x) < 14 && Math.abs(y - b.y) < 12))
        }
      }
    }
})

test('traffic and pedestrians circulate around a parked car', () => {
  const g = new CityDrive()
  const start = g.walkers[0].x
  const cars = structuredClone(g.traffic)
  advance(g, 30)
  assert.equal(g.player.y, 14)
  assert.notEqual(g.walkers[0].x, start)
  assert.ok(g.traffic.some((a, i) => Math.abs(a.x - cars[i].x) > 10))
})

test('reverse, skid and stop on the handbrake', () => {
  const g = new CityDrive()
  advance(g, 0.6, { brake: 1 })
  assert.ok(g.player.y > 15)
  advance(g, 0.05, { handbrake: true, x: 1 })
  assert.ok(g.player.skid)
  assert.ok(g.player.yaw < -Math.PI / 2)
  advance(g, 1, { handbrake: true })
  assert.ok(g.speed < 0.1)
})

test('a diagonal corner cut climbs and descends the curb without a crash', () => {
  const g = new CityDrive()
  Object.assign(g.player, { x: 2, y: 12, yaw: -Math.PI / 4, vx: 10, vy: -10 })
  const height = () => pavementHeight(g.player.x, g.player.y)
  assert.equal(height(), 0)
  advance(g, 0.43, { gas: 1 })
  assert.ok(height() > 0.15)
  advance(g, 0.4, { gas: 1 })
  assert.equal(height(), 0)
  assert.ok(g.player.x > 12 && g.player.y < 2)
  assert.equal(g.events.length, 0)
})

test('cars can follow the sidewalk along a block but stop at a building', () => {
  const g = new CityDrive()
  Object.assign(g.player, { x: 40, y: -6.95, yaw: 0, vx: 20 })
  advance(g, 1.6, { gas: 1 })
  assert.ok(g.player.x > 76)
  assert.equal(g.events.length, 0)
  Object.assign(g.player, { x: 60, y: -3, yaw: -Math.PI / 2, vx: 0, vy: -12 })
  advance(g, 0.28, { gas: 1 })
  assert.ok(g.player.y < -6 && g.player.y > -7)
  assert.equal(g.events.length, 0)
  advance(g, 0.1, { gas: 1 })
  assert.ok(g.player.y > -7)
  assert.equal(g.events.at(-1).type, 'crash')
})

test('the striped car can be lost or shoved over the curb into a park wall', () => {
  const g = new CityDrive()
  g.traffic = []
  g.cars = [g.player, g.rival]
  advance(g, 5)
  assert.ok(!g.rival.chasing)
  Object.assign(g.player, { x: -43, y: -18 })
  g.tick({})
  assert.ok(g.rival.chasing)
  assert.equal(g.events.at(-1).type, 'horn')
  Object.assign(g.player, { x: 60, y: 3 })
  g.tick({})
  assert.ok(!g.rival.chasing)
  Object.assign(g.player, { x: -3, y: 12, yaw: 0, vx: 21, vy: 0 })
  Object.assign(g.rival, { x: 2, y: 12, yaw: Math.PI / 2, vx: 0, vy: 0 })
  advance(g, 0.5, { gas: 1 })
  assert.ok(g.rival.x > 6 && !g.rival.wrecked)
  advance(g, 0.1, { gas: 1 })
  assert.ok(g.rival.wrecked)
  assert.ok(!g.rival.chasing)
  assert.equal(g.rival.vx, 0)
  assert.equal(g.events.at(-1).type, 'crash')
})

test('all Bluebird approaches count as one job and the ledger opens the station even on a first win', () => {
  const g = new CityDrive()
  for (const entrance of ['kitchen', 'front', 'alley']) {
    const stop = g.known.find((j) => j.entrance === entrance)
    Object.assign(g.player, { x: stop.x, y: stop.y })
    g.tick({ pick: true })
    assert.equal(g.enter, stop)
    g.complete(stop)
    assert.equal(g.cleared.size, 1)
    assert.equal(g.target.id, 'express')
    assert.ok(g.known.some((j) => j.id === 'river'))
    assert.ok(!g.known.some((j) => j.id === 'getaway'))
    g.recover()
    assert.equal(g.nearby, stop)
  }
})

test('the route uses a real bridge in both directions, even when starting mid-span', () => {
  const north = jobs.find((j) => j.id === 'express')
  const south = jobs.find((j) => j.id === 'getaway')
  assert.ok(north.x > river.right && south.x > river.right)
  // Approaching the turn, stay on the avenue until the actual cross street.
  assert.deepEqual(route({ x: -80, y: -44 }, north)[1], { x: -80, y: -36 })
  for (const [a, b, y] of [
    [jobs[0], north, -36],
    [jobs[4], south, 36],
  ]) {
    const points = route(a, b)
    assert.ok(points.some((p) => p.x === 80 && p.y === y))
    assert.ok(points.some((p) => p.x === 120 && p.y === y))
    assert.deepEqual(route(b, a), points.reverse())
    const center = { x: 100, y }
    assert.equal(route(center, a)[1].x, 80)
    assert.equal(route(center, b)[1].x, 120)
  }
})

function openStreets() {
  const g = new CityDrive()
  g.traffic = []
  g.cars = [g.player]
  return g
}

test('drive across both spans, with solid quays and guard rails around open water', () => {
  for (const y of bridges) {
    const g = openStreets()
    Object.assign(g.player, { x: 80, y, yaw: 0, vx: 22 })
    advance(g, 1.8, { gas: 1 })
    assert.ok(g.player.x > 120)
    assert.equal(g.events.length, 0)
    Object.assign(g.player, { x: 100, y, yaw: Math.PI / 2, vx: 0, vy: 19 })
    advance(g, 0.4, { gas: 1 })
    assert.ok(g.player.y <= y + 4)
    assert.equal(g.events.at(-1).type, 'crash')
  }
  for (const side of [1, -1]) {
    const g = openStreets()
    Object.assign(g.player, { x: 100 - side * 20, y: 0, yaw: side > 0 ? 0 : Math.PI, vx: side * 20 })
    advance(g, 0.6, { gas: 1 })
    assert.ok(side > 0 ? g.player.x < river.left : g.player.x > river.right)
    assert.equal(g.events.at(-1).type, 'crash')
  }
})

test('each marked alley is drivable and routes out to a street', () => {
  const alleys = blocks.filter((b) => b.alley)
  assert.equal(alleys.length, 5)
  for (const b of alleys) {
    const g = openStreets()
    Object.assign(g.player, { x: b.x, y: b.y - 18, yaw: Math.PI / 2, vy: 20 })
    advance(g, 0.75, { gas: 1 })
    const exit = route(g.player, jobs[0])[1]
    assert.equal(exit.x, b.x)
    assert.equal(Math.abs(exit.y - b.y), 18)
    advance(g, 0.85, { gas: 1 })
    assert.ok(g.player.y >= b.y + 18)
    assert.equal(g.events.length, 0)
  }
})

test('streetcar warns and stops for a car, respects the paused map and reverses at the terminal', () => {
  const g = openStreets()
  Object.assign(g.player, { x: g.tram.x, y: -36, yaw: 0 })
  advance(g, 4)
  assert.ok(g.tram.y < -41 && g.tram.y > -42)
  assert.equal(g.tram.speed, 0)
  assert.ok(g.events.some((e) => e.type === 'bell'))
  g.player.x = 150
  g.bigMap = true
  const paused = { ...g.tram }
  advance(g, 1)
  assert.deepEqual(g.tram, paused)
  g.bigMap = false
  advance(g, 18)
  assert.equal(g.tram.dir, -1)
  assert.ok(g.tram.y < 60 && g.tram.y > 20)
})

function sidewalk() {
  const g = openStreets()
  const a = g.walkers.find((p) => p.block.id === 10)
  const { x, y } = a.block
  Object.assign(a, { x, y: y - 10.4, yaw: 0, next: 1, lookIn: 0 })
  g.walkers = [a]
  Object.assign(g.player, { x: x - 9, y: a.y, yaw: 0, vx: 18 })
  return { g, a }
}

test('a pedestrian jumps clear of the car and returns to the same stretch of sidewalk', () => {
  const { g, a } = sidewalk()
  const { x, y, next, speed } = a
  advance(g, 0.16, { gas: 1 })
  assert.ok(a.dodge > 0 && a.y < y - 1, 'jump away from the park wall')
  g.bigMap = true
  const height = a.dodge
  advance(g, 0.4)
  assert.equal(a.dodge, height)
  g.bigMap = false
  advance(g, 0.34, { gas: 1 })
  assert.ok(a.dodge === 0 && a.y < y - 2)
  advance(g, 1.6)
  assert.ok(!a.hop && a.x > x && Math.abs(a.y - y) < 0.1)
  assert.equal(a.next, next)
  assert.equal(a.speed, speed)
})

test('walkers ignore normal lane traffic and receding cars, but react to a reversing car', () => {
  const { g, a } = sidewalk()
  g.player.y -= 4.8
  advance(g, 0.45, { gas: 1 })
  assert.ok(!a.hop)
  Object.assign(g.player, { x: a.x + 5, y: a.y, vx: 7 })
  advance(g, 0.12)
  assert.ok(!a.hop)
  g.player.vx = -9
  advance(g, 0.16, { brake: 1 })
  assert.ok(a.dodge > 0)
})

test('walkers avoid jumping into passing traffic when the other side is a wall', () => {
  const { g, a } = sidewalk()
  // Another car will reach the landing point in the time it takes to jump.
  const passing = { ...g.player, x: a.x - 4, y: a.y - 2.24, vx: 12.5 }
  g.cars.push(passing)
  g.tick({ gas: 1 })
  assert.ok(!a.hop)
  g.cars.pop()
  advance(g, 0.1, { gas: 1 })
  assert.ok(a.dodge > 0 && a.hop.dy < 0)
})

test('walkers wait for a stopped car to leave their landing approach', () => {
  const { g, a } = sidewalk()
  const { x, y } = a
  advance(g, 0.2, { gas: 1 })
  Object.assign(g.player, { x, y, vx: 0 })
  advance(g, 2)
  assert.ok(a.hop && a.speed === 0 && a.y < y - 2)
  advance(g, 2, { gas: 1 })
  assert.ok(!a.hop)
})

test('render poses move between ticks, wrap steering angles and snap to recovery', () => {
  const g = openStreets()
  const p = g.player
  Object.assign(p, { x: 10, y: 2.8, vx: -12, yaw: Math.PI - 0.001 })
  g.tick({ gas: 1, x: 1 })
  const mid = carPose(p, 0.5, {})
  assert.ok(mid.x < 10 && mid.x > p.x)
  assert.ok(p.yaw < 0 && Math.abs(mid.yaw - Math.PI) < 0.03)
  g.recover()
  assert.equal(carPose(p, 0, {}).x, p.x)
  assert.equal(carPose(p, 0, {}).yaw, p.yaw)
})
