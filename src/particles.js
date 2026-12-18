import { sceneryHeights } from './level.js'

// Plan coordinates are x/y, with h measuring height. Use the same solid footprints,
// moving panels and furniture heights as gameplay without a rigid body per spark.
export const floor = { kind: 'floor', height: 0.032 }
const skin = 0.0005

// Project the particle's swept volume onto each axis. The last axis entered
// identifies the face hit, including when one frame spans the whole wall.
function contact(p, blocks, dt, radius) {
  let time = dt, axis, normal, face, block
  const base = floor.height + radius
  if (p.h <= base || p.h + p.vh * time < base) {
    time = p.h <= base ? 0 : (base - p.h) / p.vh
    axis = 'h'
    normal = 1
    face = base
    block = floor
  }
  for (const b of blocks) {
    let dx = p.x - b.x, dy = p.y - b.y
    let vx = p.vx, vy = p.vy
    if (b.rotated) {
      // Sweep in the leaf's local frame. Resting doors use the fast path.
      const { cos, sin } = b
      const u = dx * cos + dy * sin
      dy = dy * cos - dx * sin
      dx = u
      vx = p.vx * cos + p.vy * sin
      vy = p.vy * cos - p.vx * sin
    }
    const w = b.w / 2 + radius, d = b.h / 2 + radius
    if (Math.abs(dx) > w + Math.abs(vx) * time || Math.abs(dy) > d + Math.abs(vy) * time) continue
    const top = sceneryHeights[b.kind] + radius
    if (p.h > top && p.h + p.vh * time > top) continue

    // Impact chips start on a face, and doors can move into the particle.
    // Push out along the shortest axis before reflecting any inward velocity.
    if (Math.abs(dx) <= w && Math.abs(dy) <= d && p.h <= top) {
      const sx = w - Math.abs(dx), sy = d - Math.abs(dy)
      if (top - p.h < Math.min(sx, sy)) {
        axis = 'h'
        normal = 1
        face = top
      } else if (sx < sy) {
        axis = 'x'
        normal = dx < 0 ? -1 : 1
        face = b.x + normal * w
      } else {
        axis = 'y'
        normal = dy < 0 ? -1 : 1
        face = b.y + normal * d
      }
      time = 0
      block = b
      continue
    }
    const nx = vx > 0 ? -1 : 1, ny = vy > 0 ? -1 : 1
    const tx = vx ? (nx * w - dx) / vx : -Infinity
    const ty = vy ? (ny * d - dy) / vy : -Infinity
    const th = p.vh < 0 ? (top - p.h) / p.vh : -Infinity
    const entry = Math.max(tx, ty, th)
    if (entry < 0 || entry > time) continue
    if (Math.abs(dx + vx * entry) > w + skin || Math.abs(dy + vy * entry) > d + skin ||
        p.h + p.vh * entry > top + skin) continue
    time = entry
    block = b
    axis = entry === th ? 'h' : entry === tx ? 'x' : 'y'
    normal = axis === 'h' ? 1 : axis === 'x' ? nx : ny
    face = axis === 'h' ? top : axis === 'x' ? b.x + nx * w : b.y + ny * d
  }
  p.x += p.vx * time
  p.y += p.vy * time
  p.h += p.vh * time
  if (!block) return null
  if (block.rotated && axis !== 'h') {
    const nx = axis === 'x' ? block.cos : -block.sin
    const ny = axis === 'x' ? block.sin : block.cos
    const delta = face - block[axis] + normal * skin - (p.x - block.x) * nx - (p.y - block.y) * ny
    p.x += delta * nx
    p.y += delta * ny
    return { axis, normal, block, time, nx, ny }
  }
  p[axis] = face + normal * skin
  return { axis, normal, block, time }
}

export const ceramic = { bounce: 0.31, friction: 0.61 }
export const metal = { bounce: 0.45, friction: 0.72 }
export const liquid = { bounce: 0, friction: 0.25 }

export function advanceParticle(p, game, dt, radius, material) {
  // Recheck a resting particle when its crate or planter is destroyed.
  if (p.rest) {
    if (p.rest.hp !== 0) return
    p.rest = null
  }
  p.vh -= 14 * dt
  for (let i = 0; dt > 0 && i < 4; i++) {
    const hit = contact(p, game.blocks, dt, radius)
    if (!hit) break
    dt -= hit.time
    const { axis, normal } = hit
    const nx = hit.nx ?? (axis === 'x' ? 1 : 0), ny = hit.ny ?? (axis === 'y' ? 1 : 0)
    const speed = axis === 'h' ? p.vh : p.vx * nx + p.vy * ny
    if (speed * normal >= 0) continue
    // A glancing impact keeps its tangential motion. Wet drops cling to
    // vertical faces and run down instead of bouncing like bits of stone.
    const drag = axis === 'h' || material === liquid ? material.friction : 0.88
    p.vx = (p.vx - speed * nx) * drag - speed * nx * material.bounce
    p.vy = (p.vy - speed * ny) * drag - speed * ny * material.bounce
    p.vh *= axis === 'h' ? -material.bounce : drag
    if (material === liquid && axis !== 'h') {
      p.vh = Math.min(p.vh, -0.5)
      p.splash = { axis, normal, block: hit.block, x: p.x, y: p.y, h: p.h }
    }
    if (p.spin) p.spin *= axis === 'h' ? 0.61 : -0.78
    if (axis === 'h') {
      p.hops++
      if (p.vh < 0.57) {
        p.rest = hit.block
        p.vx = p.vy = p.vh = 0
        break
      }
    }
  }
}
