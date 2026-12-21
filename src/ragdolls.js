import R from '@dimforge/rapier3d-compat'
import { Vector3, Quaternion } from 'three'
import { gap, sceneryHeights } from './level.js'
import { thickness } from './doors.js'
import { LooseProps } from './loose.js'
import { STEP } from './sim.js'

export const initPhysics = () => R.init()
const V = Vector3,
  Q = Quaternion
const up = new V(0, 1, 0)
// Rapier packs membership above the 16-bit contact mask. Only the linked
// body parts belong exclusively to this group. Loose props keep all bits.
const bodyGroup = 1
const bodyContacts = (bodyGroup << 16) | 0xffff
const swingContacts = 0xffffffff ^ bodyGroup

function scenery(world, game) {
  const solids = new Map(),
    doors = []
  const box = (x, y, w, h, height) =>
    world.createCollider(
      R.ColliderDesc.cuboid(w / 2, height / 2, h / 2)
        .setTranslation(x, height / 2, y)
        .setFriction(0.8),
    )
  const { left, right, top, bottom } = game.map.bounds
  world.createCollider(
    R.ColliderDesc.cuboid((right - left) / 2 + 2, 0.2, (bottom - top) / 2 + 2)
      .setTranslation((left + right) / 2, -0.2, (top + bottom) / 2)
      .setFriction(0.85),
  )
  for (const r of game.solid) {
    const collider = box(r.x, r.y, r.w, r.h, sceneryHeights[r.kind])
    if (Number.isFinite(r.hp)) solids.set(r.x + ':' + r.y, collider)
    if (r.kind === 'sofa') box(r.x, r.y + r.back * 0.4, r.w, 0.28, 1.02)
  }
  for (const door of game.doors)
    for (const leaf of door.panels) {
      const panel = box(leaf.x, leaf.y, gap / 2, thickness, sceneryHeights.door)
      doors.push({ door, leaf, panel })
    }
  // Check the full width of both closed leaves, including a little clearance
  // on each face. The dynamic query includes sleeping limbs in the doorway.
  const threshold = new R.Cuboid(gap / 2, sceneryHeights.door / 2, thickness / 2 + 0.08)
  const horizontal = new Q()
  const vertical = new Q().setFromAxisAngle(up, Math.PI / 2)
  const isBody = (collider) => collider.collisionGroups() === bodyContacts
  return {
    blocked(door) {
      return !!world.intersectionWithShape(
        { x: door.x, y: sceneryHeights.door / 2, z: door.y },
        door.v ? vertical : horizontal,
        threshold,
        R.QueryFilterFlags.ONLY_DYNAMIC,
        undefined,
        undefined,
        undefined,
        isBody,
      )
    },
    remove(x, y) {
      const key = x + ':' + y
      const c = solids.get(key)
      if (c) world.removeCollider(c, true)
      solids.delete(key)
    },
    sync() {
      for (const item of doors) {
        const { door, leaf, panel } = item
        if (leaf.angle === item.angle) continue
        item.angle = leaf.angle
        // A repositioned static panel can overlap a joint and fire the
        // entire ragdoll across the room. Restore contact only when shut.
        const closed = door.open === 0
        if (item.closed !== closed) {
          panel.setCollisionGroups(closed ? 0xffffffff : swingContacts)
          item.closed = closed
        }
        panel.setTranslation({ x: leaf.x, y: sceneryHeights.door / 2, z: leaf.y })
        panel.setRotation(new Q().setFromAxisAngle(up, -leaf.angle))
      }
    },
  }
}

