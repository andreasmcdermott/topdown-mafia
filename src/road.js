import { Run, STEP, hitBox, hitCircle, pistol, weapons } from './sim.js'

// Forward is +X. All positions and velocities are relative to the Lark's
// longitudinal motion. +Y is the driver's right, rendered along Three's Z.
export const river = {
  id: 'river',
  name: 'River Run',
  length: 264,
  speed: 11,
  halfWidth: 5.3,
  aimSeconds: { Easy: 0.85, Medium: 0.6, Hard: 0.35 },
  // Entry time, lane, seconds alongside, overtaking direction, weapon.
  waves: [
    [0, -1, 4, 1, 'Revolver'],
    [5.6, 1, 4, -1, 'Orchestra'],
    [6.4, -1, 4, 1, 'Revolver'],
    [13.25, 1, 4, 1, 'Orchestra'],
    [14.4, -1, 3.5, -1, 'Orchestra'],
    [19.1, 1, 4, 1, 'Revolver'],
  ],
  // Time alongside a slower car in the centre lane, passing side, traffic speed.
  passes: [
    [2.6, 1, 5],
    [21.9, -1, 5],
  ],
  booths: [135, 145, 155],
}

export const getaway = {
  id: 'getaway',
  name: 'The Getaway',
  length: 540,
  halfWidth: 6.6,
  limits: { Easy: 35, Medium: 33, Hard: 31 },
  integrity: 20,
  aimSeconds: { Easy: 1.25, Medium: 1, Hard: 0.8 },
  targets: { Easy: 1, Medium: 2, Hard: 3 },
  // Bridge centerline offsets in metres. Both the road and the tires follow these bends.
  bends: [
    [0, 0],
    [52, 0],
    [118, 8],
    [191, -6],
    [260, 7],
    [337, -8],
    [399, 2],
    [457, 8],
    [526, 0],
  ],
  // Leave space for a running fight between each pair of checkpoints.
  barricades: [
    [87, 0],
    [128, -1, 0],
    [218, 1],
    [258, 0, 1],
    [350, -1],
    [391, -1, 1],
    [480, 0],
    [518, 0, 1],
  ],
  traffic: [
    [57, -1, 7],
    [141, 0, 7],
    [227, 1, 7],
    [311, 0, 7],
    [358, 0, 7],
  ],
  // Distance to pull up from behind, preferred side and distance to break off.
  rivals: [
    [12, 1, 74],
    [143, -1, 204],
    [273, 1, 337],
    [406, -1, 466],
  ],
}

// Piecewise cubic easing gives horizontal tangents at the crests.
export function roadCenter(map, distance) {
  if (!map.bends) return 0
  const bends = map.bends
  for (let i = 1; i < bends.length; i++) {
    const [end, b] = bends[i]
    if (distance > end) continue
    const [start, a] = bends[i - 1]
    const t = Math.max(0, (distance - start) / (end - start))
    return a + (b - a) * t * t * (3 - 2 * t)
  }
  return bends.at(-1)[1]
}

export const reloadSeconds = 1.25
export const duckCooldown = 0.85
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x)
const vehicle = (x, y) => ({
  x,
  y,
  heading: 0,
  roll: 0,
  pitch: 0,
  height: 0,
  broken: new Set(),
  holes: [],
  wrecked: false,
})

// Keep the damage in the vehicle's frame so it follows a skidding sedan.
function local(point, car) {
  const c = Math.cos(car.heading),
    s = Math.sin(car.heading)
  const dx = point.x - car.x,
    dy = point.y - car.y
  return { x: dx * c + dy * s, y: dy * c - dx * s }
}

function seat(car, x, y, heading = car.heading) {
  const c = Math.cos(heading),
    s = Math.sin(heading)
  return { x: car.x + x * c - y * s, y: car.y + y * c + x * s }
}

export const passengerSeat = { x: -0.32, y: 0.36 }

const occupant = (gun, x, y) => ({
  x,
  y,
  gun,
  yaw: -Math.PI / 2,
  alive: true,
  speed: 0,
  flash: 0,
  side: 1,
  cool: 0,
  vx: 0,
  ammo: weapons[gun].capacity,
  dodgeCool: 0,
  duck: 0,
  aim: 0,
})

