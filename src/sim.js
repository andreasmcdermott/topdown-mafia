import {
  lowFurniture,
  combatHeight,
  marlowe,
  gap,
  rect,
} from './level.js'

export const weapons = {
  Twins: { name: 'Pearl & Onyx', capacity: 16, interval: 0.176, speed: 31, count: 1, impact: 1 },
  Orchestra: {
    name: 'Orchestra',
    capacity: 40,
    reload: 2.45,
    interval: 0.096,
    speed: 32,
    count: 1,
    impact: 1.45,
  },
  Duet: { name: 'Duet', capacity: 2, reload: 1.75, interval: 0.54, speed: 29, count: 7, spread: 0.21, impact: 2.4 },
  Revolver: { name: 'Revolver', capacity: 6, reload: 2.1, interval: 0.36, speed: 36, count: 1, impact: 1.65 },
  Bat: { name: 'Baseball bat', capacity: null, interval: 0.54, reach: 1.55, halfArc: 0.92, impact: 1.75 },
}
const loadouts = { Bruno: 'Orchestra', Nell: 'Duet', Vince: 'Revolver', Slug: 'Bat' }
export const usable = (item) => item.gun === 'Bat' || item.ammo > 0
export const shotHeight = (shot) =>
  combatHeight + ((shot.height ?? combatHeight) - combatHeight) * Math.max(0, 1 - shot.age / 0.08)
export const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y)
const point = ([x, y]) => ({ x, y })
const copy = ({ x, y }) => ({ x, y })
const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x)
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const clamp = (x, l, h) => Math.min(h, Math.max(l, x))
export const STEP = 1 / 120
export const STUN_SECONDS = 2.5
export const THROW_SECONDS = 0.5
export const DODGE_SECONDS = 0.32
export const DODGE_COOLDOWN = 0.85
export const difficulties = {
  Easy: { bulletTime: 4, Orchestra: 1.35, Duet: 1.5, Revolver: 1.4, Bat: 0.62 },
  Medium: { bulletTime: 3, Orchestra: 1, Duet: 1.15, Revolver: 1.05, Bat: 0.48 },
  Hard: { bulletTime: 2, Orchestra: 0.7, Duet: 0.82, Revolver: 0.75, Bat: 0.36 },
}
const RECHARGE_SECONDS = 6
const SLOW_RATE = 0.27
export const batRecovery = 0.36
const OPEN_DELAY = 0.3
// Offsets of the two pistol tips in the equipped character's local frame.
export const pistol = { offset: 0.285, grip: 0.494, tip: 0.227 }
export const padAimDistance = 4
const dodgeDistance = 2.7
const radius = 0.36
// Earliest contact on a finite segment. Shared by eyesight, path smoothing and shots.
export function hitBox(a, b, r, pad = 0) {
  let lo = 0,
    hi = 1
  for (const axis of ['x', 'y']) {
    const d = b[axis] - a[axis],
      u = r[axis] - a[axis],
      h = (axis === 'x' ? r.w : r.h) / 2 + pad
    if (Math.abs(d) < 1e-8) {
      if (Math.abs(u) > h + 1e-8) return Infinity
      continue
    }
    const start = (u - h) / d,
      end = (u + h) / d
    lo = Math.max(lo, Math.min(start, end))
    hi = Math.min(hi, Math.max(start, end))
    if (lo > hi) return Infinity
  }
  return lo
}
export function hitCircle(a, b, c) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    m = a.x - c.x,
    n = a.y - c.y
  const k = dx * dx + dy * dy,
    h = m * dx + n * dy,
    q = m * m + n * n - 0.41 ** 2
  if (q <= 0) return 0
  const disc = h * h - k * q
  if (disc < 0 || h >= 0 || !k) return Infinity
  const t = (-h - Math.sqrt(disc)) / k
  return t <= 1 ? t : Infinity
}
// Sweep the player's footprint in both directions to find the two edges of the
// first obstacle. Only commit to a vault if the entire landing fits before the next one.
function planVault(p, blocks) {
  const reach = 4
  const dx = Math.cos(p.dodgeDir),
    dy = Math.sin(p.dodgeDir)
  const end = { x: p.x + dx * reach, y: p.y + dy * reach }
  let first,
    entry = Infinity,
    limit = reach
  for (const block of blocks) {
    const distance = hitBox(p, end, block, radius - 1e-6) * reach
    if (distance < entry) {
      limit = Math.min(limit, entry)
      entry = distance
      first = block
    } else limit = Math.min(limit, distance)
  }
  if (!first || first.tall || entry > 1.55) return null
  const exit = reach * (1 - hitBox(end, p, first, radius))
  const distance = Math.min(Math.max(dodgeDistance, exit + 0.22), limit - 0.01)
  if (distance <= exit + 0.06) return null
  return {
    start: copy(p),
    dx,
    dy,
    distance,
    entry,
    exit,
    // The back of a sofa rises above its seat.
    height: first.kind === 'sofa' ? 1.02 : lowFurniture[first.kind],
  }
}