// Each body starts in an identity frame at its centre of mass. The shape is
// oriented inside that frame so joint angles are relative to the captured pose.
function collapse(world, scene, rig, hit, looseHat) {
  const parts = [],
    bones = rig.bones
  const pos = (name) => bones[name].getWorldPosition(new V())
  const rotation = (bone) => bone.getWorldQuaternion(new Q())
  const forward = new V(Math.cos(hit.dir), 0, Math.sin(hit.dir))
  const sideways = new V(-forward.z, 0, forward.x)
  const momentum = new V(hit.vx, 0, hit.vy).multiplyScalar(0.73).clampLength(0, 4.4)
  // Apply one bounded push to the whole pose. Per-limb velocity still controls the tumble.
  const extra = Math.max(0, Math.min(1.4, (hit.impact ?? 1) - 1))
  // A weapon can tune horizontal speed (m/s) independently of lift and spin.
  momentum.addScaledVector(forward, hit.push ?? 2.15 * extra).clampLength(0, 5.3)
  const spin = (hit.id % 2 ? 1 : -1) * (0.6 + Math.random())
  const lateral = new V(1, 0, 0).applyQuaternion(rotation(bones.Hips))
  const C = R.ColliderDesc
  function body(name, center, shape, mass, kick) {
    const bone = bones[name]
    const v = momentum
      .clone()
      .addScaledVector(forward, kick)
      .addScaledVector(sideways, spin * 0.16 * kick)
    const rb = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(center.x, center.y, center.z)
        .setLinvel(v.x, 0.12 * kick + extra * 1.55, v.z)
        .setAngvel({ x: forward.z * (kick + extra), y: spin, z: -forward.x * (kick + extra) })
        .setLinearDamping(0.48)
        .setAngularDamping(2.1),
    )
    world.createCollider(
      shape.setCollisionGroups(bodyContacts).setMass(mass).setFriction(0.76).setRestitution(0.04),
      rb,
    )
    const part = { name, bone, rb, center, initial: rotation(bone) }
    parts.push(part)
    return part
  }
  function connect(a, b, axis, limits, stiffness = 7, damping = 4) {
    const joint = pos(b.name)
    const pa = joint.clone().sub(a.center),
      pb = joint.sub(b.center)
    const data = axis ? R.JointData.revolute(pa, pb, axis) : R.JointData.spherical(pa, pb)
    const link = world.createImpulseJoint(data, a.rb, b.rb, true)
    link.setContactsEnabled(false)
    if (axis) {
      link.setLimits(...limits)
      if (b.name.startsWith('Forearm')) {
        // Bias toward a relaxed bend, measured from the pose captured at impact.
        link.configureMotorPosition(limits[0] + 0.7, 9, 7)
      } else link.configureMotorVelocity(0, 2)
    } else {
      // Rapier 0.21 exposes spherical joints as GenericImpulseJoint in 3D.
      // Bind its typed motor API to the same native joint handle.
      const ball = new R.SphericalImpulseJoint(world.impulseJoints.raw, world.bodies, link.handle)
      for (const k of [R.JointAxis.AngX, R.JointAxis.AngY, R.JointAxis.AngZ]) {
        // Spherical joints expose per-axis stops only via the raw API in Rapier 0.21.
        if (limits) world.impulseJoints.raw.jointSetLimits(link.handle, k, ...limits)
        ball.configureMotorPosition(k, 0, stiffness, damping)
      }
    }
  }
  const hipPos = pos('Hips'),
    headPos = pos('Head')
  const pelvis = body(
    'Hips',
    hipPos,
    C.roundCuboid(0.15, 0.083, 0.115, 0.034).setRotation(rotation(bones.Hips)),
    12,
    1.25,
  )
  const chest = body(
    'Spine',
    pos('Spine').lerp(headPos, 0.43),
    C.roundCuboid(0.185, 0.19, 0.112, 0.055).setRotation(rotation(bones.Spine)),
    21,
    2.85,
  )
  const head = body(
    'Head',
    headPos.add(new V(0, 0.16, 0).applyQuaternion(rotation(bones.Head))),
    C.ball(0.187),
    5,
    3.1,
  )
  connect(pelvis, chest, lateral, [-0.4, 0.58])
  connect(chest, head, null, [-0.21, 0.21], 115, 18)
  for (const side of ['L', 'R'])
    for (const leg of [true, false]) {
      const top = (leg ? 'Thigh' : 'Arm') + side,
        mid = (leg ? 'Shin' : 'Forearm') + side,
        end = (leg ? 'Foot' : 'Hand') + side
      const a = pos(top),
        b = pos(mid),
        c = pos(end)
      const ab = b.clone().sub(a).normalize(),
        bc = c.clone().sub(b).normalize()
      function limb(name, from, to, direction, radius, mass, kick) {
        const shape = C.capsule(Math.max(0.015, from.distanceTo(to) * 0.5 - radius * 0.74), radius).setRotation(
          new Q().setFromUnitVectors(up, direction),
        )
        return body(name, from.clone().lerp(to, 0.5), shape, mass, kick)
      }
      const upper = limb(top, a, b, ab, leg ? 0.1 : 0.081, leg ? 7 : 3, leg ? 0.76 : 2.2)
      const tip = c.clone().addScaledVector(bc, leg ? 0.05 : 0.096)
      const lower = limb(mid, b, tip, bc, leg ? 0.082 : 0.068, leg ? 4 : 2, leg ? 0.13 : 1.85)
      if (leg) connect(pelvis, upper, null, null, 13)
      else connect(chest, upper, null, [-0.95, 0.95], 13, 9)
      // Fold knees backwards and elbows along the current bend plane.
      const axis = leg ? lateral.clone() : new V().crossVectors(ab, bc)
      if (axis.lengthSq() < 0.001) axis.copy(lateral).negate()
      axis.normalize()
      const bend = Math.atan2(new V().crossVectors(ab, bc).dot(axis), ab.dot(bc))
      connect(upper, lower, axis, [(leg ? -0.06 : 0.04) - bend, (leg ? 2.25 : 2.18) - bend])
    }

  const hat = rig.body.getObjectByName('LooseHat')
  if (looseHat && hat) {
    scene.attach(hat)
    const v = momentum
      .clone()
      .addScaledVector(forward, 2.45)
      .addScaledVector(sideways, spin * 1.35)
    const rb = world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(hat.position.x, hat.position.y + 0.08, hat.position.z)
        .setRotation(hat.quaternion)
        .setLinvel(v.x, 2.9 + extra * 0.45, v.z)
        .setAngvel({ x: 7 * spin, y: 4, z: 3 })
        .setAngularDamping(1.2)
        .setLinearDamping(0.68),
    )
    world.createCollider(C.cylinder(0.096, 0.222).setMass(0.24).setFriction(0.6).setRestitution(0.31), rb)
    parts.push({ rb, hat })
  }
  const q = new Q(),
    offset = new V()
  function sync() {
    // Only translate the root. Keeping each child's authored offset prevents
    // tiny joint solver errors from stretching the skinned mesh.
    for (const part of parts) {
      const { bone, rb, hat } = part
      if (hat) {
        hat.position.copy(rb.translation())
        hat.quaternion.copy(rb.rotation())
        continue
      }
      const parent = bone.parent
      if (bone === bones.Hips) bone.position.copy(parent.worldToLocal(offset.copy(rb.translation())))
      parent.getWorldQuaternion(q).invert()
      bone.quaternion.copy(rb.rotation()).multiply(part.initial).premultiply(q)
      bone.updateMatrixWorld(true)
    }
  }
  return { parts, sync, chest: chest.rb, age: 0, asleep: false, landed: false, stained: false }
}