class RoadRun extends Run {
  constructor(map, difficulty) {
    super(difficulty)
    this.map = map
    this.aimSeconds = map.aimSeconds[difficulty]
  }
  advanceShots(dt) {
    this.shots = this.shots.filter((s) => this.advance(s, dt))
  }
  setDifficulty(name) {
    super.setDifficulty(name)
    this.aimSeconds = this.map.aimSeconds[name]
  }
  shoot(a, target) {
    const gun = weapons[a.gun]
    a.cool = gun.interval
    a.flash = 0.065
    const player = a === this.player
    const offset = player ? a.side * pistol.offset * 0.86 : 0
    const reach = a.gun === 'Orchestra' ? 0.84 : 0.58
    const x = a.x + reach * Math.cos(a.yaw) - offset * Math.sin(a.yaw)
    const y = a.y + reach * Math.sin(a.yaw) + offset * Math.cos(a.yaw)
    const dir = target ? angle({ x, y }, target) : a.yaw
    const vx = Math.cos(dir) * gun.speed + a.vx
    const vy = Math.sin(dir) * gun.speed
    this.shots.push({ x, y, vx, vy, player })
    this.events.push({ type: a.gun, x, y, dir, player })
  }
  damage(car, x, y, dir) {
    const point = local({ x, y }, car)
    const sedan = car !== this.player.car
    const side = Math.sign(point.y) || 1
    // Windshield, door panes, and headlamp lenses break independently.
    let pane
    if (point.x > 1.68) pane = 'lamp' + side
    else if (sedan && point.x < 0.42) {
      if (point.x < -2) pane = 'rear'
      else if (point.x > 0.23) pane = 'front'
      else pane = 'side' + side
    } else if (!sedan && point.x > -0.16 && point.x < 0.42) pane = 'front'
    const shatter = pane && !car.broken.has(pane)
    if (shatter) car.broken.add(pane)
    // Continue a short way across the panel to show the strike from above.
    const inset = 0.19 + (car.holes.length % 4) * 0.085
    car.holes.push({
      x: clamp(point.x + Math.cos(dir - car.heading) * inset, -1.94, 1.77),
      y: clamp(point.y + Math.sin(dir - car.heading) * inset, -0.62, 0.62),
    })
    this.events.push({ type: shatter ? 'glass' : 'metal', x, y, dir })
  }
}