export function dodgePose(a) {
  const t = a.dodge / DODGE_SECONDS
  const relative = a.dodgeDir - a.yaw
  let lean = 0.62 * Math.sin(Math.PI * t)
  let rise = 1.24 * t * (1 - t)
  let shift = 0,
    hands
  if (a.vault) {
    const { distance, entry, exit, height } = a.vault
    // Rise before the leading edge and tuck the feet back while crossing the top.
    const u = Math.min(1, (distance * (1 - t)) / (entry + 0.59), (distance * t) / (distance - exit + 0.59))
    const lift = u * (2 - u)
    lean = 1.07 * lift
    rise = (height + 0.23) * lift + 0.13 * Math.sin(Math.PI * t)
    shift = 0.82 * Math.sin(lean)
    // Keep the hands level at the shoulders as the body pitches into the dive.
    const reach = 0.55 * Math.sin(lean)
    hands = {
      x: -reach * Math.sin(relative),
      z: reach * Math.cos(relative),
      rise: rise - combatHeight * (1 - Math.cos(lean)),
      pitch: 0,
      roll: 0,
    }
  }
  return {
    rise,
    hands,
    pitch: lean * Math.cos(relative),
    roll: lean * Math.sin(relative),
    x: shift * Math.sin(relative),
    z: -shift * Math.cos(relative),
  }
}
function pistolOrigin(a, yaw) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const revolver = a.gun === 'Revolver'
  let forward = pistol.grip + (revolver ? 0.32 : pistol.tip),
    lateral = revolver ? -0.122 : a.side * pistol.offset,
    height = combatHeight
  if (a.dodge) {
    // Match the rig's local Z then X rotations during a dive.
    const pose = dodgePose(a)
    const { pitch, roll, rise, x, z } = pose.hands ?? pose
    const up = lateral * Math.sin(roll) + height * Math.cos(roll)
    lateral = lateral * Math.cos(roll) - height * Math.sin(roll) + x
    height = rise + up * Math.cos(pitch) - forward * Math.sin(pitch)
    forward = forward * Math.cos(pitch) + up * Math.sin(pitch) + z
  }
  return { x: a.x + forward * c + lateral * s, y: a.y + forward * s - lateral * c, height }
}
function actor(id, model, x, y, gun) {
  return {
    id,
    model,
    x,
    y,
    gun,
    weaponId: id,
    ammo: weapons[gun].capacity,
    alive: true,
    yaw: -Math.PI / 2,
    cool: 0,
    speed: 0,
    vx: 0,
    vy: 0,
    flash: 0,
    swing: null,
    side: 1,
  }
}
function move(a, dx, dy, blocks) {
  const x = a.x,
    y = a.y
  for (const key of ['x', 'y']) {
    const d = key === 'x' ? dx : dy
    if (!d) continue
    const alongX = key === 'x',
      other = alongX ? 'y' : 'x'
    let next = a[key] + d
    for (const r of blocks) {
      const side = (alongX ? r.h : r.w) / 2 + radius
      if (Math.abs(a[other] - r[other]) >= side - 1e-7) continue
      const limit = r[key] - Math.sign(d) * ((alongX ? r.w : r.h) / 2 + radius)
      // Clamp only a newly crossed face. Floating point contact on the
      // perpendicular axis must never snap a body to the end of a wall.
      if (d > 0 && a[key] <= limit + 1e-7) next = Math.min(next, limit)
      if (d < 0 && a[key] >= limit - 1e-7) next = Math.max(next, limit)
    }
    a[key] = next
  }
  return Math.hypot(x - a.x, y - a.y)
}
export class Run {
  constructor(difficulty) {
    this.events = []
    this.shots = []
    this.time = 0
    this.fired = 0
    this.hits = 0
    this.status = 'playing'
    this.slow = false
    this.difficulty = difficulties[difficulty]
    this.slowRemaining = this.difficulty.bulletTime
    this.slowExhausted = false
  }
  setDifficulty(name) {
    // A paused change preserves charge percentage and a guard's existing aim progress.
    const fraction = this.slowRemaining / this.difficulty.bulletTime
    this.difficulty = difficulties[name]
    this.slowRemaining = fraction * this.difficulty.bulletTime
  }
  clock(input, dt) {
    // Charge runs on unscaled play time. Once empty, require a release before
    // spending the next sliver of charge, even if the trigger stays held.
    if (!input.slow) this.slowExhausted = false
    if (input.slow && !this.slowExhausted) {
      const spent = Math.min(dt, this.slowRemaining)
      this.slowRemaining -= spent
      if (this.slowRemaining < 1e-9) {
        this.slowRemaining = 0
        this.slowExhausted = true
      }
      dt -= spent * (1 - SLOW_RATE)
    } else {
      this.slowRemaining += (dt * this.difficulty.bulletTime) / RECHARGE_SECONDS
      if (this.slowRemaining > this.difficulty.bulletTime - 1e-9) this.slowRemaining = this.difficulty.bulletTime
    }
    this.slow = !!input.slow && !this.slowExhausted
    this.time += dt
    return dt
  }
}

