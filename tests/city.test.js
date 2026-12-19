import test from 'node:test'
import assert from 'node:assert/strict'
import { CityDrive, blocks, jobs, route } from '../src/city.js'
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
  assert.deepEqual(g.known, jobs.slice(0, 2))
  Object.assign(g.player, { x: jobs[2].x, y: jobs[2].y })
  g.tick({ pick: true })
  assert.ok(!g.enter)
  Object.assign(g.player, { x: jobs[1].x, y: jobs[1].y })
  g.tick({ pick: true })
  g.complete(g.enter)
  g.complete(g.enter)
  assert.equal(g.target, jobs[2])
  assert.equal(g.known.length, 3)
  g.player.y = 65
  g.recover()
  assert.equal(g.nearby, jobs[1])
  assert.equal(g.cleared.size, 1)
  g.complete(jobs[2])
  assert.equal(g.target, jobs[3])
  assert.deepEqual(g.known, jobs)
  g.complete(jobs[0])
  g.complete(jobs[3])
  assert.match(g.message, /Free drive/)
})

test('all pairs of job markers have street routes outside city blocks', () => {
  for (const a of jobs)
    for (const b of jobs) {
      const points = route(a, b)
      assert.equal(points[0], a)
      assert.equal(points.at(-1), b)
      for (let i = 1; i < points.length; i++) {
        const start = points[i - 1],
          end = points[i]
        for (let j = 0; j <= 100; j++) {
          const x = start.x + ((end.x - start.x) * j) / 100,
            y = start.y + ((end.y - start.y) * j) / 100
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

test('the striped car starts pursuit, can be lost and can be wrecked by a shove into the curb', () => {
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
  Object.assign(g.player, { x: -3, y: 16, yaw: 0, vx: 21, vy: 0 })
  Object.assign(g.rival, { x: 2, y: 16, yaw: Math.PI / 2, vx: 0, vy: 0 })
  advance(g, 0.5, { gas: 1 })
  assert.ok(g.rival.wrecked)
  assert.ok(!g.rival.chasing)
  assert.equal(g.rival.vx, 0)
  assert.equal(g.events.at(-1).type, 'crash')
})