export class Crossing extends RoadRun {
  constructor(map, difficulty) {
    super(map, difficulty)
    this.distance = 0
    this.speed = map.speed
    this.player = occupant('Twins', passengerSeat.x, passengerSeat.y)
    this.player.car = vehicle(0, 0)
    this.player.reload = 0
    this.deathTime = 0
    this.breaches = []
    this.enemies = map.waves.map(([start, lane, duration, direction, gun]) => ({
      ...occupant(gun, -direction * 12, lane * 2.48),
      start,
      lane,
      duration,
      direction,
      car: vehicle(-direction * 12 + 0.15, lane * 3.56),
      active: false,
      remainingShots: 0,
    }))
    this.booths = map.booths.flatMap((d) => [-1, 1].map((s) => ({ x: d, y: s * 1.76, w: 5.6, h: 0.86, d })))
    this.traffic = map.passes.map(([time, side, speed]) => ({
      ...sedan(time * (this.speed - speed), 0, speed),
      time,
      side,
    }))
    this.obstacles = [...this.booths, ...this.traffic]
    this.nextShot = 0
  }
  drive(dt) {
    const p = this.player
    const car = p.car
    let y = 0
    for (const o of this.traffic) {
      o.x = (o.time - this.time) * (this.speed - o.speed)
      // Ease out, hold the passing lane until the rear bumper clears, then merge.
      const t = clamp((2.15 - Math.abs(o.time - this.time)) / 1.55, 0, 1)
      y += o.side * 3.38 * t * t * (3 - 2 * t)
    }
    const lateral = (y - car.y) / dt
    car.roll = -lateral * 0.018
    car.heading = Math.atan2(lateral, this.speed)
    car.y = y
    const pos = seat(car, passengerSeat.x, passengerSeat.y)
    p.vy = (pos.y - p.y) / dt
    Object.assign(p, pos)
  }
  startReload() {
    const p = this.player
    if (p.reload || p.ammo === weapons.Twins.capacity) return
    p.reload = reloadSeconds
    this.events.push({ type: 'reload', x: p.x, y: p.y })
  }
  fire(target) {
    const p = this.player
    this.fired++
    p.side *= -1
    p.ammo--
    if (!p.ammo) this.startReload()
    const reticle =
      target && Math.hypot(target.x - p.x, target.y - p.y) > 1
        ? target
        : { x: p.x + Math.cos(p.yaw) * 3.1, y: p.y + Math.sin(p.yaw) * 3.1 }
    this.shoot(p, reticle)
  }
  afterDeath(dt) {
    this.deathTime += dt
    this.player.flash = Math.max(0, this.player.flash - dt)
    for (const e of this.enemies) {
      e.flash = Math.max(0, e.flash - dt)
      if (e.active && !e.alive) this.wreck(e, dt)
    }
    this.advanceShots(dt)
  }
  wreck(e, dt) {
    const car = e.car
    const age = this.time + this.deathTime - e.down
    if (age > 1.85) {
      e.active = false
      return
    }
    // The driver loses the line, strikes the parapet and rolls over the edge.
    const turn = clamp(age / 0.57, 0, 1)
    car.heading = e.lane * (0.65 * turn * turn + 0.34 * age)
    const speed = clamp(this.speed + e.entrySpeed, 8, 16)
    e.vx = speed * Math.cos(car.heading) - this.speed
    car.x += e.vx * dt
    car.y += e.lane * speed * Math.sin(Math.abs(car.heading)) * dt
    const nose = Math.abs(car.y) + 2.1 * Math.sin(Math.abs(car.heading)) + 0.89 * Math.cos(car.heading)
    if (!car.wrecked && nose >= this.map.halfWidth + 1) {
      car.wrecked = true
      const x = car.x + 2.1 * Math.cos(car.heading)
      const y = e.lane * (this.map.halfWidth + 1)
      this.breaches.push({ distance: this.distance + x, lane: e.lane })
      this.events.push({ type: 'crash', x, y, dir: car.heading })
    }
    const fall = Math.max(0, Math.abs(car.y) - this.map.halfWidth - 1.15)
    car.roll = e.lane * (0.14 * turn - 0.38 * fall)
    car.pitch = -0.16 * fall
    car.height = 0.12 * turn - 0.12 * fall * fall
  }
  position(e, dt) {
    if (!e.alive) {
      if (e.active) this.wreck(e, dt)
      return
    }
    const age = this.time - e.start
    e.active = age >= 0 && age < e.duration + 3.6
    if (!e.active) return
    const pace = 6 / e.duration
    const extra = Math.max(0, Math.abs(age - 1.8 - e.duration / 2) - e.duration / 2)
    const x = e.direction * (pace * (age - 1.8) - 3 + (age < 1.8 ? -1 : 1) * extra * extra * 2)
    e.vx = (x - e.x) / dt
    e.x = x
    e.car.x = x + 0.15
    const p = this.player
    const flight = Math.hypot(e.x - p.x, e.y - p.y) / weapons[e.gun].speed
    e.yaw = angle(e, { x: p.x - e.vx * flight, y: p.y + p.vy * flight })
    // The gaps in the plaza are too brief to reacquire a target.
    // Suppress repeated false warnings until the last booth passes.
    const plaza = this.booths[0]?.x < 5 && this.booths.at(-1).x > -5
    if (Math.abs(x) > 4.6 || plaza || this.traffic.some((car) => hitBox(e, p, car) <= 1)) {
      e.aim = e.remainingShots = 0
      return
    }
    if (e.cool > 0) return
    // Keep simultaneous attackers staggered enough to duck every volley.
    if (
      !e.aim &&
      (this.time + this.aimSeconds < this.nextShot ||
        this.enemies.some((other) => other.active && other.alive && other.aim > 0))
    )
      return
    if (!e.aim) this.events.push({ type: 'alert', x: e.x, y: e.y })
    e.aim = Math.min(1, e.aim + dt / this.aimSeconds)
    if (e.aim < 1) return
    if (!e.remainingShots) e.remainingShots = e.gun === 'Orchestra' ? 3 : 1
    this.shoot(e)
    e.remainingShots--
    if (!e.remainingShots) {
      e.cool = 0.8
      this.nextShot = this.time + 1.07
      e.aim = 0
    }
  }
  advance(s, dt) {
    const end = { x: s.x + s.vx * dt, y: s.y + s.vy * dt }
    let t = Infinity,
      victim = null,
      struck = null
    for (const b of this.booths) t = Math.min(t, hitBox(s, end, b))
    for (const car of this.traffic) {
      const hit = hitBox(s, end, car)
      if (hit < t) {
        t = hit
        struck = car
      }
    }
    for (const a of s.player ? this.enemies : [this.player]) {
      if (s.player && !a.active) continue
      const hit = a.alive && !a.duck ? hitCircle(s, end, a) : Infinity
      if (hit < t) {
        t = hit
        victim = a
        struck = null
      }
      // The open passenger compartment protects Rook only when ducked.
      if ((!s.player && a.alive && !a.duck) || a.car.wrecked) continue
      const body = { x: 0, y: 0, w: s.player ? 4.35 : 4.2, h: s.player ? 1.78 : 1.7 }
      const metal = hitBox(local(s, a.car), local(end, a.car), body)
      if (metal < t) {
        t = metal
        victim = null
        struck = a.car
      }
    }
    if (t <= 1) {
      const x = s.x + s.vx * dt * t,
        y = s.y + s.vy * dt * t
      const dir = Math.atan2(s.vy, s.vx)
      if (victim) {
        victim.alive = false
        victim.down = this.time + this.deathTime
        victim.entrySpeed = victim.vx
        victim.aim = 0
        if (s.player) this.hits++
        this.events.push({ type: s.player ? 'blood' : 'playerHit', x, y, dir })
      } else if (struck) this.damage(struck, x, y, dir)
      else this.events.push({ type: 'impact', x, y, dir })
      return false
    }
    Object.assign(s, end)
    return Math.abs(s.x) < 14 && Math.abs(s.y) < 6
  }
  tick(input, dt = STEP) {
    if (this.status !== 'playing') return
    dt = this.clock(input, dt)
    this.distance = Math.min(this.time * this.speed, this.map.length)
    this.drive(dt)
    for (const b of this.booths) b.x = b.d - this.distance
    const p = this.player
    for (const a of [p, ...this.enemies]) {
      a.cool = Math.max(0, a.cool - dt)
      a.flash = Math.max(0, a.flash - dt)
    }
    if (p.reload > 0) {
      p.reload = Math.max(0, p.reload - dt)
      if (p.reload < 1e-8) {
        p.reload = 0
        p.ammo = weapons.Twins.capacity
        this.events.push({ type: 'ready', x: p.x, y: p.y })
      }
    }
    p.yaw = input.yaw ?? p.yaw
    p.dodgeCool = Math.max(0, p.dodgeCool - dt)
    p.duck = Math.max(0, p.duck - dt)
    if (input.dodge && !p.dodgeCool) {
      p.dodgeCool = duckCooldown
      p.duck = 0.51
      this.events.push({ type: 'dodge', x: p.x, y: p.y })
    }
    for (const e of this.enemies) this.position(e, dt)
    if (input.reload) this.startReload()
    if (!p.duck && !p.reload && input.fire && !p.cool && p.ammo) this.fire(input.target)
    this.advanceShots(dt)
    if (!p.alive) this.status = 'dead'
    else if (this.distance >= this.map.length - 1e-8) this.status = 'won'
  }
}

