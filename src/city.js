import { STEP } from './sim.js'
import { walk } from './pedestrians.js'

// Street coordinates are metres east and south. The same blocks drive the scenery,
// collision, traffic, pedestrians, and the map on the dashboard.
export const city = { id: 'city', name: 'Port Mercy' }
export const avenues = [-80, -40, 0, 40, 80, 120, 160, 200]
export const streets = [-72, -36, 0, 36, 72]
export const bridges = [-36, 36]
export const railX = 160
export const west = avenues[0],
  east = avenues.at(-1)
export const river = { left: 86, right: 114 }
export const banks = [
  [west - 6, river.left],
  [river.right, east + 6],
]
// Rectangles of open water. The quay and bridge rails follow these exact edges.
export const channel = [
  [-78, bridges[0] - 6],
  [bridges[0] + 6, bridges[1] - 6],
  [bridges[1] + 6, 78],
].map(([top, bottom]) => ({
  x: (river.left + river.right) / 2,
  y: (top + bottom) / 2,
  w: (river.right - river.left) / 2,
  h: (bottom - top) / 2,
}))

export function district({ x, y }) {
  if (x >= river.left && x <= river.right) return y < 0 ? 'Union Bridge' : 'Foundry Bridge'
  if (x > river.right) return y < 0 ? 'Rail End' : 'Ironworks'
  if (x > 40) return 'The Docks'
  if (x < 0 && y < 0) return 'Old Ward'
  if (x < 0) return 'The Exchange'
  return y < 36 ? 'Midtown' : 'Bluebird Row'
}

// Leave the curb side of each sidewalk clear for cars cutting a corner.
export const fixtures = { lampX: 11.48, lampY: 8.5, binX: 11.52, postX: 11.5 }

function obstacles(id, park, alley) {
  const boxes = []
  const add = (x, y, w, h) => boxes.push({ x, y, w: w / 2, h: h / 2 })
  if (id === 14 || id === 23) {
    // Loading bays face north at Pier 7 and east at Motor Works.
    const yard = (x, y, w, h) => (id === 14 ? add(x, y, w, h) : add(-y, x, h, w))
    yard(0, 2.7, 21, 11.6)
    for (const side of [-1, 1]) yard(side * 6.93, -6.45, 5.24, 1.68)
  } else if (alley) {
    for (const side of [-1, 1]) add(side * 6.55, 0, 8.4, 18)
  } else if (park) add(0, 0, 22.22, 18.22)
  else add(0, 0, id % 3 ? 21.48 : 21.88, 17.98)
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) add(side * fixtures.lampX, end * fixtures.lampY, 0.32, 0.32)
    if (id === 9 && side < 0) {
      for (const end of [-1, 1]) add(-fixtures.postX, end * 2.54, 0.22, 0.22)
    } else add(side * fixtures.binX, 2.2, 0.8, 1.26)
  }
  return boxes
}

export const blocks = avenues
  .slice(1)
  .filter((x) => x !== 120)
  .flatMap((x, i) =>
    streets.slice(1).map((y, j) => {
      const id = 4 * i + j
      const park = id === 10 || id === 1
      const alley = [4, 6, 15, 18, 21].includes(id)
      return { x: x - 20, y: y - 18, id, park, alley, obstacles: obstacles(id, park, alley) }
    }),
  )
export const jobs = [
  { id: 'marlowe', name: 'The Marlowe', x: 3, y: -18, letter: 'M' },
  { id: 'freight', name: 'Freight Terminal', x: 60, y: 3, letter: 'F' },
  { id: 'river', name: 'River Run', x: -60, y: -39, letter: 'R', wins: 1 },
  { id: 'getaway', name: 'The Getaway', x: 197, y: 54, letter: 'G', wins: 2 },
  { id: 'speakeasy', name: 'The Speakeasy', x: 20, y: 69, letter: 'S', entrance: 'front' },
  { id: 'express', name: 'The Night Express', x: 140, y: -39, letter: 'N', requires: 'speakeasy' },
  { id: 'bank', name: 'Mercy Bank', x: -65, y: 3, letter: 'B', requires: 'express' },
]
// Side doors share the Bluebird's clear, but keep their own spawn and retry point.
const stops = [
  ...jobs,
  { id: 'speakeasy', name: 'Speakeasy · Kitchen', x: 3, y: 54, letter: 'K', entrance: 'kitchen' },
  { id: 'speakeasy', name: 'Speakeasy · Alley', x: 37, y: 54, letter: 'A', entrance: 'alley' },
]

