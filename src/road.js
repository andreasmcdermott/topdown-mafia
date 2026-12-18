import { Run, STEP, hitBox, hitCircle, pistol, weapons } from './sim.js'

// Forward is +X. All positions and velocities are relative to the Lark's
// longitudinal motion. +Y is the driver's right, rendered along Three's Z.
export const river = {
  id: 'river',
  name: 'River Run',
  length: 264,
  speed: 11,
  halfWidth: 5.3,
  // Entry time, lane, seconds alongside, overtaking direction.
  waves: [
    [0, -1, 4, 1],
    [5.6, 1, 4, -1],
    [7.2, -1, 4, 1],
    [13.25, 1, 4, 1],
    [15.1, -1, 5.4, -1],
    [19.1, 1, 4, 1],
  ],
  booths: [135, 145, 155],
}

export const getaway = {
  id: 'getaway',
  name: 'The Getaway',
  length: 540,
  halfWidth: 6.6,
  limits: { Easy: 35, Medium: 33, Hard: 31 },
  // Distance, lanes blocked (-1 left, 0 center, 1 right).
  barricades: [
    [55, 0],
    [97, -1, 0],
    [147, 1],
    [185, 0, 1],
    [239, -1],
    [277, -1, 1],
    [323, 0],
    [371, 0, 1],
    [415, -1, 0],
    [463, 1],
    [508, -1, 1],
  ],
  // Starting distance, lane, speed. Traffic can be overtaken on either side.
  traffic: [
    [39, -1, 7],
    [79, 0, 7],
    [137, 0, 7],
    [202, 1, 7],
    [294, 0, 7],
  ],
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
})