export class Ragdolls {
  constructor(scene, game) {
    this.scene = scene
    this.world = new R.World({ x: 0, y: -14, z: 0 })
    this.world.timestep = STEP
    this.world.numSolverIterations = 6
    this.environment = scenery(this.world, game)
    this.loose = new LooseProps(this.world, game)
    // Register initial contacts once, before the first shot, so it only wakes nearby props.
    this.environment.sync()
    this.world.step()
    for (const item of this.loose.items) item.rb?.sleep()
    this.game = game
    game.onShotSegment = (x, y, shot, hit) => this.loose.sweep(x, y, shot, hit)
    game.onVaultSegment = (from, player) => this.loose.sweep(from.x, from.y, player)
    game.onDestroy = (prop, dir) => {
      this.environment.remove(prop.x, prop.y)
      this.loose.destroy(prop, dir)
    }
    game.onBlast = (source, reach) => this.loose.blast(source, reach)
    this.bodies = []
    game.doorBlocked = (door) => this.bodies.length > 0 && this.environment.blocked(door)
    this.rest = 0
  }
  add(rig, actor, hit, looseHat = Math.random() < 0.65) {
    rig.release(actor)
    const body = collapse(this.world, this.scene, rig, hit, looseHat)
    this.bodies.push(body)
    return body
  }
  tick(dt, onLand, onStain) {
    if (!this.bodies.length && !this.loose.active) return
    this.environment.sync()
    this.rest += dt
    while (this.rest >= STEP) {
      this.world.step(this.loose.glass.events)
      this.loose.glass.contacts()
      this.loose.stepBalls(STEP)
      this.rest -= STEP
    }
    this.loose.sync(dt)
    for (const body of this.bodies) {
      if (body.asleep && body.parts.every((p) => p.rb.isSleeping())) continue
      if (body.asleep) body.age = 0
      body.age += dt
      body.sync()
      const pos = body.chest.translation()
      if (!body.landed && (pos.y < 0.4 || body.age >= 0.62)) {
        body.landed = true
        onLand?.(pos.x, pos.z)
      }
      if (!body.stained && body.age > 0.55 && pos.y < 0.52) {
        body.stained = true
        onStain?.(pos.x, pos.z)
      }
      if (body.age > 3.2) for (const p of body.parts) p.rb.sleep()
      body.asleep = body.parts.every((p) => p.rb.isSleeping())
    }
  }
  dispose() {
    this.game.doorBlocked = null
    this.game.onDestroy = this.game.onBlast = null
    this.game.onShotSegment = null
    this.game.onVaultSegment = null
    for (const body of this.bodies) for (const p of body.parts) p.hat?.removeFromParent()
    this.loose.glass.events.free()
    this.world.free()
  }
}
