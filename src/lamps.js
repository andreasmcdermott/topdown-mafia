import { Vector3 } from 'three'
import { gap } from './level.js'

// Fixed fittings share one layout for the shot tests and the renderer.
// Like bottles, they react only to the segment the bullet actually travels.
export class Lamps {
  constructor(game, glass) {
    this.game = game
    this.glass = glass
    this.items = []
    this.tables = []
    this.walls = new Map()
    this.broken = 0
    const walls = game.solid.filter((r) => r.kind === 'wall')
    const add = (kind, x, y, height, wall) => {
      const lamp = { kind, x, y, height, broken: false }
      this.items.push(lamp)
      if (wall) {
        if (!this.walls.has(wall)) this.walls.set(wall, [])
        this.walls.get(wall).push(lamp)
      } else this.tables.push(lamp)
    }
    for (const r of game.solid) {
      if (r.kind === 'desk' && !r.plates) add('desk', r.x + r.w * 0.34, r.y - 0.31, 1.65)
      if (r.kind === 'pallet') add('work', r.x + 0.93, r.y - 0.24, 1.17)
    }
    for (const d of game.doors) {
      for (const side of [-1, 1]) {
        const offset = side * (gap / 2 + 0.32)
        const x = d.x + (d.v ? 0 : offset), y = d.y + (d.v ? offset : 0)
        const wall = walls.find((w) => d.v === (w.w < w.h) &&
          Math.abs(x - w.x) <= w.w / 2 && Math.abs(y - w.y) <= w.h / 2)
        if (wall) add('wall', x, y, 1.65, wall)
      }
    }
    for (const wall of walls) {
      const length = Math.max(wall.w, wall.h)
      const count = Math.floor(length / 6)
      for (let i = 0; i < count; i++) {
        const offset = (i + 0.5) / count - 0.5
        const x = wall.x + (wall.w > wall.h ? offset * length : 0)
        const y = wall.y + (wall.w < wall.h ? offset * length : 0)
        // Keep long runs of perimeter lights clear of corners and shelves.
        if (game.solid.some((r) => r !== wall && r.tall &&
          Math.abs(x - r.x) < r.w / 2 + 0.45 && Math.abs(y - r.y) < r.h / 2 + 0.45)) continue
        add('wall', x, y, 1.65, wall)
      }
    }
  }

  strike(x, y, shot, hit) {
    const dx = shot.x - x, dy = shot.y - y
    const lengthSq = dx * dx + dy * dy
    if (!lengthSq) return false
    const before = this.broken
    for (const lamp of this.tables) {
      if (lamp.broken) continue
      const t = Math.max(0, Math.min(1, ((lamp.x - x) * dx + (lamp.y - y) * dy) / lengthSq))
      if (Math.hypot(lamp.x - x - t * dx, lamp.y - y - t * dy) <= 0.29 && this.game.clear({ x, y }, lamp))
        this.shatter(lamp, shot.dir)
    }
    // Match a wall hit to its own fitting. Launch shards on the struck
    // side so they never start inside the wall or in the adjacent room.
    const row = this.walls.get(hit)
    if (row) {
      const vertical = hit.w < hit.h
      const side = Math.sign(vertical ? x - hit.x : y - hit.y)
      for (const lamp of row) {
        if (lamp.broken || Math.hypot(lamp.x - shot.x, lamp.y - shot.y) > 0.41) continue
        this.shatter(lamp, shot.dir + Math.PI, vertical ? side : 0, vertical ? 0 : side)
      }
    }
    return this.broken !== before
  }

  shatter(lamp, dir, nx = 0, ny = 0) {
    lamp.broken = true
    this.broken++
    const x = lamp.x + nx * 0.31, y = lamp.y + ny * 0.31
    const position = new Vector3(x, lamp.height, y)
    this.glass.shatter({ position, variant: lamp.kind === 'desk' ? 0 : 1 }, dir, 1)
    this.game.emit('lamp', { x, y }, { height: lamp.height, dir })
  }
}
