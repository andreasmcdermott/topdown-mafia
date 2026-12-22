import { dist, hitBox } from './sim.js'

const fallTime = 0.42
const chandelierRadius = 1.35
const radius = 3.25

// Chandeliers hang clear of bodies and sight lines. A shot through the chain
// starts a fall, giving anyone underneath a short window to dive away.
export function clipChains(game, from, shot) {
  for (const lamp of game.overhead) {
    if (!lamp.hp || hitBox(from, shot, lamp.target ?? lamp) > 1) continue
    // Shots fired inside the drop zone pass underneath, even if the shooter moves.
    if (shot.volley?.origin && dist(shot.volley.origin, lamp) <= chandelierRadius) continue
    lamp.hp = 0
    lamp.fall = fallTime
    lamp.shot = shot
    game.emit('metal', lamp)
  }
}

function unshielded(game, origin, target) {
  return !game.cover.some((r) => r !== target && hitBox(origin, target, r) <= 1)
}

function blast(game, source, shot, reach) {
  const victims = game.actors.filter(
    (a) => a.alive && !a.evading && dist(source, a) <= reach && unshielded(game, source, a),
  )
  for (const a of victims) {
    if (a.id) game.credit(shot)
    game.kill(a, Math.atan2(a.y - source.y, a.x - source.x), 2.45)
  }
  // Snapshot cover before removing anything. A crate can absorb the blast
  // that destroys it. A later explosion may reach through the new breach.
  const exposed = game.solid.filter(
    (b) => Number.isFinite(b.hp) && dist(source, b) < reach && unshielded(game, source, b),
  )
  game.onBlast?.(source, reach)
  for (const b of exposed) {
    if (b.kind === 'barrel') {
      if (!b.fuse) {
        b.fuse = 0.08 + dist(source, b) * 0.045
        b.shot = shot
        game.fuses.add(b)
      }
    } else game.destroy(b, shot)
  }
}

export function detonate(game, barrel, shot) {
  game.fuses.delete(barrel)
  game.panic = true
  game.emit('explosion', barrel)
  blast(game, barrel, shot, radius)
  game.sound(barrel)
}

export function updateHazards(game, dt) {
  for (const lamp of game.overhead) {
    if (!lamp.fall) continue
    lamp.fall = Math.max(0, lamp.fall - dt)
    lamp.drop = 2.18 * (1 - lamp.fall / fallTime) ** 2
    if (lamp.fall) continue
    game.emit('shatter', lamp, { height: 0.45, dir: lamp.shot.dir, pane: true, chandelier: true })
    blast(game, lamp, lamp.shot, chandelierRadius)
  }
  for (const barrel of game.fuses) {
    barrel.fuse -= dt
    if (barrel.fuse <= 0) game.destroy(barrel, barrel.shot)
  }
}
