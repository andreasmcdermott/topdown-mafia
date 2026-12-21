import { gap, rect } from './level.js'

const length = gap / 2
export const thickness = 0.21

export function doorway([x, y, axis, type], index, roomAt) {
  const v = axis === 'v'
  const rooms = [-1, 1].map((side) => roomAt({ x: x + (v ? side : 0), y: y + (v ? 0 : side) }))
  const panels = [-1, 1].map((side) => ({ ...rect(x, y, length, thickness, 'door'), index, side }))
  return { x, y, v, vault: type === 'vault', rooms, panels, direction: 1, open: 0, hold: 0, kicked: false }
}

// Both leaves rotate away from the entrant. The mesh, ray tests and Rapier
// all use this pose, including the short arc while the door is in motion.
function pose(d) {
  const swing = (Math.PI / 2) * Math.sin((d.open * Math.PI) / 2)
  const across = ((d.direction * length) / 2) * Math.sin(swing)
  for (const leaf of d.panels) {
    const along = leaf.side * length * (1 - 0.5 * Math.cos(swing))
    leaf.x = d.x + (d.v ? across : along)
    leaf.y = d.y + (d.v ? along : across)
    leaf.angle = d.v ? Math.PI / 2 + leaf.side * d.direction * swing : -leaf.side * d.direction * swing
    // The common resting poses can use ordinary axis-aligned collision.
    const vertical = d.open === 1 ? !d.v : d.v
    leaf.rotated = d.open > 0 && d.open < 1
    leaf.w = !leaf.rotated && vertical ? thickness : length
    leaf.h = !leaf.rotated && vertical ? length : thickness
    leaf.cos = Math.cos(leaf.angle)
    leaf.sin = Math.sin(leaf.angle)
  }
}

function push(game, d, direction, shot) {
  if (!d.open && !d.hold) {
    d.direction = direction
    game.emit('door', d)
    if (d.vault) {
      // The heavy lock releases once. A slow swing gives the crew time to react.
      game.emit('metal', d)
      d.hold = Infinity
    }
  }
  d.kicked ||= shot
  d.hold = Math.max(d.hold, shot ? 1.35 : 0.88)
}

export function shootDoor(game, leaf, shot) {
  const d = game.doors[leaf.index]
  const direction = Math.sign(d.v ? Math.cos(shot.dir) : Math.sin(shot.dir)) || 1
  if (!d.open && !d.hold) {
    // A breach is audible on the other face even though the muzzle report
    // happened while the door was shut. It does not relay to a third room.
    game.alertRoom(d.rooms[direction > 0 ? 1 : 0], d, shot.owner, shot.dir)
  }
  push(game, d, direction, true)
}

export function swingDoors(game, dt) {
  const entrants = game.panic && game.civilians ? game.actors.concat(game.civilians) : game.actors
  for (const d of game.doors) {
    const previous = d.open
    d.hold = Math.max(0, d.hold - dt)
    for (const a of entrants) {
      if (!a.alive) continue
      const across = d.v ? a.x - d.x : a.y - d.y
      const along = d.v ? a.y - d.y : a.x - d.x
      if (Math.abs(across) > 1.05 || Math.abs(along) > 1.04) continue
      push(game, d, across > 0 ? -1 : 1, false)
      break
    }
    // Reopen if a falling body reaches the threshold during the return swing.
    // Retry periodically so a body sliding clear releases the door.
    if (d.open && !d.hold && game.doorBlocked?.(d)) d.hold = 0.2
    if (d.hold) d.open = Math.min(1, d.open + (d.vault ? 1.15 : d.kicked ? 7 : 4.7) * dt)
    else {
      d.kicked = false
      d.open = Math.max(0, d.open - 2.1 * dt)
    }
    if (previous !== d.open || !dt) pose(d)
  }
}

// Once the doors are nearly flush with the frame, guards steer around
// the tips where there is room, but can squeeze past in a tight corner.
export const passable = 0.75

export function leafCorner(d, leaf, point, clearance) {
  const side = Math.sign(d.v ? point.y - leaf.y : point.x - leaf.x)
  const extent = d.direction * (length + clearance + 0.1)
  const offset = side * (clearance + thickness / 2 + 0.08)
  return {
    x: d.v ? d.x + extent : leaf.x + offset,
    y: d.v ? leaf.y + offset : d.y + extent,
  }
}