export class Game extends Run {
  constructor(seed = 1929, difficulty = 'Hard', map = marlowe) {
    super(difficulty)
    this.map = map
    const { guards, walls, furniture, portals, spawn } = map
    this.seed = seed
    this.player = {
      ...actor(0, 'Rook', ...spawn, 'Twins'),
      dodge: 0,
      vault: null,
      dodgeCool: 0,
      dodgeDir: 0,
      evading: false,
    }
    this.enemies = guards.map(([model, pts, postYaw], i) => {
      const path = pts.map(point),
        s = path[0]
      return {
        ...actor(i + 1, model, s.x, s.y, loadouts[model]),
        path,
        postYaw,
        leg: path.length === 1 ? 0 : 1,
        yaw: postYaw ?? angle(s, path[1]),
        state: 'patrol',
        stun: 0,
        goal: null,
        search: 0,
        aim: 0,
        seen: false,
        delay: 0,
        burst: 0,
        reload: 0,
        nav: [],
        repath: 0,
        scanDir: 0,
      }
    })
    this.actors = [this.player, ...this.enemies]
    this.solid = [...walls(), ...furniture()]
    this.doors = portals.map(([x, y, axis]) => ({ x, y, v: axis === 'v', open: 0, hold: 0 }))
    this.throws = []
    this.drops = []
    this.near = null
    this.seq = 0
    this.rebuild()
    this.updateDoors(0)
  }
  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  emit(type, pos, extra = {}) {
    this.events.push({ type, ...copy(pos), ...extra })
  }
  updateDoors(dt) {
    const panels = []
    for (const d of this.doors) {
      const close = this.actors.some(
        (a) =>
          a.alive &&
          Math.abs(d.v ? a.x - d.x : a.y - d.y) < 1.55 &&
          Math.abs(d.v ? a.y - d.y : a.x - d.x) < 1.56,
      )
      if (close) {
        if (d.hold <= 0 && d.open === 0) this.emit('door', d)
        d.hold = 0.78
      } else d.hold -= dt
      d.open = clamp(d.open + (d.hold > 0 ? 5 : -2.4) * dt, 0, 1)
      if (d.open === 1) continue
      const len = gap * (1 - d.open) * 0.5,
        off = (gap - len) * 0.5
      for (const s of [-1, 1])
        panels.push(
          d.v ? rect(d.x, d.y + off * s, 0.21, len, 'door') : rect(d.x + off * s, d.y, len, 0.21, 'door'),
        )
    }
    this.blocks = this.solid.concat(panels)
    this.cover = this.blocks.filter((r) => r.tall)
  }
  clear(a, b, nav = false) {
    const list = nav ? this.solid : this.cover
    for (const r of list) if (hitBox(a, b, r, nav ? radius - 0.00001 : 0) <= 1) return false
    return true
  }
  rebuild() {
    const { roomAt, bounds } = this.map
    // Visibility graph around expanded furniture corners. Doorways are passable
    // for planning, but solid for movement and vision until the panels slide.
    const nodes = []
    const add = (p) => {
      if (
        p.x > bounds.left + 0.5 &&
        p.x < bounds.right - 0.5 &&
        p.y > bounds.top + 0.5 &&
        p.y < bounds.bottom - 0.5 &&
        this.clear(p, p, true)
      )
        nodes.push(p)
    }
    for (const r of this.solid)
      for (const i of [-1, 1])
        for (const j of [-1, 1]) add({ x: r.x + i * (r.w / 2 + 0.43), y: r.y + j * (r.h / 2 + 0.43) })
    const firstDoor = nodes.length
    for (const d of this.doors) add(copy(d))
    this.nodes = nodes
    // Connect corners within each room and use the shared doorway nodes to
    // cross partitions. This keeps the graph sparse as the floor expands.
    this.edges = nodes.map(() => [])
    const ids = nodes.map(roomAt)
    for (let i = 0; i < nodes.length; i++) {
      for (let j = 0; j < i; j++) {
        if (i < firstDoor && ids[i] !== ids[j]) continue
        if (!this.clear(nodes[i], nodes[j], true)) continue
        const cost = dist(nodes[i], nodes[j])
        this.edges[i].push([j, cost])
        this.edges[j].push([i, cost])
      }
    }
  }
  route(start, goal) {
    if (this.clear(start, goal, true)) return [goal]
    const pts = this.nodes
    const weights = pts.map((p) => (this.clear(start, p, true) ? dist(start, p) : Infinity))
    const visited = new Set(),
      parent = pts.map(() => -1)
    let best = -1,
      score = Infinity
    for (;;) {
      let i = -1,
        min = Infinity
      for (let j = 0; j < pts.length; j++)
        if (!visited.has(j) && weights[j] < min) {
          min = weights[j]
          i = j
        }
      if (i < 0 || min > score) break
      visited.add(i)
      const total = min + dist(pts[i], goal)
      if (total < score && this.clear(pts[i], goal, true)) {
        score = total
        best = i
      }
      for (const [j, cost] of this.edges[i]) {
        const next = min + cost
        if (next < weights[j]) {
          weights[j] = next
          parent[j] = i
        }
      }
    }
    const result = [goal]
    while (best >= 0) {
      result.unshift(pts[best])
      best = parent[best]
    }
    return result
  }
  investigate(e, p) {
    e.goal = copy(p)
    e.state = 'investigate'
    e.search = 0
    e.repath = 0
    e.aim = 0
    e.burst = 0
  }
  sound(pos, source) {
    const { roomAt } = this.map
    const room = roomAt(pos)
    for (const e of this.enemies) {
      if (!e.alive || e.stun > 0 || e === source || e.seen || roomAt(e) !== room) continue
      if (e.state === 'patrol') this.emit('heard', e)
      this.investigate(e, pos)
    }
  }
  canSee(e) {
    const p = this.player,
      range = dist(e, p)
    return (
      !e.stun &&
      p.alive &&
      range < 12.8 &&
      (range < 1.46 || Math.abs(wrap(angle(e, p) - e.yaw)) < (e.seen ? 1.86 : 1.13)) &&
      this.clear(e, p)
    )
  }
  ai(e, dt) {
    const p = this.player
    if (e.stun > 0) {
      e.stun = Math.max(0, e.stun - dt)
      if (!e.stun) this.investigate(e, e.goal)
      return
    }
    if (e.swing) return
    // Only armed guards carry reserves. Stun pauses the timer and theft cancels it.
    if (e.reload) {
      const previous = e.reload
      e.reload = Math.max(0, e.reload - dt)
      const open = weapons[e.gun].reload - OPEN_DELAY
      if (previous > open && e.reload <= open) this.emit('reload', e, { gun: e.gun, yaw: e.yaw })
      if (!e.reload) {
        e.ammo = weapons[e.gun].capacity
        this.emit('ready', e)
      }
    }
    e.delay = Math.max(0, e.delay - dt)
    if (this.canSee(e)) {
      if (!e.seen) {
        this.emit('alert', e, { id: e.id })
        e.repath = 0
        e.aim = 0
        e.burst = 0
      }
      e.seen = true
      e.state = 'attack'
      e.goal = copy(p)
      const target = angle(e, p)
      e.yaw += clamp(wrap(target - e.yaw), -5 * dt, 5 * dt)
      e.speed = 0
      if (!e.gun) {
        if (dist(e, p) > 0.76) this.navigate(e, p, dt, 2.2, true)
        else if (!p.evading) this.kill(p, e.yaw)
        return
      }
      if (e.gun === 'Bat') {
        if (dist(e, p) > 1.3 || !this.clear(e, p, true)) this.navigate(e, p, dt, 3.85, true)
        else if (Math.abs(wrap(target - e.yaw)) < 0.26) this.fire(e, e.yaw)
        return
      }
      e.repath = 0
      if (e.reload) return
      if (e.burst) {
        // Sweep across the room with a lagging centre so a dodge can beat the stream.
        e.tracking += clamp(wrap(target - e.tracking), -0.92 * dt, 0.92 * dt)
        e.lock = e.tracking + 0.22 * Math.sin(e.burst * 0.6)
        if (!e.cool) this.fire(e, e.lock + (this.random() - 0.5) * 0.12)
      } else if (!e.delay) {
        // Lock the warning line briefly before firing to allow a dodge.
        if (e.aim < 0.71) e.lock = e.yaw
        if (Math.abs(wrap(target - e.yaw)) < 0.18) e.aim += dt / this.difficulty[e.gun]
        if (e.aim >= 1 && !e.cool) {
          this.fire(e, e.lock + (this.random() - 0.5) * 0.045)
        }
      }
      return
    }
    if (e.seen) {
      e.seen = false
      this.investigate(e, e.goal)
    }
    // Armed sentries look toward a disturbance without leaving their posts.
    if (e.postYaw != null && e.gun) {
      if (e.state === 'investigate') {
        e.state = 'search'
        e.search = 2.5
        e.scanDir = angle(e, e.goal)
      }
      if (e.state === 'search' && (e.search -= dt) <= 0) e.state = 'patrol'
      const facing = e.state === 'search' ? e.scanDir : e.postYaw
      e.yaw += clamp(wrap(facing - e.yaw), -4 * dt, 4 * dt)
      e.speed = 0
      return
    }
    if (e.state === 'search') {
      e.search -= dt
      e.speed = 0
      e.yaw = e.scanDir + Math.sin(e.search * 2.5) * 1.74
      if (e.search <= 0) {
        e.state = 'patrol'
        e.repath = 0
      }
      return
    }
    const patrol = e.state === 'patrol',
      goal = patrol ? e.path[e.leg] : e.goal
    if (dist(e, goal) < 0.21) {
      if (patrol) e.leg = (e.leg + 1) % e.path.length
      else {
        e.state = 'search'
        e.search = 2.5
        e.scanDir = e.yaw
      }
      e.repath = 0
      e.speed = 0
      return
    }
    this.navigate(e, goal, dt, patrol ? 1.3 : 2.64)
  }
  navigate(e, goal, dt, pace, pursuing = false) {
    e.repath -= dt
    if (e.repath <= 0) {
      e.nav = this.route(e, goal)
      e.repath = pursuing ? 0.25 : 1.15
    }
    while (e.nav.length > 1 && dist(e, e.nav[0]) < 0.052) e.nav.shift()
    const heading = angle(e, e.nav[0])
    if (!pursuing) e.yaw += clamp(wrap(heading - e.yaw), -dt * 4, dt * 4)
    const speed = pace * dt
    e.speed = move(e, Math.cos(heading) * speed, Math.sin(heading) * speed, this.blocks) / dt
  }
  fire(a, yaw, target) {
    if (!a.alive || a.stun || !usable(a) || a.cool > 0) return
    const gun = weapons[a.gun]
    if (a.gun === 'Bat') {
      const windup = a.id ? this.difficulty.Bat : 0.09
      a.swing = { yaw, windup, time: -windup }
      a.cool = windup + gun.interval
      return
    }
    a.ammo--
    if (a === this.player) this.fired++
    if (a.id) {
      if (!a.ammo) {
        a.reload = gun.reload
        a.aim = a.delay = a.burst = 0
      } else if (a.gun === 'Orchestra') {
        if (!a.burst) a.tracking = a.lock = yaw
        a.burst++
      } else {
        a.aim = 0
        a.delay = 0.32
      }
    }
    a.cool = gun.interval
    a.flash = 0.061
    const twins = a.gun === 'Twins'
    let origin = a,
      obstruction
    if (twins || a.gun === 'Revolver') {
      if (twins) a.side *= -1
      // Trace the reach of the arm to avoid shooting through adjacent cover.
      origin = { ...copy(a), owner: a }
      const tip = pistolOrigin(a, yaw)
      obstruction = this.traceTo(origin, tip)
      origin.height = tip.height
      // Converge on the reticle, but never fire backward when the mouse is over Rook.
      const aim =
        target && dist(a, target) > Math.max(1, dist(a, origin) + 0.15)
          ? target
          : { x: a.x + Math.cos(yaw) * padAimDistance, y: a.y + Math.sin(yaw) * padAimDistance }
      yaw = angle(origin, aim)
    }
    this.emit('fire', origin, { id: a.id, gun: a.gun, yaw, height: origin.height, side: a.side })
    this.sound(a, a)
    // All pellets share one trigger pull even if they hit different guards on different ticks.
    const volley = { hit: false }
    for (let i = 0; i < gun.count; i++) {
      const dir = gun.count === 1 ? yaw : yaw + (i / (gun.count - 1) - 0.5) * gun.spread
      const shot = {
        id: ++this.seq,
        volley,
        impact: gun.impact,
        x: origin.x,
        y: origin.y,
        height: origin.height,
        dir,
        owner: a,
        speed: a.id ? (a.gun === 'Revolver' ? 18 : 14) : gun.speed,
        age: 0,
      }
      if (obstruction) {
        this.onShotSegment?.(a.x, a.y, shot, obstruction)
        this.hitShot(shot, obstruction)
      } else this.shots.push(shot)
    }
  }
  advanceSwing(a, dt) {
    const swing = a.swing
    const before = swing.time
    swing.time += dt
    if (before < 0 && swing.time >= 0) {
      this.emit('swing', a)
      const bat = weapons.Bat
      for (const victim of a.id ? [this.player] : this.enemies) {
        if (!victim.alive || victim.evading || dist(a, victim) > bat.reach) continue
        const dir = angle(a, victim)
        if (Math.abs(wrap(dir - swing.yaw)) > bat.halfArc) continue
        if (this.blocks.some((b) => hitBox(a, victim, b) <= 1)) continue
        this.emit('crack', victim)
        if (!victim.id) this.deathByBat = true
        this.kill(victim, dir, bat.impact)
      }
    }
    if (swing.time >= batRecovery) a.swing = null
  }
  kill(a, dir, impact = 1) {
    if (!a.alive) return
    a.alive = false
    a.speed = 0
    a.aim = 0
    this.emit('blood', a, { id: a.id, dir, impact, vx: a.vx, vy: a.vy })
    if (!a.id) {
      this.status = 'dead'
      return
    }
    if (a.gun) this.drops.push({ ...copy(a), id: a.weaponId, gun: a.gun, ammo: a.ammo })
    if (this.enemies.every((e) => !e.alive)) this.status = 'won'
  }
  pickupTarget() {
    const p = this.player
    let best = null,
      bestRange = Infinity,
      bestPriority = -1
    // Prefer loaded weapons, then a time-limited steal over a floor pickup.
    for (const candidates of [this.enemies, this.drops]) {
      const steal = candidates === this.enemies
      for (const item of candidates) {
        if (steal && (!item.alive || !item.stun || !item.gun || (!usable(item) && p.gun))) continue
        const range = dist(p, item)
        if (range >= 1.55 || this.blocks.some((r) => hitBox(p, item, r) <= 1)) continue
        const priority = (usable(item) ? 2 : 0) + (steal ? 1 : 0)
        if (priority > bestPriority || (priority === bestPriority && range < bestRange)) {
          best = item
          bestRange = range
          bestPriority = priority
        }
      }
    }
    return best
  }
  pickup() {
    const p = this.player,
      d = this.pickupTarget()
    if (!d || !p.alive || (!usable(d) && p.gun)) return
    p.swing = null
    p.gun = d.gun
    p.weaponId = d.weaponId ?? d.id
    p.ammo = d.ammo
    p.cool = 0.16
    if (d.stun) {
      d.gun = null
      d.weaponId = null
      d.ammo = d.reload = 0
    } else this.drops.splice(this.drops.indexOf(d), 1)
    this.emit('equip', p, { gun: p.gun })
  }
  throwWeapon() {
    const p = this.player
    if (!p.alive || !p.gun) return
    this.throws.push({
      ...copy(p),
      origin: copy(p),
      landing: copy(p.vault?.start ?? p),
      owner: p,
      dir: p.yaw,
      speed: 16,
      age: 0,
      gun: p.gun,
      ammo: p.ammo,
      id: p.weaponId,
    })
    p.swing = null
    p.gun = null
    p.weaponId = null
    p.ammo = p.cool = p.flash = 0
    this.emit('throw', p)
  }
  // Both projectiles stop at the first contact, including a moving door panel.
  trace(s, dt) {
    s.age += dt
    return this.traceTo(s, { x: s.x + Math.cos(s.dir) * s.speed * dt, y: s.y + Math.sin(s.dir) * s.speed * dt })
  }
  traceTo(s, end) {
    let best = Infinity,
      hit
    for (const b of this.cover) {
      const t = hitBox(s, end, b)
      if (t < best) {
        hit = b
        best = t
      }
    }
    for (const a of this.actors) {
      if (a === s.owner || !a.alive || a.evading) continue
      const t = hitCircle(s, end, a)
      if (t < best) {
        best = t
        hit = a
      }
    }
    if (!hit) {
      Object.assign(s, end)
      return null
    }
    s.x += (end.x - s.x) * best
    s.y += (end.y - s.y) * best
    return hit
  }
  advanceThrow(s, dt) {
    const hit = this.trace(s, Math.min(dt, THROW_SECONDS - s.age))
    // Remember the last open patch so a miss can't strand the weapon in a table or wall.
    if (this.blocks.every((r) => hitBox(s, s, r, radius) === Infinity)) s.landing = copy(s)
    if (!hit && s.age < THROW_SECONDS) return true
    if (hit && !hit.kind) {
      if (dist(hit, s.landing) > 0.8) s.landing = copy(hit)
      hit.seen = false
      hit.swing = null
      hit.speed = hit.aim = hit.delay = hit.burst = hit.flash = 0
      hit.goal = s.origin
      hit.state = 'stunned'
      hit.stun = STUN_SECONDS
      this.emit('stun', hit, { id: hit.id })
    } else this.emit('clatter', s.landing)
    this.drops.push({ ...s.landing, id: s.id, gun: s.gun, ammo: s.ammo })
    return false
  }
  shot(s, dt) {
    const x = s.x,
      y = s.y
    const hit = this.trace(s, dt)
    // Decorative items only see the segment actually travelled, up to the first solid hit.
    this.onShotSegment?.(x, y, s, hit)
    if (!hit) return s.age < 3
    this.hitShot(s, hit)
    return false
  }
  hitShot(s, hit) {
    if (hit.kind) {
      this.emit('impact', s, {
        dir: s.dir, height: shotHeight(s), kind: hit.kind, centerX: hit.x, centerY: hit.y, vertical: hit.w < hit.h,
      })
      if (--hit.hp === 0) {
        this.emit('smash', hit, { kind: hit.kind })
        this.solid.splice(this.solid.indexOf(hit), 1)
        this.blocks.splice(this.blocks.indexOf(hit), 1)
        this.cover.splice(this.cover.indexOf(hit), 1)
        this.rebuild()
      }
    } else {
      if (s.owner === this.player && s.volley && !s.volley.hit) {
        s.volley.hit = true
        this.hits++
      }
      this.kill(hit, s.dir, s.impact)
    }
  }
  movePlayer(input, dt) {
    const p = this.player
    const x = input.x || 0,
      y = input.y || 0,
      length = Math.hypot(x, y)
    p.dodgeCool = Math.max(0, p.dodgeCool - dt)
    if (input.dodge && length && !p.dodgeCool) {
      p.dodgeDir = Math.atan2(y, x)
      p.vault = planVault(p, this.blocks)
      p.dodge = DODGE_SECONDS
      p.dodgeCool = DODGE_COOLDOWN
      this.emit('dodge', p)
    }
    p.evading = p.dodge > 0.08
    if (p.dodge > 0) {
      // Ease out of the leap, integrating the curve so slow motion covers the same distance.
      const before = p.dodge / DODGE_SECONDS
      p.dodge = Math.max(0, p.dodge - dt)
      const after = p.dodge / DODGE_SECONDS
      if (p.vault) {
        const { start, dx, dy, distance } = p.vault
        // Stay on the checked line, even when aim or the movement stick changes.
        const travel = distance * (1 - after)
        const from = copy(p)
        p.x = start.x + dx * travel
        p.y = start.y + dy * travel
        p.speed = dist(from, p) / dt
        this.onVaultSegment?.(from, p)
        if (!p.dodge) p.vault = null
      } else {
        const stride = dodgeDistance * (before - after) * (0.5 + 0.5 * (before + after))
        p.speed = move(p, Math.cos(p.dodgeDir) * stride, Math.sin(p.dodgeDir) * stride, this.blocks) / dt
      }
    } else {
      const speed = (dt * 4.75) / Math.max(1, length)
      p.speed = move(p, x * speed, y * speed, this.blocks) / dt
    }
  }
  tick(input, dt = STEP) {
    if (this.status !== 'playing') return
    dt = this.clock(input, dt)
    const p = this.player
    // Rook can break open the empty Duet but carries no replacement shells.
    const open = weapons.Duet.interval - OPEN_DELAY
    if (p.gun === 'Duet' && !p.ammo && p.cool > open && p.cool - dt <= open)
      this.emit('eject', p, { gun: p.gun, yaw: p.yaw })
    for (const a of this.actors) {
      a.cool = Math.max(0, a.cool - dt)
      a.flash = Math.max(0, a.flash - dt)
    }
    this.updateDoors(dt)
    p.yaw = input.yaw ?? p.yaw
    const px = p.x,
      py = p.y
    this.movePlayer(input, dt)
    p.vx = (p.x - px) / dt
    p.vy = (p.y - py) / dt
    if (input.throw) this.throwWeapon()
    else {
      if (input.pick) this.pickup()
      if (input.fire) this.fire(p, p.yaw, input.target)
    }
    this.throws = this.throws.filter((s) => this.advanceThrow(s, dt))
    for (const e of this.enemies)
      if (e.alive) {
        const x = e.x,
          y = e.y
        this.ai(e, dt)
        e.vx = (e.x - x) / dt
        e.vy = (e.y - y) / dt
      }
    this.shots = this.shots.filter((s) => this.shot(s, dt))
    for (const a of this.actors) if (a.alive && a.swing) this.advanceSwing(a, dt)
    this.near = this.pickupTarget()
    // A simultaneous hit still costs the player the round.
    if (!p.alive) this.status = 'dead'
  }
}
