import { ballHeight, ballRadius, tableLayout, strikeBall, stepBall } from './billiards.js'
import { lowFurniture } from './level.js'
import { Fixtures } from './fixtures.js'
import { Lamps } from './lamps.js'
import { Glass } from './glass.js'
import R from '@dimforge/rapier3d-compat'
import { Quaternion, Vector3 } from 'three'

const up = new Vector3(0, 1, 0)
const C = R.ColliderDesc
// Each prop has a small footprint for near misses, separate from its collision shape.
const types = {
  paper: {
    shape: () => C.cuboid(0.195, 0.008, 0.265),
    mass: 0.025,
    radius: 0.42,
    lift: 3.35,
    speed: 2.7,
    light: true,
  },
  bill: {
    shape: () => C.cuboid(0.165, 0.008, 0.079),
    mass: 0.012,
    radius: 0.62,
    lift: 4.1,
    speed: 3.5,
    light: true,
  },
  card: {
    shape: () => C.cuboid(0.095, 0.008, 0.14),
    mass: 0.012,
    radius: 0.49,
    lift: 3.55,
    speed: 2.2,
    light: true,
  },
  ingot: { shape: () => C.cuboid(0.165, 0.067, 0.215), mass: 2, radius: 0.25, lift: 1.55, speed: 1.8 },
  candle: { shape: () => C.cylinder(0.215, 0.103), mass: 0.35, radius: 0.21, lift: 2.8, speed: 2.6 },
  bottle: { shape: () => C.cylinder(0.204, 0.072), mass: 0.45, radius: 0.18, lift: 2.15, speed: 2.3 },
  chip: { shape: () => C.cylinder(0.026, 0.084), mass: 0.028, radius: 0.42, lift: 3.8, speed: 3.65 },
  plate: { shape: () => C.cylinder(0.029, 0.203), mass: 0.22, radius: 0.26, lift: 2.9, speed: 2.45 },
  ball: { shape: () => C.ball(ballRadius), mass: 0.17, radius: 0.19 },
}

