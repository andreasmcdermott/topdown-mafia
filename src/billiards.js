import { lowFurniture } from './level.js'

export const ballRadius = 0.077
export const ballHeight = lowFurniture.pool + ballRadius + 0.002
export const pocketRadius = 0.154

// The visible cushions and the physics share the same inside edges.
export function tableLayout({ x, y, w, h }) {
  const halfWidth = w / 2 - 0.18,
    halfDepth = h / 2 - 0.18
  const pockets = []
  for (const side of [-1, 1])
    for (const end of [-1, 0, 1]) pockets.push({ x: x + end * halfWidth, z: y + side * halfDepth })
  return { x, z: y, halfWidth, halfDepth, pockets }
}

// No slip on the felt. The angular velocity is perpendicular to the path.
function roll(ball, x, z) {
  ball.rb.setLinvel({ x, y: 0, z }, true)
  ball.rb.setAngvel({ x: z / ballRadius, y: 0, z: -x / ballRadius }, true)
  ball.vx = x
  ball.vz = z
}

export function strikeBall(ball, dx, dz, offset, strength) {
  // A glancing hit cuts the ball away from the line of travel.
  // Leave central hits straight, even with the small camera parallax over the felt.
  const cut = Math.sign(offset) * Math.max(0, Math.abs(offset) - 0.45) * 1.1
  const speed = 4.25 * strength
  roll(ball, (dx - dz * cut) * speed, (dz + dx * cut) * speed)
}

// Rapier handles contacts with other balls, bodies and debris. Resolve cushions
// and pocket mouths after every physics step, including during bullet time.
export function stepBall(ball, dt, game) {
  const { rb, position, rotation, table } = ball
  if (ball.pocketed) return
  if (ball.pocket) {
    const sink = ball.pocket
    sink.elapsed += dt
    const t = Math.min(1, sink.elapsed / 0.18)
    position.x = sink.x + (sink.fromX - sink.x) * (1 - t) ** 2
    position.z = sink.z + (sink.fromZ - sink.z) * (1 - t) ** 2
    position.y = ballHeight - 0.22 * t * t
    ball.dirty = true
    if (t === 1) ball.pocketed = ball.sleeping = true
    return
  }
  if (rb.isSleeping() && ball.sleeping) return
  ball.dirty = true
  ball.sleeping = false
  position.copy(rb.translation())
  rotation.copy(rb.rotation())
  const v = rb.linvel()
  let vx = v.x,
    vz = v.z
  for (const pocket of table.pockets) {
    if ((position.x - pocket.x) ** 2 + (position.z - pocket.z) ** 2 > pocketRadius ** 2) continue
    ball.pocket = { ...pocket, fromX: position.x, fromZ: position.z, elapsed: 0 }
    rb.setEnabled(false)
    game.emit('pocket', { x: pocket.x, y: pocket.z })
    return
  }
  const x = position.x - table.x,
    z = position.z - table.z
  const maxX = table.halfWidth - ballRadius,
    maxZ = table.halfDepth - ballRadius
  const bankX = Math.abs(x) > maxX,
    bankZ = Math.abs(z) > maxZ
  if (bankX || bankZ) {
    if (bankX) {
      position.x = table.x + Math.sign(x) * maxX
      if (x * vx > 0) vx *= -0.84
    }
    if (bankZ) {
      position.z = table.z + Math.sign(z) * maxZ
      if (z * vz > 0) vz *= -0.84
    }
    rb.setTranslation(position, true)
  }
  // An abrupt velocity change identifies an impact. Debounce simultaneous contacts on the same table.
  if (
    Math.hypot(vx - (ball.vx ?? 0), vz - (ball.vz ?? 0)) > 0.5 &&
    game.time - (table.lastClick ?? -1) > 0.035
  ) {
    game.emit(bankX || bankZ ? 'cushion' : 'billiard', { x: position.x, y: position.z })
    table.lastClick = game.time
  }
  const speed = Math.hypot(vx, vz)
  const next = Math.min(7, speed) - dt * 0.95
  if (next <= 0.025) {
    rb.sleep()
    ball.sleeping = true
    ball.vx = ball.vz = 0
  } else roll(ball, (vx * next) / speed, (vz * next) / speed)
}