const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi))
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const move = (value, goal, step) => value + clamp(goal - value, -step, step)

// Sample the raised pavement under each tyre. Round off the step over a tyre radius.
export function pavementHeight(x, y) {
  const dx = Math.abs(x - 40 * Math.round(x / 40))
  const dy = Math.abs(y - 36 * Math.round(y / 36))
  const inset = Math.min(dx, dy) - 6
  return 0.175 * clamp(0.5 + inset / 0.6, 0, 1)
}

const alleys = blocks.filter((b) => b.alley)
const insideAlley = (p) => alleys.find((b) => Math.abs(b.x - p.x) < 3 && Math.abs(b.y - p.y) < 12)
const junction = ({ x, y }) => ({
  x: clamp(Math.round(x / 40), west / 40, east / 40) * 40,
  y: clamp(Math.round(y / 36), -2, 2) * 36,
})

// Try both ends of the starting and destination streets so we don't send
// a driver past a turn. Any pair of intersections has a clear L-shaped path.
function exits(p) {
  const n = junction(p)
  if (Math.abs(p.x - n.x) < 6 && Math.abs(p.y - n.y) < 6) return [n]
  const along = Math.abs(p.x - n.x) > Math.abs(p.y - n.y)
  return [
    n,
    along ? { x: n.x + Math.sign(p.x - n.x) * 40, y: n.y } : { x: n.x, y: n.y + Math.sign(p.y - n.y) * 36 },
  ]
}
function streetRoute(from, to) {
  const a = junction(from),
    b = junction(to)
  if (
    (a.x === b.x && Math.max(Math.abs(from.x - a.x), Math.abs(to.x - b.x)) <= 6) ||
    (a.y === b.y && Math.max(Math.abs(from.y - a.y), Math.abs(to.y - b.y)) <= 6)
  )
    return [from, to]
  let best,
    length = Infinity
  for (const start of exits(from))
    for (const end of exits(to)) {
      const d = dist(from, start) + Math.abs(start.x - end.x) + Math.abs(start.y - end.y) + dist(end, to)
      if (d >= length) continue
      length = d
      const turn =
        Math.abs(from.x - start.x) > Math.abs(from.y - start.y)
          ? { x: end.x, y: start.y }
          : { x: start.x, y: end.y }
      const points = [from, start, turn, end, to]
      best = points.filter((p, i) => !i || dist(p, points[i - 1]) > 0.01)
    }
  return best
}

function shortest(paths) {
  let best,
    length = Infinity
  for (const path of paths) {
    let d = 0
    for (let i = 1; i < path.length; i++) d += dist(path[i - 1], path[i])
    if (d < length) {
      length = d
      best = path
    }
  }
  return best
}

// Keep through traffic on the main streets. Once inside a cut-through, route
// out of either end. A car already on the river must finish its own crossing.
export function route(from, to) {
  const alley = insideAlley(from)
  if (alley) {
    if (insideAlley(to) === alley) return [from, to]
    return shortest([-18, 18].map((dy) => [from, ...route({ x: alley.x, y: alley.y + dy }, to)]))
  }
  if (insideAlley(to)) return route(to, from).reverse()
  const crossing = (p) => p.x > river.left && p.x < river.right
  if (crossing(from)) {
    const y = from.y < 0 ? bridges[0] : bridges[1]
    if (crossing(to) && Math.abs(to.y - y) <= 6) return [from, to]
    return shortest([80, 120].map((x) => [from, ...route({ x, y }, to)]))
  }
  if (crossing(to)) return route(to, from).reverse()
  if (Math.max(from.x, to.x) <= river.left || Math.min(from.x, to.x) >= river.right)
    return streetRoute(from, to)
  if (from.x > to.x) return route(to, from).reverse()
  return shortest(bridges.map((y) => [...streetRoute(from, { x: 80, y }), ...streetRoute({ x: 120, y }, to)]))
}

