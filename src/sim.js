import { clipChains, detonate, updateHazards } from './hazards.js'
import { lowFurniture, combatHeight, gap, marlowe } from './level.js'
import { doorway, leafCorner, passable, shootDoor, swingDoors } from './doors.js'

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
  Duet: {
    name: 'Duet',
    capacity: 2,
    reload: 1.75,
    interval: 0.54,
    speed: 29,
    count: 7,
    spread: 0.21,
    impact: 2.4,
    enemyPush: 3.25,
  },
  Revolver: {
    name: 'Revolver',
    capacity: 6,
    reload: 2.1,
    interval: 0.36,
    speed: 36,
    count: 1,
    impact: 1.65,
    enemyPush: 2.5,
  },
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
  Easy: { bulletTime: 4, Orchestra: 1, Duet: 1.15, Revolver: 1.05, Bat: 0.62 },
  Medium: { bulletTime: 3, Orchestra: 0.7, Duet: 0.82, Revolver: 0.75, Bat: 0.48 },
  Hard: { bulletTime: 2, Orchestra: 0.4, Duet: 0.5, Revolver: 0.45, Bat: 0.36 },
}
const RECHARGE_SECONDS = 6
export const SLOW_RATE = 0.27
export const batRecovery = 0.36
const OPEN_DELAY = 0.3
// Offsets of the two pistol tips in the equipped character's local frame.
export const pistol = { offset: 0.285, grip: 0.494, tip: 0.227 }
export const padAimDistance = 4
const dodgeDistance = 2.7
const radius = 0.36
const hitRadius = 0.41
const pickupRange = 1.55
// Earliest contact on a finite segment. Shared by eyesight, path smoothing and shots.
export function hitBox(a, b, r, pad = 0) {
  if (r.rotated) {
    const { x, y, cos, sin } = r
    const local = (p) => ({
      x: (p.x - x) * cos + (p.y - y) * sin,
      y: (p.y - y) * cos - (p.x - x) * sin,
    })
    return hitBox(local(a), local(b), { x: 0, y: 0, w: r.w, h: r.h }, pad)
  }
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
    q = m * m + n * n - hitRadius ** 2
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
      if (r.rotated) {
        const t = hitBox(a, { ...copy(a), [key]: next }, r, radius)
        if (t > 0 && t <= 1) next = a[key] + (next - a[key]) * t
        continue
      }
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
      if (this.slowRemaining > this.difficulty.bulletTime - 1e-9)
        this.slowRemaining = this.difficulty.bulletTime
    }
    this.slow = !!input.slow && !this.slowExhausted
    this.time += dt
    return dt
  }
}

// Pick once at spawn. Killing the runner must not turn the next guard into
// another runner. Bats lead, followed by patrols with shorter-range weapons.
function assignRoles(enemies, map) {
  const priority = ['Bat', 'Duet', 'Revolver', 'Orchestra']
  const runners = new Map()
  for (const e of enemies) {
    e.home = map.roomAt(e)
    const closeRange = e.gun === 'Duet' || e.gun === 'Bat'
    e.role = closeRange || (e.gun === 'Revolver' && e.path.length > 1) ? 'ambush' : 'sentry'
    if (e.path.length === 1 && e.gun !== 'Bat') continue
    const runner = runners.get(e.home)
    if (!runner || priority.indexOf(e.gun) < priority.indexOf(runner.gun)) runners.set(e.home, e)
  }
  for (const e of runners.values()) e.role = 'pursuer'
}

