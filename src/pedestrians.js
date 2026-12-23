import { DODGE_SECONDS } from './sim.js'

// Walkers stay close to a single block. Check the entire hop, including the
// narrow posts at the Marlowe and the corners of park walls.
function clearHop(a, dx, dy, traffic, threat) {
  for (let i = 1; i <= 8; i++) {
    const x = a.x + (dx * i) / 8
    const y = a.y + (dy * i) / 8
    for (const b of a.block.obstacles) {
      if (Math.abs(x - a.block.x - b.x) < b.w + 0.26 && Math.abs(y - a.block.y - b.y) < b.h + 0.26)
        return false
    }
  }
  for (const car of traffic) {
    if (car === threat) continue
    const x = a.x + dx - car.x - car.vx * DODGE_SECONDS
    const y = a.y + dy - car.y - car.vy * DODGE_SECONDS
    if (x * x + y * y < 2.65 ** 2) return false
  }
  return true
}

function evade(a, traffic) {
  for (const car of traffic) {
    const x = a.x - car.x,
      y = a.y - car.y
    if (Math.abs(x) > 18 || Math.abs(y) > 18) continue
    const speed = Math.hypot(car.vx, car.vy)
    if (speed < 2.5) continue
    // Use velocity rather than steering angle so skids and reversing count.
    const u = car.vx / speed,
      v = car.vy / speed
    const ahead = x * u + y * v
    if (ahead < 0.25 || ahead > 2.2 + speed * 0.54) continue
    const side = y * u - x * v
    const drift = Math.abs(Math.sin(car.yaw) * u - Math.cos(car.yaw) * v)
    if (Math.abs(side) > 1.38 + drift) continue
    const preferred = side < 0 ? -1 : 1
    for (const sign of [preferred, -preferred]) {
      const distance = sign * (2.24 + drift) - side
      const dx = -v * distance,
        dy = u * distance
      if (!clearHop(a, dx, dy, traffic, car)) continue
      a.hop = { x: a.x, y: a.y, dx, dy, walk: a.speed, wait: 0.38 }
      a.dodgeDir = Math.atan2(dy, dx)
      a.dodge = DODGE_SECONDS
      a.speed = 4.5
      return
    }
  }
}

export function walk(a, traffic, dt) {
  // Stagger anticipation checks across the crowd. Animate every simulation step.
  a.lookIn -= dt
  if (!a.hop && a.lookIn <= 0) {
    a.lookIn = 0.075
    evade(a, traffic)
  }
  const hop = a.hop
  if (hop) {
    if (a.dodge > 0) {
      a.dodge = Math.max(0, a.dodge - dt)
      const travel = 1 - (a.dodge / DODGE_SECONDS) ** 2
      a.x = hop.x + hop.dx * travel
      a.y = hop.y + hop.dy * travel
      if (!a.dodge) a.speed = 0
      return
    }
    hop.wait -= dt
    if (hop.wait > 0) return
    if (!a.speed) {
      // A driver may have stopped right where the pedestrian took off.
      if (traffic.some((c) => (c.x - hop.x) ** 2 + (c.y - hop.y) ** 2 < 2.6 ** 2)) {
        hop.wait = 0.18
        return
      }
      a.speed = 2.6
    }
    if (Math.hypot(hop.x - a.x, hop.y - a.y) < 0.08) {
      a.speed = hop.walk
      a.hop = null
      a.lookIn = 0.12
    }
  }
  const goal = a.hop || a.path[a.next]
  a.yaw = Math.atan2(goal.y - a.y, goal.x - a.x)
  a.x += Math.cos(a.yaw) * a.speed * dt
  a.y += Math.sin(a.yaw) * a.speed * dt
  if (!a.hop && Math.hypot(goal.x - a.x, goal.y - a.y) < 0.12) a.next = (a.next + 1) % a.path.length
}