export class LooseProps {
  constructor(world, game) {
    this.items = []
    this.balls = []
    this.glass = new Glass(world, game)
    this.lamps = new Lamps(game, this.glass)
    this.shelves = new Map()
    this.game = game
    this.active = false
    const add = (kind, x, y, z, yaw = 0, variant = 0) => {
      const type = types[kind]
      const isBall = kind === 'ball'
      const position = new Vector3(x, y, z),
        rotation = new Quaternion().setFromAxisAngle(up, yaw)
      const rb = world.createRigidBody(
        R.RigidBodyDesc.dynamic()
          .setTranslation(x, y, z)
          .setRotation(rotation)
          .setSleeping(true)
          .enabledTranslations(true, !isBall, true)
          .setGravityScale(isBall ? 0 : type.light ? 0.39 : 1)
          .setLinearDamping(isBall ? 0.12 : type.light ? 1.12 : 0.44)
          .setAngularDamping(type.light ? 1.4 : 0.98)
          .setCcdEnabled(true),
      )
      const collider = world.createCollider(
        type
          .shape()
          .setMass(type.mass)
          .setFriction(isBall ? 0 : type.light ? 0.7 : 0.48)
          .setRestitution(isBall ? 0.94 : type.light ? 0.03 : 0.22),
        rb,
      )
      this.items.push({
        kind,
        variant,
        type,
        rb,
        position,
        rotation,
        sleeping: true,
        lit: kind === 'candle',
        age: 0,
      })
      const item = this.items.at(-1)
      if (kind === 'bottle' || kind === 'plate') this.glass.watch(item, collider)
      return item
    }
    for (const prop of game.solid) {
      const { kind, x, y: z, w } = prop
      if (prop.teller || prop.cart) {
        // Keep the notes on the staff side of the breakable window.
        if (prop.gold) {
          for (let tier = 0; tier < 3; tier++)
            for (let i = 0; i < 4 - tier; i++)
              for (const dz of [-0.235, 0.235])
                add('ingot', x - 0.34 + (i - (3 - tier) / 2) * 0.36, 1.25 + tier * 0.14, z + dz)
        }
        const piles = prop.teller ? [-1.8, 0, 1.8] : prop.gold ? [0.74] : [-0.7, 0, 0.7]
        for (const dx of piles)
          for (let i = 0; i < 8; i++)
            add(
              'bill',
              x + dx,
              lowFurniture[kind] + 0.014 + i * 0.018,
              z + (prop.teller ? -0.22 : 0) + (i - 4) * 0.04,
              i * 0.085 - 0.27,
            )
        continue
      }
      if (prop.plates) {
        const n = Math.max(2, Math.floor(w / 0.72))
        for (let i = 0; i < n; i++) {
          const u = x + w * ((i + 0.5) / n - 0.5)
          for (let j = 0; j < (i % 2 ? 1 : 3); j++) add('plate', u, 1.216 + j * 0.064, z + 0.16, 0, 4)
          add('bottle', u, 1.396, z - 0.22, 0, i % 4)
        }
        continue
      }
      if (prop.poker) {
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 3 + (i % 3); j++)
            add(
              'chip',
              x + (i % 2 ? 1 : -1) * w * 0.3,
              1.02 + j * 0.055,
              z + (i < 2 ? 1 : -1) * prop.h * 0.3,
              0,
              i,
            )
      }
      // Winnings on card tables and desks, shipping slips on freight pallets.
      if (kind === 'rugTable' || kind === 'pallet' || (kind === 'desk' && z < 10)) {
        const u = x + (kind === 'rugTable' ? 0.74 : -0.62)
        const top = lowFurniture[kind]
        for (let i = 0; i < 8; i++)
          add(
            'bill',
            u,
            top + 0.014 + i * 0.018,
            z + (i - 4) * 0.04,
            i * 0.085 - 0.27,
            kind === 'pallet' ? 1 : 0,
          )
      }
      if (kind === 'shelf') {
        // Static bottles share the shelf's cover collider. Keep slots stable across restarts.
        const row = []
        this.shelves.set(prop, row)
        const count = Math.floor(w / 0.41)
        for (let i = 0; i < count; i++) {
          const position = new Vector3(
            x - w / 2 + ((i + 0.5) * w) / count,
            1.835,
            z + (i % 2 ? -0.085 : 0.085),
          )
          const item = {
            kind: 'bottle',
            variant: (i * 3 + Math.floor(i / 3)) % 4,
            position,
            rotation: new Quaternion(),
            sleeping: true,
          }
          this.items.push(item)
          row.push(item)
        }
      }
      if (kind === 'desk') {
        for (let i = 0; i < 4; i++) add('paper', x + i * 0.058, 1.216 + i * 0.018, z, i * 0.23)
        add('candle', x - w * 0.36, 1.406, z)
      } else if (kind === 'rugTable') {
        add('bottle', x - 0.66, 1.198, z + 0.12)
        for (let i = 0; i < 6; i++) add('card', x + 0.46 * Math.cos(i), 1.004, z + 0.39 * Math.sin(i), i)
        add('candle', x, 1.208, z)
      } else if (kind === 'bar') {
        const count = Math.max(1, Math.round(w * (game.map.civilians ? 2.55 : 1.36)))
        for (let i = 0; i < count; i++)
          add(
            'bottle',
            x + w * (((i + 0.5) / count) * 0.84 - 0.36),
            1.396,
            z + Math.cos(i * 7) * 0.29,
            0,
            i % 4,
          )
        add('candle', x - w * 0.43, 1.406, z)
      } else if (kind === 'pool') {
        const spots = [
          [0.49, 0.2],
          [0.4, 0.46],
          [0.77, -0.05],
          [-1, -0.4],
          [-0.46, 0.27],
        ]
        const table = tableLayout(prop)
        spots.forEach(([u, v], i) => {
          const ball = add('ball', x + u, ballHeight, z + v, 0, i)
          ball.table = table
          this.balls.push(ball)
        })
      }
    }
    // Sweeps and rigid-body sync only need the loose tabletop items.
    this.tabletop = this.items.filter((item) => item.rb)
    this.candles = this.tabletop.filter((item) => item.lit)
    this.fixtures = new Fixtures(world, game)
    this.items.push(...this.fixtures.items)
  }
  sweep(x, y, motion, hit) {
    const dx = motion.x - x,
      dy = motion.y - y,
      lengthSq = dx * dx + dy * dy
    if (!lengthSq) return
    // A dive brushes a wider strip of the tabletop, once per item per vault.
    const vault = motion.vault
    if (!vault) {
      if (this.lamps.strike(x, y, motion, hit)) this.active = true
      this.fixtures.strike(x, y, motion, hit)
      if (this.fixtures.moving.size) this.active = true
    }
    const power = motion.impact ?? 1
    const volley = vault ?? motion.volley ?? motion.id ?? motion
    const dir = vault ? motion.dodgeDir : motion.dir
    const forwardX = Math.cos(dir),
      forwardY = Math.sin(dir)
    const row = this.shelves.get(hit)
    if (row?.length) {
      const index = Math.floor(((motion.x - hit.x + hit.w / 2) * row.length) / hit.w)
      const bottle = row[Math.max(0, Math.min(row.length - 1, index))]
      this.glass.shatter(bottle, dir + Math.PI, power)
      this.active = true
    }
    let sound
    for (const item of this.tabletop) {
      const { position: p, type, rb } = item
      if (!rb || item.broken || item.pocket || item.volley === volley || p.y < 0.84 || p.y > 1.95) continue
      const u = p.x - x,
        v = p.z - y
      if (Math.abs(u) > Math.abs(dx) + 0.8 || Math.abs(v) > Math.abs(dy) + 0.8) continue
      const t = Math.max(0, Math.min(1, (u * dx + v * dy) / lengthSq))
      const distance = Math.hypot(u - t * dx, v - t * dy)
      const reach = vault ? 0.35 + type.radius * 0.5 : type.radius + 0.075 * (power - 1)
      if (distance > reach || !this.game.clear({ x, y }, { x: p.x, y: p.z })) continue
      // Don't call an approaching shot a graze before it reaches the bottle.
      if (!vault && item.kind === 'bottle' && distance > 0.135 && t === 1 && !hit) continue
      item.volley = volley
      item.age = 0
      this.active = true
      if (!vault && ((item.kind === 'bottle' && distance <= 0.135) || item.kind === 'plate')) {
        this.glass.shatter(item, dir, power)
        continue
      }
      const random = () => Math.random() * 2 - 1
      const strength = (1 + 0.45 * (power - 1)) * (1 - (0.32 * distance) / reach)
      if (item.table) {
        const offset = (v * forwardX - u * forwardY) / reach
        strikeBall(item, forwardX, forwardY, offset, strength)
        sound = item
        continue
      }
      const side = random() * (type.light ? 3.4 : 1.1)
      const speed = type.speed * strength
      rb.setLinvel(
        {
          x: forwardX * speed - forwardY * side,
          y: type.lift * strength * (1 + 0.22 * random()),
          z: forwardY * speed + forwardX * side,
        },
        true,
      )
      rb.setAngvel(
        { x: forwardY * 8 + random() * 5, y: random() * 11, z: -forwardX * 8 + random() * 5 },
        true,
      )
      if (!sound || !type.light) sound = item
    }
    if (sound && (this.lastSound === undefined || this.game.time - this.lastSound > 0.065)) {
      this.game.emit(sound.table ? 'billiard' : sound.type.light ? 'rustle' : 'clink', {
        x: sound.position.x,
        y: sound.position.z,
      })
      this.lastSound = this.game.time
    }
  }
  destroy(prop, dir) {
    const bottles = this.shelves.get(prop)
    if (!bottles) return
    for (const item of bottles) this.glass.shatter(item, dir, 1)
    this.active = true
  }
  blast(source, reach) {
    for (const item of this.tabletop) {
      if (!item.rb || item.broken || item.table) continue
      const { x, z } = item.position
      const dx = x - source.x,
        dy = z - source.y
      const d = Math.hypot(dx, dy)
      if (d > reach || !this.game.clear(source, { x, y: z })) continue
      this.active = true
      if (item.kind === 'bottle' || item.kind === 'plate') this.glass.shatter(item, Math.atan2(dy, dx), 2)
      else {
        const force = (8 - d) / Math.max(d, 0.25)
        item.rb.setLinvel({ x: dx * force, y: 4.5, z: dy * force }, true)
        item.rb.setAngvel({ x: dy * 8, y: 7, z: -dx * 8 }, true)
      }
    }
  }
  stepBalls(dt) {
    for (const ball of this.balls) stepBall(ball, dt, this.game)
  }
  sync(dt) {
    const moving = this.fixtures.sync(dt)
    this.active = this.glass.sync(dt) || moving
    for (const item of this.tabletop) {
      const { rb, position, rotation } = item
      if (item.table) {
        if (!item.pocketed && (!item.sleeping || !rb.isSleeping())) this.active = true
        continue
      }
      if (!rb || item.broken || (item.sleeping && rb.isSleeping())) continue
      position.copy(rb.translation())
      rotation.copy(rb.rotation())
      if (item.lit && 1 - 2 * (rotation.x ** 2 + rotation.z ** 2) < 0.7) item.lit = false
      item.age += dt
      if (item.age > 4 && Math.abs(rb.linvel().y) < 0.12 && position.y < 1.7) rb.sleep()
      item.sleeping = rb.isSleeping()
      if (item.sleeping) item.age = 0
      else this.active = true
      item.dirty = true
    }
  }
}
