import R from '@dimforge/rapier3d-compat'
import { Vector3, Quaternion } from 'three'

// Fixed slots keep the instanced meshes reusable across retries. Only detached
// stones and coins need bodies, and they stop simulating once they settle.
export class Fixtures {
  constructor(world, game) {
    this.world = world
    this.game = game
    this.items = []
    this.columns = new Map()
    this.pianos = new Map()
    this.bells = []
    this.moving = new Set()
    const add = (kind, x, y, z) => {
      const item = {
        kind, variant: 0, position: new Vector3(x, y, z), rotation: new Quaternion(), sleeping: true,
      }
      this.items.push(item)
      return item
    }
    for (const prop of game.solid) {
      const { x, y: z } = prop
      if (prop.kind === 'column') {
        const rim = []
        for (let i = -2; i <= 2; i++)
          for (let j = -2; j <= 2; j++)
            if (Math.max(Math.abs(i), Math.abs(j)) === 2)
              rim.push(add('stone', x + i * 0.17, 1.8, z + j * 0.17))
        this.columns.set(prop, rim)
      }
      if (prop.kind === 'piano') {
        const keys = []
        for (let i = 0; i < 15; i++)
          keys.push(add('key', x + (i - 7) * 0.116, 1.09, z + prop.h / 2 + 0.135))
        this.pianos.set(prop, keys)
      }
      if (prop.kind === 'desk' && !prop.plates && prop.y > 10) {
        const bell = add('bell', x + 0.86, 1.19, z + 0.16)
        bell.rings = 0
        bell.coins = []
        this.bells.push(bell)
        for (let i = 0; i < 23; i++) {
          const coin = add('coin', 0, 0, 0)
          coin.hidden = true
          bell.coins.push(coin)
        }
      }
    }
  }
  launch(item, dir, speed, lift) {
    const { x, y, z } = item.position
    const stone = item.kind === 'stone'
    const rb = this.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(x, y, z)
        .setLinvel(Math.cos(dir) * speed, lift, Math.sin(dir) * speed)
        .setAngvel({ x: 9, y: Math.random() * 18 - 9, z: Math.sin(dir) * 17 })
        .setCcdEnabled(true)
        .setAngularDamping(1.7)
        .setLinearDamping(0.63),
    )
    const shape = stone ? R.ColliderDesc.cuboid(0.084, 0.09, 0.084) : R.ColliderDesc.cylinder(0.018, 0.079)
    this.world.createCollider(
      shape.setActiveCollisionTypes(R.ActiveCollisionTypes.DYNAMIC_FIXED)
        .setRestitution(stone ? 0.23 : 0.52).setFriction(0.64), rb,
    )
    item.body = rb
    item.age = 0
    item.hidden = false
    this.moving.add(item)
  }
  strike(x, y, shot, hit) {
    const volley = shot.volley ?? shot.id ?? shot
    const rim = this.columns.get(hit)
    if (rim) {
      // Knock out only facing stones. Repeated shots cannot pluck the back off a pillar.
      const distance = (tile) => Math.hypot(tile.position.x - shot.x, tile.position.z - shot.y)
      const nearby = rim.filter((tile) => distance(tile) < 0.34)
      nearby.sort((a, b) => distance(a) - distance(b))
      for (const tile of nearby.slice(0, shot.impact >= 2 ? 2 : 1)) {
        rim.splice(rim.indexOf(tile), 1)
        const dir = Math.atan2(tile.position.z - hit.y, tile.position.x - hit.x)
        // Start outside the solid core so Rapier doesn't have to resolve an overlap.
        tile.position.x += Math.cos(dir) * 0.23
        tile.position.z += Math.sin(dir) * 0.23
        this.launch(tile, dir + Math.random() - 0.5, 1.7 + Math.random() * 2, 1.5 + Math.random() * 2)
      }
    }
    const keys = this.pianos.get(hit)
    if (keys) {
      const index = Math.max(0, Math.min(14, Math.round((shot.x - hit.x) / 0.116) + 7))
      const key = keys[index]
      if (key.volley !== volley) {
        key.volley = volley
        key.age = 0
        this.moving.add(key)
        this.game.emit('piano', shot, { note: index })
      }
    }
    const dx = shot.x - x, dy = shot.y - y
    for (const bell of this.bells) {
      if (bell.volley === volley) continue
      const p = bell.position
      const t = Math.min(1, Math.max(0, ((p.x - x) * dx + (p.z - y) * dy) / (dx * dx + dy * dy)))
      if (Math.hypot(x + dx * t - p.x, y + dy * t - p.z) > 0.22) continue
      bell.volley = volley
      bell.age = 0
      this.moving.add(bell)
      const jackpot = ++bell.rings === 3
      this.game.emit('bell', { x: p.x, y: p.z }, { jackpot })
      if (!jackpot) continue
      for (const [i, coin] of bell.coins.entries()) {
        coin.position.set(p.x, 1.54, p.z)
        this.launch(coin, i * 2.4, 1 + Math.random() * 3.5, 2 + Math.random() * 4)
      }
    }
  }
  sync(dt) {
    for (const item of this.moving) {
      item.dirty = true
      item.age += dt
      const rb = item.body
      if (rb) {
        item.position.copy(rb.translation())
        item.rotation.copy(rb.rotation())
        if (rb.isSleeping() || item.age >= 4) {
          this.world.removeRigidBody(rb)
          item.body = null
          this.moving.delete(item)
        }
      } else {
        const key = item.kind === 'key'
        const t = Math.min(1, item.age / (key ? 0.32 : 0.48))
        item.position.y = (key ? 1.09 : 1.19) - (1 - t) * 0.055
        item.rotation.z = key ? 0 : 0.32 * Math.sin(t * 30) * (1 - t)
        if (t === 1) this.moving.delete(item)
      }
    }
    return this.moving.size > 0
  }
}