export class Crossing extends Run {
  constructor(map, difficulty) {
    super(difficulty)
    this.map = map
    this.distance = 0
    this.speed = map.speed
    this.player = occupant('Twins', -0.32, 0.36)
    this.player.car = vehicle(0, 0)
    this.player.reload = 0
    this.breaches = []
    this.enemies = map.waves.map(([start, lane, duration, direction]) => ({
      ...occupant('Revolver', -direction * 12, lane * 2.48),
      start,
      lane,
      duration,
      direction,
      car: vehicle(-direction * 12 + 0.15, lane * 3.56),
      active: false,
      aim: 0,
    }))
    this.booths = map.booths.flatMap((d) => [-1, 1].map((s) => ({ x: d, y: s * 1.76, w: 5.6, h: 0.86, d })))
    this.nextShot = 0
  }
  fire(a, target) {
    const player = a === this.player
    if (player) {
      this.fired++
      a.side *= -1
      a.ammo--
      if (!a.ammo) {
        a.reload = reloadSeconds
        this.events.push({ type: 'reload', x: a.x, y: a.y })
      }
    }
    const gun = weapons[a.gun]
    a.cool = player ? gun.interval : 0.62
    a.flash = 0.065
    const offset = player ? a.side * pistol.offset * 0.86 : 0
    const x = a.x + 0.58 * Math.cos(a.yaw) - offset * Math.sin(a.yaw)
    const y = a.y + 0.58 * Math.sin(a.yaw) + offset * Math.cos(a.yaw)
    const reticle =
      target && Math.hypot(target.x - a.x, target.y - a.y) > 1
        ? target
        : { x: a.x + Math.cos(a.yaw) * 3.1, y: a.y + Math.sin(a.yaw) * 3.1 }
    const dir = player ? angle({ x, y }, reticle) : a.yaw
    // Preserve the shooter's velocity after release. A passing gunman
    // compensates for his own motion when sighting the stationary passenger.
    const vx = Math.cos(dir) * gun.speed + a.vx
    const vy = Math.sin(dir) * gun.speed
    this.shots.push({ x, y, vx, vy, player })
    this.events.push({ type: a.gun, x, y, dir })
  }
  wreck(e, dt) {
    const car = e.car
    const age = this.time - e.down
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
    const flight = Math.hypot(e.x - p.x, e.y - p.y) / weapons.Revolver.speed
    e.yaw = angle(e, { x: p.x - e.vx * flight, y: p.y })
    // The gaps in the plaza are too brief to reacquire a target.
    // Suppress repeated false warnings until the last booth passes.
    const plaza = this.booths[0]?.x < 5 && this.booths.at(-1).x > -5
    if (Math.abs(x) > 4.6 || plaza) {
      e.aim = 0
      return
    }
    if (e.cool > 0) return
    // Keep simultaneous attackers staggered enough to duck every volley.
    if (
      !e.aim &&
      (this.time + this.difficulty.Revolver < this.nextShot ||
        this.enemies.some((other) => other.active && other.alive && other.aim > 0))
    )
      return
    if (!e.aim) this.events.push({ type: 'alert', x: e.x, y: e.y })
    e.aim += dt / this.difficulty.Revolver
    if (e.aim >= 1) {
      this.fire(e)
      this.nextShot = this.time + 1.07
      e.aim = 0
    }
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
  advance(s, dt) {
    const end = { x: s.x + s.vx * dt, y: s.y + s.vy * dt }
    let t = Infinity,
      victim = null,
      struck = null
    for (const b of this.booths) t = Math.min(t, hitBox(s, end, b))
    for (const a of s.player ? this.enemies : [this.player]) {
      if (s.player && !a.active) continue
      const hit = a.alive && !a.duck ? hitCircle(s, end, a) : Infinity
      if (hit < t) {
        t = hit
        victim = a
        struck = null
      }
      // The open passenger compartment protects Rook only when ducked.
      if ((!s.player && !a.duck) || a.car.wrecked) continue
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
        victim.down = this.time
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
    if (!p.duck && input.fire && !p.cool && p.ammo) this.fire(p, input.target)
    this.shots = this.shots.filter((s) => this.advance(s, dt))
    if (!p.alive) this.status = 'dead'
    else if (this.distance >= this.map.length - 1e-8) this.status = 'won'
  }
}

export class Escape extends Run {
  constructor(map, difficulty) {
    super(difficulty)
    this.map = map
    this.player = { x: 0, y: 0, yaw: 0, alive: true }
    this.enemies = []
    this.speed = this.distance = this.lateral = this.crashes = this.stun = 0
    this.started = false
    this.limit = map.limits[difficulty]
    this.obstacles = [
      ...map.barricades.flatMap(([x, ...lanes]) =>
        lanes.map((l) => ({ x, y: l * 4.4, speed: 0, w: 0.58, h: 4.2 })),
      ),
      ...map.traffic.map(([x, l, speed]) => ({ x, y: l * 4.4, speed, w: 4.45, h: 1.86 })),
    ]
  }
  setDifficulty(name) {
    super.setDifficulty(name)
    this.limit = this.map.limits[name]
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
    this.distance = Math.min(this.distance + this.speed * dt, this.map.length)
    const steer = clamp(input.x || 0, -1, 1) * Math.min(this.speed * 0.85, 9)
    this.lateral += (steer - this.lateral) * dt * 9
    p.y = clamp(p.y + dt * this.lateral, -5.55, 5.55)
    if (Math.abs(p.y) === 5.55 && p.y * this.lateral > 0) {
      this.lateral = 0
      this.speed = Math.max(0, this.speed - 11 * dt)
    }
    p.yaw = Math.atan2(this.lateral, Math.max(8, this.speed)) * 0.6
    for (const o of this.obstacles) {
      o.x += (o.speed - this.speed) * dt
      if (o.speed && !o.hit) {
        // Civilian drivers merge into the nearest open lane before the checkpoint.
        const ahead = this.map.barricades.find(([x]) => x > o.x + this.distance)
        if (ahead && ahead[0] - o.x - this.distance < 26) {
          const open = [-1, 0, 1].filter((l) => !ahead.slice(1).includes(l))
          const lane = open.sort((a, b) => Math.abs(a * 4.4 - o.y) - Math.abs(b * 4.4 - o.y))[0]
          const turn = clamp(lane * 4.4 - o.y, -2.95 * dt, 2.95 * dt)
          o.y += turn
          o.yaw = Math.atan2(turn, dt * o.speed)
        } else o.yaw = 0
      }
      if (o.hit || Math.abs(o.x) > 2.04 + o.w / 2 || Math.abs(o.y - p.y) > 0.88 + o.h / 2) continue
      o.hit = true
      o.hitTime = this.time
      o.push = o.y < p.y ? -1 : 1
      if (!this.stun) {
        this.crashes++
        this.speed *= 0.27
        this.stun = 0.55
        this.lateral *= -0.35
      }
      this.events.push({ type: o.speed ? 'glass' : 'smash', x: o.x * 0.6, y: p.y, dir: 0 })
    }
    if (this.distance >= this.map.length - 1e-8) this.status = 'won'
    else if (this.time >= this.limit) this.status = 'dead'
  }
}