const laneWidth = 4.4
function sedan(x, y, speed) {
  return { ...vehicle(x, y), speed, yaw: 0, w: 4.45, h: 1.86, active: true, car: true }
}

export class Escape extends RoadRun {
  constructor(map, difficulty) {
    super(map, difficulty)
    this.player = { x: 0, y: 0, yaw: 0, alive: true, car: vehicle(0, 0) }
    this.integrity = map.integrity
    this.enemies = []
    this.speed = this.distance = this.lateral = this.crashes = this.stun = 0
    this.started = false
    this.breaches = []
    this.takedowns = 0
    this.setDifficulty(difficulty)
    this.rivals = map.rivals.map(([start, side, end]) => ({
      ...sedan(-14, 0, 0),
      rival: true,
      gunner: occupant('Orchestra', 0, 0),
      start,
      side,
      end,
      active: false,
      joined: false,
    }))
    this.obstacles = [
      ...map.barricades.flatMap(([x, ...lanes]) =>
        lanes.map((l) => ({ x, y: l * laneWidth, speed: 0, w: 0.58, h: 4.2, active: true })),
      ),
      ...map.traffic.map(([x, l, speed]) => sedan(x, l * laneWidth, speed)),
      ...this.rivals,
    ]
  }
  setDifficulty(name) {
    super.setDifficulty(name)
    this.limit = this.map.limits[name]
    this.required = this.map.targets[name]
  }
  get rivalScore() {
    return this.takedowns >= this.required ? this.takedowns + ' ✓' : this.takedowns + ' / ' + this.required
  }