function car(x, y, yaw) {
  return { x, y, yaw, vx: 0, vy: 0, turn: 0, cooldown: 0, alive: true }
}
function snapshot(a) {
  a.lastX = a.x
  a.lastY = a.y
  a.lastYaw = a.yaw
}

// Interpolate between fixed simulation steps, taking the short turn through ±π.
export function carPose(a, alpha, pose) {
  pose.x = a.lastX + alpha * (a.x - a.lastX)
  pose.y = a.lastY + alpha * (a.y - a.lastY)
  pose.yaw = a.lastYaw + alpha * wrap(a.yaw - a.lastYaw)
  pose.turn = a.turn
  pose.wrecked = a.wrecked
  return pose
}

function drive(p, input, dt) {
  const gas = input.gas || 0,
    brake = input.brake || 0
  const c = Math.cos(p.yaw),
    s = Math.sin(p.yaw)
  let speed = c * p.vx + s * p.vy
  const slide = c * p.vy - s * p.vx
  const stop = (speed > 0 && brake) || (speed < 0 && gas)
  const torque = gas - brake
  speed = move(
    speed,
    input.handbrake ? 0 : torque * (torque < 0 ? 9 : 24),
    dt * (input.handbrake ? 18 : stop ? 23 : torque ? 11 : 5),
  )
  const steer = clamp(input.x || 0, -1, 1)
  const grip = input.handbrake ? 2.6 : 12
  const turn = steer * clamp(speed / 4, -1, 1) * (input.handbrake ? 3.9 : 2.65 - Math.abs(speed) * 0.018)
  p.yaw = wrap(p.yaw + turn * dt)
  // Keep a little of the old heading so the rear steps out under handbraking.
  const angle = p.yaw - turn * dt * 0.65
  const lateral = slide * Math.exp(-grip * dt)
  p.vx = Math.cos(angle) * speed - Math.sin(angle) * lateral
  p.vy = Math.sin(angle) * speed + Math.cos(angle) * lateral
  p.skid = Math.abs(slide) > 2.1 || (input.handbrake && Math.abs(speed) > 4)
  p.turn = turn
  p.braking = !!(brake || input.handbrake)
}

// Two overlapping circles keep long cars from clipping through corners.
const axles = [-1.15, 1.15]
function wallContact(p, nx, ny, depth) {
  p.x += nx * depth
  p.y += ny * depth
  const hit = -(p.vx * nx + p.vy * ny)
  if (hit <= 0) return 0
  p.vx += nx * hit * 1.23
  p.vy += ny * hit * 1.23
  return hit
}
function obstacleContact(p, x, y, box) {
  const px = box.w + 1 - Math.abs(x)
  const py = box.h + 1 - Math.abs(y)
  if (px <= 0 || py <= 0) return 0
  const dx = x - clamp(x, -box.w, box.w)
  const dy = y - clamp(y, -box.h, box.h)
  const d = Math.hypot(dx, dy)
  if (d >= 1) return 0
  if (d > 0) return wallContact(p, dx / d, dy / d, 1 - d)
  // A pileup can shove an axle inside the obstacle.
  return px < py ? wallContact(p, Math.sign(x) || 1, 0, px) : wallContact(p, 0, Math.sign(y) || 1, py)
}
function contain(p, tram) {
  let hit = 0
  for (const offset of axles) {
    const axleX = offset * Math.cos(p.yaw),
      axleY = offset * Math.sin(p.yaw)
    const x = p.x + axleX,
      y = p.y + axleY
    if (Math.abs(x - tram.x) < tram.w + 1 && Math.abs(y - tram.y) < tram.h + 1)
      hit = Math.max(hit, obstacleContact(p, x - tram.x, y - tram.y, tram))
    if (x < west - 5) hit = Math.max(hit, wallContact(p, 1, 0, west - 5 - x))
    if (x > east + 5) hit = Math.max(hit, wallContact(p, -1, 0, x - east - 5))
    if (x > river.left - 1 && x < river.right + 1) {
      for (const box of channel) hit = Math.max(hit, obstacleContact(p, x - box.x, y - box.y, box))
    }
    if (Math.abs(y) > 77) hit = Math.max(hit, wallContact(p, 0, -Math.sign(y), Math.abs(y) - 77))
    for (const b of blocks) {
      if (Math.abs(x - b.x) > 15 || Math.abs(y - b.y) > 13) continue
      for (const box of b.obstacles) {
        const u = p.x + axleX - b.x - box.x
        const v = p.y + axleY - b.y - box.y
        hit = Math.max(hit, obstacleContact(p, u, v, box))
      }
    }
  }
  return hit
}
function bump(a, b) {
  if (Math.abs(a.x - b.x) > 4.4 || Math.abs(a.y - b.y) > 4.4) return 0
  let impact = 0
  for (const u of axles)
    for (const v of axles) {
      let x = b.x + v * Math.cos(b.yaw) - a.x - u * Math.cos(a.yaw)
      let y = b.y + v * Math.sin(b.yaw) - a.y - u * Math.sin(a.yaw)
      const d = Math.hypot(x, y)
      if (d >= 2 || !d) continue
      x /= d
      y /= d
      const share = b.wrecked ? 1 : 0.5
      a.x -= (2 - d) * x * share
      a.y -= (2 - d) * y * share
      b.x += (2 - d) * x * (1 - share)
      b.y += (2 - d) * y * (1 - share)
      const closing = x * (a.vx - b.vx) + y * (a.vy - b.vy)
      if (closing <= 0) continue
      const force = closing * 1.45
      a.vx -= x * force * share
      a.vy -= y * force * share
      b.vx += x * force * (1 - share)
      b.vy += y * force * (1 - share)
      impact = Math.max(impact, closing)
    }
  return impact
}

