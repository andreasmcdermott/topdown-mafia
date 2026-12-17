import R from '@dimforge/rapier3d-compat'
import { Quaternion, Vector3 } from 'three'

// Keep a rolling pool of debris poses. Only pieces still in flight need a physics body.
export const MAX_SHARDS = 240
const pieces = 15

export class Glass {
  constructor(world, game) {
    this.world = world
    this.game = game
    this.shards = []
    this.next = 0
    this.bottles = new Map()
    this.events = new R.EventQueue(true)
    this.lastSound = -Infinity
  }
  watch(item, collider) {
    collider.setActiveEvents(R.ActiveEvents.CONTACT_FORCE_EVENTS)
    collider.setContactForceEventThreshold(110)
    this.bottles.set(collider.handle, item)
  }
  contacts() {
    this.events.drainContactForceEvents((event) => {
      for (const handle of [event.collider1(), event.collider2()]) {
        const item = this.bottles.get(handle)
        if (item && !item.broken) this.shatter(item)
      }
    })
  }
  shatter(item, dir = 0, power = 0) {
    if (item.broken) return
    item.broken = item.dirty = true
    if (item.rb) {
      item.position.copy(item.rb.translation())
      item.rb.setEnabled(false)
    }
    const { x, y, z } = item.position
    if (this.game.time - this.lastSound > 0.055) {
      this.game.emit('glass', { x, y: z })
      this.lastSound = this.game.time
    }
    for (let i = 0; i < pieces; i++) {
      const slot = this.next++ % MAX_SHARDS
      const shard = (this.shards[slot] ??= { position: new Vector3(), rotation: new Quaternion() })
      if (shard.rb) this.world.removeRigidBody(shard.rb)
      const a = ((i + Math.random()) * Math.PI * 2) / pieces
      const speed = 1.1 + Math.random() * 2.75
      const push = power * (0.6 + Math.random() * 0.85)
      const size = 0.065 + Math.random() * 0.1
      const height = Math.max(0.06, y + (Math.random() - 0.5) * Math.min(0.29, y))
      const rb = this.world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(x, height, z)
          .setLinvel(
            Math.cos(a) * speed + Math.cos(dir) * push,
            0.8 + Math.random() * 3.45,
            Math.sin(a) * speed + Math.sin(dir) * push,
          )
          .setAngvel({ x: Math.sin(a) * 19, y: Math.random() * 16, z: Math.cos(a) * 19 })
          .setLinearDamping(0.72)
          .setAngularDamping(1.8)
          .setCcdEnabled(true),
      )
      // Tiny chips bounce off scenery without colliding with one another.
      this.world.createCollider(
        R.ColliderDesc.cuboid(size * 0.45, 0.014, size * 0.24)
          .setActiveCollisionTypes(R.ActiveCollisionTypes.DYNAMIC_FIXED)
          .setMass(0.002)
          .setRestitution(0.34)
          .setFriction(0.55),
        rb,
      )
      Object.assign(shard, { rb, size, age: 0, variant: item.variant, glint: i % 4 === 0 })
    }
  }
  sync(dt) {
    let active = false
    for (const s of this.shards) {
      if (!s.rb) continue
      s.position.copy(s.rb.translation())
      s.rotation.copy(s.rb.rotation())
      s.dirty = true
      s.age += dt
      if (s.rb.isSleeping() || (s.age > 2.5 && Math.abs(s.rb.linvel().y) < 0.1)) {
        this.world.removeRigidBody(s.rb)
        s.rb = null
      } else active = true
    }
    return active
  }
}