  approach(o, dt) {
    const p = this.player
    if (!o.joined) {
      if (this.distance < o.start) return
      o.joined = o.active = true
      // Approach on the open side, with room to build up a sideswipe.
      if (o.side * p.y > 1.25) o.side *= -1
      o.y = clamp(p.y + o.side * 4.2, -5.35, 5.35)
    }
    if (!o.active) return
    if (this.distance >= o.end || o.repelled) {
      // A missed rival falls in behind the Lark at the checkpoint.
      o.speed = Math.max(0, o.speed - 20 * dt)
      o.x += (o.speed - this.speed) * dt
      if (o.x < -13) o.active = false
      return
    }
    const closing = clamp((1.45 - o.x) * 3, -3, 13)
    if (o.x < -4.1 && o.x + closing * dt >= -4.1) this.events.push({ type: 'horn', x: o.x, y: o.y })
    o.speed = this.speed + closing
    o.x += closing * dt
    // Telegraph a move, then close the gap and try to shove Rook.
    const closingIn = this.distance > o.start + 43
    const target = clamp(p.y + o.side * (closingIn ? 0 : 3.85), -5.42, 5.42)
    const turn = clamp(target - o.y, -4.4 * dt, 4.4 * dt)
    if (o.x < -4 || closingIn) o.y += turn
    else o.side = Math.sign(o.y - p.y) || o.side
    o.yaw = closingIn ? -o.side * 0.16 : 0
  }
  attack(o, dt) {
    const a = o.gunner
    a.flash = Math.max(0, a.flash - dt)
    a.cool = Math.max(0, a.cool - dt)
    if (!o.active || o.hit || o.repelled || this.distance >= o.end || o.x < -4) {
      a.aim = 0
      return
    }
    Object.assign(a, seat(o, -0.15, -o.side * 1.08, o.yaw))
    a.vx = o.speed - this.speed
    // Sweep the length of the Lark. A sharp change of course can spoil the shot.
    const p = this.player
    a.yaw = angle(a, { x: Math.sin(this.time * 13) * 1.6, y: p.y })
    a.aim = Math.min(1, a.aim + dt / this.aimSeconds)
    if (a.aim === 1 && !a.cool) this.shoot(a)
  }
  afterDeath(dt) {
    for (const o of this.rivals) o.gunner.flash = Math.max(0, o.gunner.flash - dt)
    this.advanceShots(dt)
  }
  advance(s, dt) {
    const car = this.player.car
    const end = { x: s.x + s.vx * dt, y: s.y + s.vy * dt }
    const t = hitBox(local(s, car), local(end, car), { x: 0, y: 0, w: 4.2, h: 1.7 })
    if (t <= 1) {
      this.damage(car, s.x + s.vx * dt * t, s.y + s.vy * dt * t, Math.atan2(s.vy, s.vx))
      if (car.wrecked) return false
      this.integrity--
      if (!this.integrity) {
        car.wrecked = true
        this.player.alive = false
        this.events.push({ type: 'crash', x: 0, y: car.y, dir: car.heading })
      }
      return false
    }
    Object.assign(s, end)
    return Math.abs(s.x) < 12 && Math.abs(s.y) < this.map.halfWidth
  }
  traffic(o, dt) {
    o.x += (o.speed - this.speed) * dt
    const ahead = this.map.barricades.find(([x]) => x > o.x + this.distance)
    if (ahead && ahead[0] - o.x - this.distance < 26) {
      const open = [-1, 0, 1].filter((l) => !ahead.slice(1).includes(l))
      const lane = open.sort((a, b) => Math.abs(a * laneWidth - o.y) - Math.abs(b * laneWidth - o.y))[0]
      const turn = clamp(lane * laneWidth - o.y, -2.95 * dt, 2.95 * dt)
      o.y += turn
      o.yaw = Math.atan2(turn, dt * o.speed)
    } else o.yaw = 0
  }
  impact(o) {
    const p = this.player
    const side = Math.sign(o.y - p.y) || o.side || 1
    // A deliberate broadside is rewarded. Rear-ending traffic still costs speed.
    const ram = o.rival && Math.abs(o.x) < 3.85 && this.speed > 7 && this.lateral * side > 2.35
    if (o.rival && !ram) {
      if (o.repelled) {
        // Stay separated if the player keeps steering into a departing rival.
        if (Math.abs(o.x) < 4.2) p.y = clamp(o.y - side * 1.84, -5.55, 5.55)
        return
      }
      o.repelled = true
      o.y = clamp(p.y + side * 2, -5.55, 5.55)
      this.lateral = -side * 11
      this.speed *= 0.79
      this.events.push({ type: 'metal', x: 0, y: p.y + side, dir: 0 })
      return
    }
    o.hit = true
    o.hitTime = this.time
    o.push = side
    if (o.car) {
      o.spin = side * (ram ? 2.4 : 3.8)
      o.slide = side * (ram ? 13 : 8.4)
      o.speed = ram ? this.speed + 2.5 : Math.max(o.speed, this.speed * 0.72)
      o.broken.add('rear')
    }
    if (ram) {
      this.lateral *= -0.45
      this.events.push({ type: 'metal', x: o.x, y: p.y + side, dir: (side * Math.PI) / 2 })
    } else if (!this.stun) {
      this.crashes++
      this.speed *= 0.27
      this.stun = 0.55
      this.lateral *= -0.35
    }
    this.events.push({ type: o.car ? 'glass' : 'smash', x: o.x * 0.6, y: p.y, dir: 0 })
  }
  skid(o, dt) {
    // Keep simulating the car, even when the Lark brakes and the wreck
    // travels ahead of it. Only retire it below the bridge deck.
    o.x += (o.speed - this.speed) * dt
    o.y += o.slide * dt
    o.yaw += o.spin * dt
    o.speed *= Math.exp(-dt * (o.wrecked ? 1.9 : 0.67))
    const edge = this.map.halfWidth + 1
    const reach = Math.abs(Math.sin(o.yaw)) * 2.2 + Math.abs(Math.cos(o.yaw)) * 0.91
    if (!o.wrecked && Math.abs(o.y) + reach >= edge) {
      o.wrecked = true
      o.slide *= 0.85
      this.breaches.push({ distance: this.distance + o.x, lane: o.push })
      this.events.push({ type: 'crash', x: o.x, y: o.push * edge, dir: o.yaw })
      if (o.rival) this.takedowns++
    }
    const drop = Math.max(0, Math.abs(o.y) - edge)
    o.height = 0.17 * Math.sin(Math.min(Math.PI, (this.time - o.hitTime) * 5)) - 0.13 * drop * drop
    o.roll = o.push * (0.15 - 0.47 * drop)
    o.pitch = -0.19 * drop
    if (!o.sunk && o.height < -1.36) {
      o.sunk = true
      this.events.push({ type: 'splash', x: o.x, y: o.y, dir: o.yaw })
    }
    if (o.height < -10) o.active = false
  }
  tick(input, dt = STEP) {
    if (this.status !== 'playing') return
    const gas = clamp(input.gas || 0, 0, 1)
    if (!this.started && !gas) return
    this.started = true
    this.time = Math.min(this.limit, this.time + dt)
    const p = this.player
    this.stun = Math.max(0, this.stun - dt)
    const accel = this.stun ? 0 : gas * 10 - (input.brake || 0) * 22 - 1.5
    this.speed = clamp(this.speed + dt * accel, 0, 21)
    const before = roadCenter(this.map, this.distance)
    this.distance = Math.min(this.distance + this.speed * dt, this.map.length)
    const bend = roadCenter(this.map, this.distance) - before
    const steer = clamp(input.x || 0, -1, 1) * Math.min(this.speed * 0.85, 9)
    this.lateral += (steer - this.lateral) * dt * 9
    // Partial steering assist keeps the original response through the bends.
    p.y = clamp(p.y + dt * this.lateral - bend * 0.58, -5.55, 5.55)
    if (Math.abs(p.y) === 5.55 && p.y * this.lateral > 0) {
      this.lateral = 0
      this.speed = Math.max(0, this.speed - 11 * dt)
    }
    p.yaw = Math.atan2(this.lateral + (bend * 0.42) / dt, Math.max(8, this.speed)) * 0.6
    for (const o of this.obstacles) {
      if (o.hit && o.car) {
        if (o.active) this.skid(o, dt)
        continue
      }
      if (o.rival) this.approach(o, dt)
      else if (o.car) this.traffic(o, dt)
      else o.x -= this.speed * dt
      if (!o.active || o.hit || Math.abs(o.x) > 2.04 + o.w / 2 || Math.abs(o.y - p.y) > 0.88 + o.h / 2)
        continue
      this.impact(o)
    }
    p.car.y = p.y
    p.car.heading = p.yaw
    for (const o of this.rivals) this.attack(o, dt)
    this.advanceShots(dt)
    if (!p.alive) this.status = 'dead'
    else if (this.distance >= this.map.length - 1e-8)
      this.status = this.takedowns >= this.required ? 'won' : 'dead'
    else if (this.time >= this.limit) this.status = 'dead'
  }
}