// Clockwise loops in the right-hand lane. Cut each corner on a short diagonal.
function loop(x, y, w, h, r) {
  return [
    [-w + r, -h],
    [w - r, -h],
    [w, -h + r],
    [w, h - r],
    [w - r, h],
    [-w + r, h],
    [-w, h - r],
    [-w, -h + r],
  ].map(([dx, dy]) => ({ x: x + dx, y: y + dy }))
}
function walker(b, i) {
  const path = loop(b.x, b.y, 12.4, 10.4, 0.7)
  if (i % 2) path.reverse()
  const k = (b.id * 3 + i * 3) % 8
  return {
    ...path[k],
    block: b,
    lookIn: ((b.id * 3 + i) % 9) * STEP,
    yaw: 0,
    path,
    next: (k + 1) % 8,
    speed: 1.2 + ((i + b.id) % 4) * 0.18,
    alive: true,
    gun: null,
  }
}
function traffic(x, y, w, h, k) {
  const path = loop(x, y, w - 2.8, h - 2.8, 4)
  const a = path[k],
    b = path[(k + 1) % 8]
  return { ...car(a.x, a.y, Math.atan2(b.y - a.y, b.x - a.x)), path, next: (k + 1) % 8, cruise: 6 + k * 0.45 }
}
function follow(actor, radius) {
  if (dist(actor, actor.path[actor.next]) < radius) actor.next = (actor.next + 1) % actor.path.length
  return actor.path[actor.next]
}
function steerTo(a, point, speed, dt) {
  const target = Math.atan2(point.y - a.y, point.x - a.x)
  const delta = wrap(target - a.yaw)
  a.yaw = wrap(a.yaw + clamp(delta, -3.1 * dt, 3.1 * dt))
  speed *= Math.max(0.15, Math.cos(delta))
  a.vx = move(a.vx, Math.cos(a.yaw) * speed, dt * 12)
  a.vy = move(a.vy, Math.sin(a.yaw) * speed, dt * 12)
}
function civilian(a, cars, dt) {
  const point = follow(a, 2.6)
  const c = Math.cos(a.yaw),
    s = Math.sin(a.yaw)
  const blocked = cars.find((b) => {
    if (b === a) return false
    const x = b.x - a.x,
      y = b.y - a.y
    return x * c + y * s > 0 && x * c + y * s < 6.4 && Math.abs(x * s - y * c) < 2
  })
  a.wait = blocked ? (a.wait || 0) + dt : 0
  const creep = blocked !== cars[0] && blocked !== cars[1] && a.wait > 2
  steerTo(a, point, blocked ? (creep ? 2 : 0) : a.cruise, dt)
}