export class Game extends Run {
  constructor(seed = 1929, difficulty = 'Hard', map = marlowe, entrance = 'front') {
    super(difficulty)
    this.map = map
    const { guards, walls, furniture, portals, spawn } = map
    this.seed = seed
    this.player = {
      ...actor(0, 'Rook', ...(map.entrances?.[entrance] ?? spawn), 'Twins'),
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
        flank: i % 2 ? 1 : -1,
        entrance: null,
        peek: 0,
        refuge: null,
      }
    })
    assignRoles(this.enemies, map)
    this.actors = [this.player, ...this.enemies]
    const props = furniture()
    this.solid = [...walls(), ...props.filter((r) => r.kind !== 'chandelier')]
    this.overhead = props.filter((r) => r.kind === 'chandelier')
    this.fuses = new Set()
    this.panic = false
    // Civilians can push doors but are never combat targets.
    this.civilians = map.civilians?.map((c, i) => ({
      ...c,
      alive: true,
      gun: null,
      speed: 0,
      leg: 0,
      delay: c.delay ?? 0.07 + (i % 5) * 0.055,
      runSpeed: 4.35 + (i % 3) * 0.35,
    }))
    this.doors = portals.map((portal, i) => doorway(portal, i, map.roomAt))
    this.panels = this.doors.flatMap((d) => d.panels)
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
    swingDoors(this, dt)
    this.blocks = this.solid.concat(this.panels)
    this.guardBlocks = this.blocks.filter((b) => b.kind !== 'door' || this.doors[b.index].open < passable)
    this.cover = this.blocks.filter((r) => r.tall)
  }
  clear(a, b, nav = false, list = nav ? this.solid : this.cover) {
    const pad = nav ? radius - 0.00001 : 0
    // Most scenery in the larger maps is nowhere near this segment. Reject
    // distant boxes before the slab test, keeping rotated door leaves exact.
    const left = Math.min(a.x, b.x) - pad - 1e-8,
      right = Math.max(a.x, b.x) + pad + 1e-8
    const top = Math.min(a.y, b.y) - pad - 1e-8,
      bottom = Math.max(a.y, b.y) + pad + 1e-8
    for (const r of list) {
      // Intact teller glass blocks movement and throws, but guards see through it.
      if (!nav && r.pane) continue
      if (
        !r.rotated &&
        (r.x + r.w / 2 < left || r.x - r.w / 2 > right || r.y + r.h / 2 < top || r.y - r.h / 2 > bottom)
      )
        continue
      if (hitBox(a, b, r, pad) <= 1) return false
    }
    return true
  }
  rebuild() {
    this.dirtyGraph = false
    const { roomAt, bounds } = this.map
    // Visibility graph around expanded furniture corners. Doorways are passable
    // for planning, but solid for movement and vision until the leaves swing clear.
    const nodes = []
    const groups = this.map.rooms.map(() => [])
    const add = (p, rooms = [roomAt(p)]) => {
      if (
        p.x > bounds.left + 0.5 &&
        p.x < bounds.right - 0.5 &&
        p.y > bounds.top + 0.5 &&
        p.y < bounds.bottom - 0.5 &&
        this.clear(p, p, true)
      ) {
        for (const room of rooms) groups[room]?.push(nodes.length)
        nodes.push(p)
      }
    }
    for (const r of this.solid)
      for (const i of [-1, 1])
        for (const j of [-1, 1]) add({ x: r.x + i * (r.w / 2 + 0.43), y: r.y + j * (r.h / 2 + 0.43) })
    for (const d of this.doors) add(copy(d), d.rooms)
    this.nodes = nodes
    this.edges = nodes.map(() => [])
    // Each portal belongs to both adjacent rooms. Only test obstacles within
    // reach of that room so chain reactions don't stall on distant geometry.
    this.map.rooms.forEach(({ x, y, w, h }, room) => {
      const local = this.solid.filter(
        (r) =>
          r.x + r.w / 2 >= x - radius &&
          r.x - r.w / 2 <= x + w + radius &&
          r.y + r.h / 2 >= y - radius &&
          r.y - r.h / 2 <= y + h + radius,
      )
      const group = groups[room]
      for (let a = 0; a < group.length; a++) {
        const i = group[a]
        for (let b = 0; b < a; b++) {
          const j = group[b]
          if (!this.clear(nodes[i], nodes[j], true, local)) continue
          const cost = dist(nodes[i], nodes[j])
          this.edges[i].push([j, cost])
          this.edges[j].push([i, cost])
        }
      }
    })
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
    const entrance = this.threatDoor(e, p)
    if (entrance && e.state === 'defend' && e.entrance === entrance) {
      e.search = 5
      return
    }
    e.entrance = entrance
    e.refuge = null
    e.goal = copy(p)
    e.state = 'investigate'
    e.search = 0
    e.repath = 0
    e.aim = 0
    e.burst = 0
  }
  sound(pos, source, direction = source?.yaw) {
    const room = this.map.roomAt(pos)
    this.alertRoom(room, pos, source, direction)
    for (const door of this.doors) {
      if (door.open < 0.45 || !door.rooms.includes(room)) continue
      const [a, b] = door.rooms
      this.alertRoom(room === a ? b : a, pos, source, direction)
    }
  }
  alertRoom(room, pos, source, direction) {
    const { roomAt } = this.map
    const teammate = source !== this.player && direction !== undefined
    for (const e of this.enemies) {
      if (!e.alive || e.stun > 0 || e === source || e.seen || roomAt(e) !== room) continue
      // Don't interrupt a reload, swing or pursuit to follow a teammate's shot.
      if (teammate && (e.reload || e.swing || e.state === 'investigate' || e.state === 'defend')) continue
      if (e.state === 'patrol') this.emit('heard', e)
      if (!teammate) {
        this.investigate(e, pos)
        continue
      }
      e.state = 'watch'
      e.scanDir = direction
      e.search = 1.5
      e.speed = 0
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
  // Use only a sound or a last sighting. Remember the doorway even if
  // the player disappeared behind its frame just before crossing it.
  threatDoor(e, point) {
    if (e.role === 'pursuer') return null
    const room = this.map.roomAt(point)
    let nearest = null
    let range = room === e.home ? 1.8 : Infinity
    for (const d of this.doors) {
      if (!d.rooms.includes(e.home)) continue
      // A sight line can span several open doors. Watch the first one.
      const opening = { x: d.x, y: d.y, w: d.v ? 0 : gap, h: d.v ? gap : 0 }
      if (room !== e.home && hitBox(e, point, opening) <= 1) return d
      if (!d.rooms.includes(room)) continue
      const distance = dist(point, d)
      if (distance >= range) continue
      nearest = d
      range = distance
    }
    return nearest
  }
  // Look for a short, clear step to a firing angle on the entrance.
  // Ignore the leaves themselves so the guard can watch a shut door.
  firingPosition(e) {
    const door = e.entrance
    let best = null
    let travel = 4.5
    for (const p of [e, ...this.nodes]) {
      const distance = dist(e, p)
      if (distance >= travel || this.map.roomAt(p) !== e.home || dist(p, door) < 2.4) continue
      if (this.solid.some((b) => b.tall && !b.pane && hitBox(p, door, b) <= 1)) continue
      if (this.enemies.some((a) => a !== e && a.alive && dist(a.refuge || a, p) < 1.1)) continue
      if (!this.clear(e, p, true, this.blocks)) continue
      if (p === e) return null
      best = p
      travel = distance
    }
    return best
  }
  defend(e, dt) {
    if (e.state !== 'defend') {
      e.state = 'defend'
      e.search = 5
      e.goal = copy(e.entrance)
      e.refuge = e.role === 'ambush' ? this.findCover(e, 3.6) : null
      e.peek = e.refuge ? 1.6 : 0
      if (!e.refuge) e.refuge = this.firingPosition(e)
    }
    if (e.peek > 0) {
      e.peek = Math.max(0, e.peek - dt)
      if (!e.peek) {
        e.refuge = this.firingPosition(e)
        e.repath = 0
      }
    }
    e.speed = 0
    if (e.refuge && dist(e, e.refuge) > 0.08) this.navigate(e, e.refuge, dt, 2.8, true)
    e.yaw += clamp(wrap(angle(e, e.entrance) - e.yaw), -5 * dt, 5 * dt)
    e.search -= dt
    if (e.search <= 0) {
      e.state = 'patrol'
      e.refuge = e.entrance = e.goal = null
      e.repath = 0
    }
  }
  // Try short runs into the shadow of solid cover, preferring a direct
  // sprint. Check the whole route so a desk or a closed door can't trap us.
  findCover(e, budget = Math.min(5, (e.reload - 0.35) * 3.5)) {
    const { roomAt } = this.map
    const room = roomAt(e)
    const candidates = []
    for (let r = 0.6; r <= budget; r += 0.45) {
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12
        const p = { x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r }
        if (roomAt(p) !== room || dist(p, e.goal) < (e.state === 'defend' ? 2.4 : 1.6)) continue
        if (!this.solid.some((b) => b.tall && !b.pane && hitBox(e.goal, p, b, -0.12) <= 1)) continue
        if (this.blocks.some((b) => hitBox(p, p, b, radius + 0.04) <= 1)) continue
        if (this.enemies.some((other) => other !== e && other.alive && dist(other.refuge || other, p) < 0.85))
          continue
        if (!this.guardBlocks.some((b) => hitBox(e, p, b, radius - 0.001) <= 1)) return p
        candidates.push(p)
      }
    }
    // A single corner is often enough to get behind a stack of crates.
    for (const node of this.nodes) {
      const left = budget - dist(e, node)
      if (left <= 0 || roomAt(node) !== room || !this.clear(e, node, true)) continue
      for (const p of candidates) {
        if (dist(node, p) < left && this.clear(node, p, true)) return p
      }
    }
    return null
  }
  reposition(e, dt, blocked = false) {
    const range = dist(e, e.goal)
    const toward = angle(e, e.goal)
    const preferred = e.gun === 'Duet' ? 3.5 : 5.5
    const turn = blocked ? Math.PI / 2 : range > preferred + 1 ? 0.38 : range < 2.5 ? 2.4 : 1.38
    // Try the other side if a wall or another guard cuts off the first step.
    for (const offset of [turn, -turn, Math.PI / 2, -Math.PI / 2]) {
      const heading = toward + e.flank * offset
      const dx = Math.cos(heading),
        dy = Math.sin(heading)
      const next = { x: e.x + dx * 0.22, y: e.y + dy * 0.22 }
      if (e.role !== 'pursuer' && this.map.roomAt(next) !== e.home) continue
      if (this.guardBlocks.some((b) => hitBox(e, next, b, radius - 0.001) <= 1) || !this.clear(next, e.goal))
        continue
      if (this.enemies.some((a) => a !== e && a.alive && dist(a, next) < 0.8 && dist(a, next) < dist(a, e)))
        continue
      if (offset < 0) e.flank *= -1
      const step = dt * (blocked ? 2.2 : 1.35)
      e.speed = move(e, dx * step, dy * step, this.guardBlocks) / dt
      return
    }
  }
  takeCover(e, dt, visible) {
    e.speed = 0
    if (visible) e.goal = copy(this.player)
    e.seen = visible
    if (e.state !== 'reload' || (e.refuge && this.clear(e.goal, e.refuge))) {
      e.refuge = this.findCover(e)
      e.state = 'reload'
      e.repath = 0
    }
    if (e.refuge) {
      if (dist(e, e.refuge) > 0.08) this.navigate(e, e.refuge, dt, 3.5, true)
    } else if (visible) this.reposition(e, dt)
    e.yaw += clamp(wrap(angle(e, e.goal) - e.yaw), -5 * dt, 5 * dt)
  }
  // A door can swing shut while a guard is following a noise or last sighting.
  // Fire at the wood only with a clear lane. Never aim at an unseen player.
  breach(e) {
    if (!e.gun || e.gun === 'Bat' || e.cool || e.delay) return
    const here = this.map.roomAt(e),
      there = this.map.roomAt(e.goal)
    if (here === there) return
    for (const d of this.doors) {
      if (d.open || d.hold || !d.rooms.includes(here) || !d.rooms.includes(there)) continue
      const range = dist(e, d)
      if (range < 1.7 || range > 5 || Math.abs(wrap(angle(e, d) - e.yaw)) > 0.14) continue
      if (this.cover.some((b) => !b.pane && !d.panels.includes(b) && hitBox(e, d, b) <= 1)) continue
      if (this.enemies.some((a) => a !== e && a.alive && hitCircle(e, d, a) <= 1)) continue
      this.fire(e, angle(e, d), d)
      // Let the first round reach the latch before considering a second shot.
      e.delay = 0.42
      e.burst = 0
      return
    }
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
        e.refuge = null
        if (e.goal) this.investigate(e, e.goal)
        this.emit('ready', e)
      }
    }
    e.delay = Math.max(0, e.delay - dt)
    const visible = this.canSee(e)
    if (e.reload && (visible || e.goal)) return this.takeCover(e, dt, visible)
    if (visible) {
      if (!e.seen) {
        this.emit('alert', e, { id: e.id })
        e.repath = 0
        e.aim = 0
        e.burst = 0
      }
      e.seen = true
      e.state = 'attack'
      e.refuge = e.entrance = null
      e.goal = copy(p)
      const target = angle(e, p)
      e.yaw += clamp(wrap(target - e.yaw), -5 * dt, 5 * dt)
      e.speed = 0
      const outside = e.role !== 'pursuer' && this.map.roomAt(p) !== e.home
      if (!e.gun) {
        if (dist(e, p) > 0.76) {
          if (!outside) this.navigate(e, p, dt, 2.2, true)
        } else if (!p.evading) this.kill(p, e.yaw)
        return
      }
      if (e.gun === 'Bat') {
        if (dist(e, p) > 1.3 || !this.clear(e, p, true)) {
          if (!outside) this.navigate(e, p, dt, 3.85, true)
        } else if (Math.abs(wrap(target - e.yaw)) < 0.26) this.fire(e, e.yaw)
        return
      }
      e.repath = 0
      // Don't fire through a squadmate. Step out of line, then telegraph
      // the shot again. Plant both feet for the final lock and the Tommy burst.
      const blocked = this.enemies.some((a) => a !== e && a.alive && hitCircle(e, p, a) <= 1)
      if (blocked) {
        e.aim = e.burst = 0
        return this.reposition(e, dt, true)
      }
      if (!outside && !e.burst && e.aim < 0.71) this.reposition(e, dt)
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
    if (e.state === 'defend' || (e.state === 'investigate' && e.entrance)) return this.defend(e, dt)
    if (e.state === 'watch' || e.state === 'search') {
      e.search -= dt
      e.speed = 0
      if (e.state === 'watch') e.yaw += clamp(wrap(e.scanDir - e.yaw), -5 * dt, 5 * dt)
      else e.yaw = e.scanDir + Math.sin(e.search * 2.5) * 1.74
      if (e.search <= 0) {
        e.state = 'patrol'
        e.repath = 0
      }
      return
    }
    const patrol = e.state === 'patrol',
      goal = patrol ? e.path[e.leg] : e.goal
    const posted = patrol && e.postYaw != null
    if (dist(e, goal) < (posted ? 0.025 : 0.21)) {
      if (posted) e.yaw += clamp(wrap(e.postYaw - e.yaw), -4 * dt, 4 * dt)
      else if (patrol) e.leg = (e.leg + 1) % e.path.length
      else {
        e.state = 'search'
        e.search = 2.5
        e.scanDir = e.yaw
      }
      e.repath = 0
      e.speed = 0
      return
    }
    if (!patrol) this.breach(e)
    this.navigate(e, goal, dt, patrol ? 1.3 : 2.64)
  }
  navigate(e, goal, dt, pace, pursuing = false) {
    e.repath -= dt
    if (e.repath <= 0) {
      e.nav = this.route(e, goal)
      e.repath = pursuing ? 0.25 : 1.15
    }
    while (e.nav.length > 1 && dist(e, e.nav[0]) < 0.052) e.nav.shift()
    let next = e.nav[0]
    for (const d of this.doors) {
      if (d.open < passable || dist(e, d) > 2.5) continue
      const clearance = radius * 0.6
      const leaf = d.panels.find((b) => hitBox(e, next, b, clearance) <= 1)
      if (!leaf) continue
      // A swinging panel can sweep over a guard or their next waypoint.
      // Let them step clear instead of routing back to the tip.
      if (hitBox(e, e, leaf, clearance) <= 1 || hitBox(next, next, leaf, clearance) <= 1) continue
      // Prefer the exit side as soon as it is reachable. Switching sides
      // based on the guard's position can send them back and forth forever.
      const far = leafCorner(d, leaf, next, clearance)
      const corner = hitBox(e, far, leaf, clearance) <= 1 ? leafCorner(d, leaf, e, clearance) : far
      if (this.clear(e, corner, true) && this.clear(corner, far, true)) next = corner
      break
    }
    const heading = angle(e, next)
    if (!pursuing) e.yaw += clamp(wrap(heading - e.yaw), -dt * 4, dt * 4)
    const speed = pace * dt
    e.speed = move(e, Math.cos(heading) * speed, Math.sin(heading) * speed, this.guardBlocks) / dt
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
    this.panic = true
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
      origin = { ...copy(a), owner: a, dir: yaw }
      const tip = pistolOrigin(a, yaw)
      obstruction = this.traceTo(origin, tip, true)
      origin.height = tip.height
      // Converge on the reticle, but never fire backward when the mouse is over Rook.
      const aim =
        target && dist(a, target) > Math.max(1, dist(a, origin) + 0.15)
          ? target
          : { x: a.x + Math.cos(yaw) * padAimDistance, y: a.y + Math.sin(yaw) * padAimDistance }
      yaw = angle(origin, aim)
    }
    this.emit('fire', origin, { id: a.id, gun: a.gun, yaw, height: origin.height, side: a.side })
    this.sound(a, a, yaw)
    // All pellets share one trigger pull even if they hit different guards on different ticks.
    const volley = { hit: false, origin: copy(a) }
    for (let i = 0; i < gun.count; i++) {
      const dir = gun.count === 1 ? yaw : yaw + (i / (gun.count - 1) - 0.5) * gun.spread
      const shot = {
        id: ++this.seq,
        volley,
        impact: gun.impact,
        enemyPush: gun.enemyPush,
        x: origin.x,
        y: origin.y,
        height: origin.height,
        dir,
        owner: a,
        speed: a.id ? (a.gun === 'Revolver' ? 18 : 14) : gun.speed,
        age: 0,
      }
      if (origin !== a && this.overhead.length) clipChains(this, a, shot)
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
  kill(a, dir, impact = 1, push) {
    if (!a.alive) return
    a.alive = false
    a.speed = 0
    a.aim = 0
    this.emit('blood', a, { id: a.id, dir, impact, push, vx: a.vx, vy: a.vy })
    if (!a.id) {
      this.status = 'dead'
      return
    }
    if (a.gun) this.drops.push({ ...copy(a), id: a.weaponId, gun: a.gun, ammo: a.ammo })
    if (this.player.alive && this.enemies.every((e) => !e.alive)) this.status = 'won'
  }
  pickupTarget() {
    const p = this.player
    const nearest = (items, wantUsable, center = p, reach = pickupRange) => {
      let best = null
      for (const item of items) {
        if (items === this.enemies && (!item.alive || !item.stun || !item.gun)) continue
        if (usable(item) !== wantUsable) continue
        const range = dist(center, item)
        if (range >= reach || this.blocks.some((r) => hitBox(p, item, r) <= 1)) continue
        best = item
        reach = range
      }
      return best
    }
    // Prefer a time-limited steal among usable choices. Empty guns are
    // only useful for another throw when Rook has nothing in hand.
    const ready = nearest(this.enemies, true) || nearest(this.drops, true)
    if (ready || p.gun) return ready
    const empty = nearest(this.enemies, false) || nearest(this.drops, false)
    if (!empty) return null

    // A throw lands on the near edge of the guard's hit circle. Treat
    // overlapping weapons as one pickup, still checking reach through scenery.
    const overlap = hitRadius + 1e-6
    return nearest(this.enemies, true, empty, overlap) || nearest(this.drops, true, empty, overlap) || empty
  }
  pickup() {
    const p = this.player,
      d = this.pickupTarget()
    if (!d || !p.alive) return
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
  trace(s, dt, bullet = false) {
    s.age += dt
    return this.traceTo(s, {
      x: s.x + Math.cos(s.dir) * s.speed * dt,
      y: s.y + Math.sin(s.dir) * s.speed * dt,
    }, bullet)
  }
  traceTo(s, end, bullet = false) {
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
    // Only break a pane if it was the nearest contact. Finish this same
    // segment so glass costs no range, time or extra accuracy credit.
    if (bullet && hit.pane) {
      this.destroy(hit, s)
      return this.traceTo(s, end, true)
    }
    return hit
  }
  advanceThrow(s, dt) {
    const hit = this.trace(s, Math.min(dt, THROW_SECONDS - s.age))
    // Remember the last open patch so a miss can't strand the weapon in a table or wall.
    if (this.blocks.every((r) => hitBox(s, s, r, radius) === Infinity)) s.landing = copy(s)
    if (!hit && s.age < THROW_SECONDS) return true
    if (hit && !hit.kind) {
      if (dist(hit, s.landing) > 0.8) s.landing = copy(hit)
      hit.refuge = null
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
  afterDeath(dt) {
    for (const a of this.actors) a.flash = Math.max(0, a.flash - dt)
    this.updateDoors(dt)
    this.advanceShots(dt)
  }
  advanceShots(dt) {
    updateHazards(this, dt)
    this.shots = this.shots.filter((s) => this.shot(s, dt))
    if (this.dirtyGraph) this.rebuild()
  }
  shot(s, dt) {
    const x = s.x,
      y = s.y
    const hit = this.trace(s, dt, true)
    // Decorative items only see the segment actually travelled, up to the first solid hit.
    if (this.overhead.length) clipChains(this, { x, y }, s)
    this.onShotSegment?.(x, y, s, hit)
    if (!hit) return s.age < 3
    this.hitShot(s, hit)
    return false
  }
  credit(s) {
    if (s.owner === this.player && s.volley && !s.volley.hit) {
      s.volley.hit = true
      this.hits++
    }
  }
  destroy(hit, shot) {
    hit.hp = 0
    this.emit('smash', hit, { kind: hit.kind, dir: shot.dir, secret: hit.secret })
    for (const list of [this.solid, this.blocks, this.guardBlocks, this.cover]) {
      const index = list.indexOf(hit)
      if (index !== -1) list.splice(index, 1)
    }
    this.dirtyGraph = true
    this.onDestroy?.(hit, shot.dir)
    if (hit.kind === 'barrel') detonate(this, hit, shot)
    if (hit.pane)
      this.emit('shatter', shot, { height: 1.45, dir: shot.dir, pane: true })
    else if (hit.kind === 'mirror')
      this.emit('shatter', hit, { height: 1.27, dir: shot.dir + Math.PI, pane: true })
  }
  hitShot(s, hit) {
    this.map.hit?.(this, s, hit)
    if (hit.kind) {
      if (hit.kind === 'door') shootDoor(this, hit, s)
      this.emit('impact', s, {
        dir: s.dir,
        height: shotHeight(s),
        kind: hit.kind,
        centerX: hit.x,
        centerY: hit.y,
        vertical: hit.w < hit.h,
      })
      if (--hit.hp === 0) this.destroy(hit, s)
    } else {
      this.credit(s)
      this.kill(hit, s.dir, s.impact, hit.id ? s.enemyPush : undefined)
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
    this.advanceShots(dt)
    for (const a of this.actors) if (a.alive && a.swing) this.advanceSwing(a, dt)
    this.map.tick?.(this, dt)
    this.near = this.pickupTarget()
    // A simultaneous hit still costs the player the round.
    if (!p.alive) this.status = 'dead'
  }
}