// The double-ended streetcar reverses at each terminus. Brake for either
// axle of a car across the tracks and leave room for it to pull away.
function runTram(game, dt) {
  const t = game.tram
  if (t.wait > 0) {
    t.wait -= dt
    return
  }
  const remaining = 60 - t.dir * t.y
  let gap = remaining
  for (const a of game.cars) {
    if (Math.abs(a.x - t.x) > 4) continue
    for (const axle of axles) {
      if (Math.abs(a.x + axle * Math.cos(a.yaw) - t.x) >= t.w + 1.1) continue
      const ahead = (a.y + axle * Math.sin(a.yaw) - t.y) * t.dir
      if (ahead > 0) gap = Math.min(gap, Math.max(0, ahead - t.h - 1.5))
    }
  }
  const brakingSpeed = Math.sqrt(2 * 5 * gap)
  t.speed = gap < 1e-6 ? 0 : move(t.speed, Math.min(8, brakingSpeed), 5 * dt)
  const step = Math.min(gap, dt * t.speed)
  t.y += t.dir * step
  if (remaining - step < 1e-6) {
    t.y = 60 * t.dir
    t.wait = 2.5
    t.speed = 0
    t.dir *= -1
  }
  if (t.ringAt < game.time && (gap < 4 || streets.some((y) => Math.abs(y - t.y - t.dir * 11) < 0.2))) {
    if (dist(game.player, t) < 32) game.events.push({ type: 'bell', x: t.x, y: t.y })
    t.ringAt = game.time + 3.5
  }
}

export class CityDrive {
  constructor() {
    this.map = city
    this.time = 0
    this.status = 'playing'
    this.slow = false
    this.events = []
    this.cleared = new Set()
    this.target = jobs[0]
    this.walkers = blocks.flatMap((b) => [0, 1, 2].map((i) => walker(b, i)))
    this.player = car(2.8, 14, -Math.PI / 2)
    this.tram = { x: railX, y: -54, w: 1.06, h: 4.1, dir: 1, speed: 0, wait: 0, ringAt: 0 }
    this.rival = { ...traffic(-60, -18, 20, 18, 2), chasing: false, shoved: 0 }
    this.traffic = [
      traffic(-60, -36, 20, 36, 0),
      traffic(-60, 36, 20, 36, 4),
      traffic(60, -36, 20, 36, 2),
      traffic(60, 36, 20, 36, 6),
      traffic(-20, 0, 20, 36, 4),
      traffic(20, -36, 20, 36, 0),
      traffic(0, 54, 40, 18, 6),
      traffic(0, -54, 40, 18, 2),
      traffic(-40, -18, 40, 18, 0),
      traffic(40, 18, 40, 18, 2),
      traffic(-40, 54, 40, 18, 4),
      traffic(40, -54, 40, 18, 6),
      traffic(0, 18, 40, 18, 0),
      traffic(-20, 18, 20, 18, 2),
    ]
    this.traffic.at(-2).x = -16
    this.traffic.at(-1).y = 16
    this.traffic.push(
      traffic(100, 0, 20, 36, 0),
      traffic(140, -36, 20, 36, 2),
      traffic(180, 0, 20, 72, 4),
      traffic(160, 54, 40, 18, 6),
      traffic(160, -54, 40, 18, 0),
      traffic(140, 36, 20, 36, 4),
    )
    this.cars = [this.player, this.rival, ...this.traffic]
    this.cars.forEach(snapshot)
  }
  get known() {
    return stops.filter(
      (j) => (!j.wins || this.cleared.size >= j.wins) && (!j.requires || this.cleared.has(j.requires)),
    )
  }
  get nearby() {
    return this.known.find((j) => dist(this.player, j) < 6)
  }
  get speed() {
    return Math.hypot(this.player.vx, this.player.vy)
  }
  cycle() {
    const list = this.known
    this.target = list[(list.indexOf(this.target) + 1) % list.length]
  }
  notify(message, duration = 3) {
    this.message = message
    this.until = this.time + duration
  }
  park() {
    this.cars.forEach(snapshot)
    this.player.vx = this.player.vy = this.player.turn = 0
    this.bigMap = this.player.braking = this.player.skid = false
    this.events.length = 0
    this.enter = null
  }
  recover() {
    this.park()
    const spot = this.lastJob || { x: 2.8, y: 14 }
    Object.assign(this.player, car(spot.x, spot.y, -Math.PI / 2))
    if (spot.id === 'freight' || spot.id === 'bank') this.player.yaw = 0
    if (spot.id === 'river' || spot.id === 'express' || spot.entrance === 'front') this.player.yaw = Math.PI
    snapshot(this.player)
    this.notify('Car recovered')
  }
  complete(job) {
    if (this.cleared.has(job.id)) return
    const previous = this.known
    this.cleared.add(job.id)
    const known = this.known
    const leads = known.filter((j) => !previous.includes(j))
    // Follow the ticket in the ledger first if two leads open together.
    const revealed = leads.find((j) => j.requires === job.id) ?? leads[0]
    this.target = revealed || known.find((j) => !this.cleared.has(j.id)) || job
    this.notify(
      revealed
        ? 'New lead  ·  ' + revealed.name
        : this.cleared.size === jobs.length
          ? 'All jobs cleared  ·  Free drive'
          : 'Job cleared  ·  ' + job.name,
      5,
    )
  }
  hit(a, power) {
    if (power < 3 || a.cooldown > 0) return
    a.cooldown = 0.38
    this.events.push({ type: power > 12 ? 'crash' : 'metal', x: a.x, y: a.y, power })
  }
  chase(dt) {
    const a = this.rival,
      p = this.player
    if (a.wrecked || a.stun > 0) return
    const d = dist(a, p)
    if (a.chasing && d > 58) {
      a.chasing = false
      this.notify('Lost the tail')
    } else if (!a.chasing && d < 28 && this.time > 4) {
      a.chasing = true
      this.notify('Ambush  ·  Ram the striped car into a wall or escape', 4)
      this.events.push({ type: 'horn', x: a.x, y: a.y })
    }
    if (!a.chasing) {
      const patrol = follow(a, 3)
      const point =
        route(a, patrol)
          .slice(1)
          .find((v) => dist(a, v) > 4) || patrol
      steerTo(a, point, 6, dt)
      return
    }
    const path = route(a, p)
    const point = path.slice(1).find((v) => dist(a, v) > 3) || p
    steerTo(a, point, 13, dt)
  }
  tick(input, dt = STEP) {
    if (this.bigMap) return
    this.time += dt
    const p = this.player,
      rival = this.rival
    if (input.pick && this.nearby) {
      this.lastJob = this.nearby
      this.park()
      this.enter = this.lastJob
      return
    }
    this.cars.forEach(snapshot)
    drive(p, input, dt)
    runTram(this, dt)
    for (const a of this.traffic) if (!(a.stun > 0)) civilian(a, this.cars, dt)
    this.chase(dt)
    for (const a of this.cars) {
      a.cooldown = Math.max(0, a.cooldown - dt)
      if (a.stun > 0) a.stun -= dt
      a.x += a.vx * dt
      a.y += a.vy * dt
    }
    for (let i = 0; i < this.cars.length; i++) {
      const a = this.cars[i]
      for (let j = i + 1; j < this.cars.length; j++) {
        const b = this.cars[j]
        const hit = a.wrecked ? bump(b, a) : bump(a, b)
        if (hit < 3) continue
        if (a === p) {
          this.hit(p, hit)
          if (!b.wrecked) b.stun = 0.48
          if (b === rival && !b.wrecked) rival.shoved = 1.3
        } else this.hit(a, hit)
      }
    }
    for (const a of this.cars) {
      const power = contain(a, this.tram)
      if (a === p) this.hit(p, power)
      if (a === rival && rival.shoved > 0 && power >= 4) {
        this.hit(a, 18)
        Object.assign(a, { chasing: false, wrecked: true, vx: 0, vy: 0, shoved: 0 })
        this.notify('Tail wrecked  ·  Streets clear', 4)
      }
    }
    rival.shoved = Math.max(0, rival.shoved - dt)
    for (const a of this.walkers) walk(a, this.cars, dt)
  }
}
