import * as T from 'three'
import { batRecovery, dodgePose, pistol, weapons } from './sim.js'
import { handWeapon, rookLongGuns } from './arms.js'
import { separateHat } from './hat.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const store = {}
const loader = new GLTFLoader()
// Bake the palette into vertex colors. Parts on the same skeleton can share
// one draw, while the original Blender files stay completely editable.
const surface = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: T.DoubleSide })
function tinted(mesh, palette) {
  const geom = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
  const count = geom.attributes.position.count,
    colors = new Float32Array(count * 3)
  const tint = palette?.[mesh.material.name]
  const color = tint ? new T.Color(tint) : mesh.material.color
  for (let i = 0; i < count; i++) color.toArray(colors, i * 3)
  geom.setAttribute('color', new T.BufferAttribute(colors, 3))
  return geom
}
function optimize(gltf, palette) {
  const groups = new Map(),
    remove = new Set()
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return
    o.castShadow = true
    o.receiveShadow = true
    if (!o.isSkinnedMesh) return
    const key = o.parent
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(o)
  })
  for (const siblings of groups.values()) {
    const [first, ...others] = siblings
    const geo = mergeGeometries(siblings.map((mesh) => tinted(mesh, palette)))
    if (!geo) continue
    separateHat(geo, first.skeleton, surface)
    first.geometry = geo
    first.material = surface
    first.frustumCulled = false
    for (const obj of others) remove.add(obj)
  }
  for (const obj of remove) obj.removeFromParent()
}
// Reuse the original skeletons and animations, including detachable hats.
const costumes = {
  Bruno: ['Vince', { 'Petrol worsted': 0x34375c, 'Satin peak': 0x191c3c,
    'Silk • vermilion': 0x314988, 'Chalk stripe': 0x9794ad }],
  Rook: ['Slug', { 'Jet felt': 0x58221b, 'Silk • vermilion': 0xffbc56,
    'Oatmeal gabardine': 0xa54323, 'Turned collar': 0x63251b }],
}
export async function loadModels(paths) {
  await Promise.all(
    Object.entries(paths).map(async ([file, url]) => {
      const name = file.split('/').pop().split('.')[0]
      const asset = url instanceof ArrayBuffer ? await loader.parseAsync(url, '') : await loader.loadAsync(url)
      if (costumes[name]) {
        const [alias, palette] = costumes[name]
        const variant = { scene: clone(asset.scene), animations: asset.animations }
        optimize(variant, palette)
        if (alias === 'Vince') {
          // Only change the bowler felt. The original shares its dye with hair and eyes.
          const colors = variant.scene.getObjectByName('LooseHat').geometry.attributes.color
          const ivory = new T.Color(0xffe9c1)
          for (let i = 0; i < colors.count; i++) {
            if (colors.getZ(i) < 0.025) colors.setXYZ(i, ivory.r, ivory.g, ivory.b)
          }
        }
        store[alias] = variant
      }
      optimize(asset)
      store[name] = asset
    }),
  )
}
export function model(name) {
  return clone(store[name].scene)
}
export function equipment(name) {
  const g = new T.Group()
  if (name === 'Bat' || name === 'Revolver') {
    g.add(handWeapon(name))
    return g
  }
  for (const part of name === 'Twins' ? ['Pearl', 'Onyx'] : [name]) {
    const m = model(part)
    m.rotation.y = -Math.PI / 2
    if (name === 'Twins') m.position.x = part === 'Pearl' ? -pistol.offset : pistol.offset
    m.scale.setScalar(0.89)
    g.add(m)
  }
  return g
}
const tmp = new T.Vector3(),
  tmp2 = new T.Vector3(),
  q = new T.Quaternion(),
  rot = new T.Quaternion()
function pointJoint(bone, next, goal) {
  if (!bone || !next) return
  const origin = bone.getWorldPosition(tmp)
  const axis = next.getWorldPosition(tmp2).sub(origin).normalize()
  q.setFromUnitVectors(axis, goal.sub(origin).normalize())
  // Convert the world-space aiming rotation into parent-local bone space.
  bone.parent.getWorldQuaternion(rot)
  q.multiply(rot).premultiply(rot.invert())
  bone.quaternion.premultiply(q)
  bone.updateWorldMatrix(false, true)
}
// Rook's gloves are modelled around the pistol sockets. Place the centre of
// the curled fingers on each handle, then convert back to the socket frame.
// Weapon space is +Z forward, +Y up. The exported pistols point along +X.
function gloveTarget(x, y, z, pitch = 0, roll = 0, yaw = 0) {
  const target = new T.Object3D()
  target.rotation.set(pitch, yaw, roll, 'ZXY')
  target.position.set(0, 0.03, 0.033).applyQuaternion(target.quaternion)
  target.position.add(new T.Vector3(x, y, z))
  target.rotateY(-Math.PI / 2)
  return target
}

function rookGrips(gun, weapon) {
  if (gun === 'Twins') return weapon.children
  let right, left
  if (gun === 'Bat') {
    right = gloveTarget(0, 0, 0.068, Math.PI / 2, 2.2)
    left = gloveTarget(0, 0, -0.041, Math.PI / 2, -2.2)
  } else if (gun === 'Revolver') {
    right = gloveTarget(0, -0.035, -0.03)
    left = gloveTarget(0.065, -0.062, -0.025, -0.28, 0.45, -0.68)
  } else {
    const { trigger, support } = rookLongGuns[gun]
    right = gloveTarget(...trigger)
    left = gloveTarget(...support, -0.98, 1.15)
  }
  weapon.add(right, left)
  return [right, left]
}

function armTarget(arm, forearm, hand, grip) {
  const socket = hand.children[0]
  const orientation = grip.getWorldQuaternion(new T.Quaternion())
    .multiply(rot.copy(socket.quaternion).invert())
  const scale = hand.getWorldScale(tmp).x
  const wrist = grip.getWorldPosition(new T.Vector3())
    .addScaledVector(tmp.copy(socket.position).applyQuaternion(orientation), -scale)
  const shoulder = arm.getWorldPosition(new T.Vector3())
  const upper = forearm.position.length() * scale
  const lower = hand.position.length() * scale
  return { arm, forearm, hand, shoulder, wrist, orientation, upper, lower }
}

// Vaults and bat swings can overextend one arm or fold the other too far.
// Move the weapon and both wrists together, rechecking the first arm if needed.
function keepInReach(weapon, arms) {
  const shift = new T.Vector3()
  for (let pass = 0; pass < 8; pass++) {
    let moved = false
    for (const { shoulder, wrist, upper, lower } of arms) {
      const delta = tmp.subVectors(shoulder, wrist).sub(shift)
      const length = delta.length()
      const reach = T.MathUtils.clamp(length, Math.abs(upper - lower) + 0.005, upper + lower - 0.005)
      if (Math.abs(length - reach) < 1e-5) continue
      shift.add(delta.setLength(length - reach))
      moved = true
    }
    if (!moved) break
  }
  if (!shift.lengthSq()) return
  for (const { wrist } of arms) wrist.add(shift)
  weapon.position.copy(weapon.parent.worldToLocal(weapon.getWorldPosition(tmp).add(shift)))
}

// Solve both arm segments back from the wrist to the shoulder.
function aimGrip({ arm, forearm, hand, shoulder, wrist, orientation, upper, lower }, elbow) {
  const axis = tmp.subVectors(wrist, shoulder)
  const length = T.MathUtils.clamp(axis.length(), Math.abs(upper - lower) + 1e-5, upper + lower)
  const along = (upper * upper - lower * lower + length * length) / (2 * length)
  axis.normalize()
  elbow.sub(shoulder).projectOnPlane(axis).setLength(Math.sqrt(Math.max(0, upper * upper - along * along)))
  elbow.add(shoulder).addScaledVector(axis, along)
  pointJoint(arm, forearm, elbow)
  pointJoint(forearm, hand, wrist)
  hand.quaternion.copy(forearm.getWorldQuaternion(rot).invert()).multiply(orientation)
}

// The upper panel follows the animated stride. The lower panel trails actual
// movement, including strafing and interrupted dodges, in the actor's frame.
function coatMotion(hem) {
  const angle = new T.Vector2()
  const velocity = new T.Vector2()
  const target = new T.Vector2()
  return (actor, yaw, dt) => {
    const { vx = 0, vy = 0 } = actor
    const c = Math.cos(yaw), s = Math.sin(yaw)
    const forward = vx * s + vy * c
    const lateral = vx * c - vy * s
    target.set(T.MathUtils.clamp(forward * 0.047, -0.11, 0.55), T.MathUtils.clamp(lateral * 0.055, -0.38, 0.38))
    // Damped angular spring. Substep in simulation time for slow motion and
    // low frame rates. A zero-time pose must leave both state variables alone.
    const steps = Math.ceil(dt * 120)
    for (let i = 0; i < steps; i++) {
      const h = dt / steps
      velocity.addScaledVector(target, 225 * h).addScaledVector(angle, -225 * h)
      velocity.multiplyScalar(1 / (1 + 18 * h))
      angle.addScaledVector(velocity, h)
    }
    hem.rotation.set(angle.x, 0, angle.y)
  }
}

export function person(name, playing = true) {
  const body = model(name),
    base = new T.Group(),
    pivot = new T.Group(),
    hands = new T.Group()
  base.add(pivot, hands)
  pivot.add(body)
  const bones = {}
  body.traverse((o) => {
    if (o.isBone) bones[o.name.replace(/[^a-zA-Z]/g, '')] = o
    if (playing && o.isMesh && !o.isSkinnedMesh && o.name !== 'LooseHat') o.visible = false
  })
  const swingHem = playing && bones.CoatHem && coatMotion(bones.CoatHem)
  const mix = new T.AnimationMixer(body)
  const actions = store[name].animations
  const idle = mix.clipAction(actions.find((a) => a.name.endsWith('Idle'))).play()
  const run = mix.clipAction(actions.find((a) => a.name.endsWith('Run'))).play()
  run.weight = 0
  idle.time = Math.random() * 2
  let weapon,
    grips,
    twist = 0,
    gun = '',
    walk = 0
  function equip(type) {
    if (weapon) hands.remove(weapon)
    gun = type
    weapon = type ? equipment(type) : null
    if (weapon) hands.add(weapon)
    grips = weapon && name === 'Rook' ? rookGrips(gun, weapon) : null
  }
  function turnShoulders(angle) {
    bones.Hips.rotateY(angle * 0.4)
    bones.Spine.rotateY(angle * 0.6)
    bones.Head.rotateY(-angle)
    twist += angle
  }
  function poseRook(height) {
    base.updateWorldMatrix(true, true)
    const arms = [
      armTarget(bones.ArmR, bones.ForearmR, bones.HandR, grips[0]),
      armTarget(bones.ArmL, bones.ForearmL, bones.HandL, grips[1]),
    ]
    const twins = gun === 'Twins'
    keepInReach(weapon, arms)
    for (const [index, arm] of arms.entries()) {
      const k = index ? 1 : -1
      const elbow = new T.Vector3(k * 0.325, height - (twins ? 0.105 : 0.24), twins ? 0.221 : 0.14)
      aimGrip(arm, hands.localToWorld(elbow))
    }
  }
  function update(a, dt) {
    if (!playing) {
      mix.update(dt)
      return
    }
    if (!a.alive) return
    base.position.set(a.x, 0, a.y)
    base.rotation.y = Math.PI / 2 - (a.swing?.yaw ?? (a.burst ? a.lock : a.yaw))
    if (a.gun !== gun) equip(a.gun)
    walk = T.MathUtils.damp(walk, a.vault ? 0 : Math.min(a.speed / 2.5, 1), 19, dt)
    run.weight = walk
    idle.weight = 1 - walk
    run.timeScale = 0.58 + a.speed * 0.13
    // Undo the grip pose before sampling, even when the mixer is paused.
    if (twist) turnShoulders(-twist)
    mix.update(dt)
    swingHem?.(a, base.rotation.y, dt)
    pivot.rotation.y = 0
    pivot.rotation.x = a.stun ? 0.22 + 0.055 * Math.sin(a.stun * 9) : 0
    pivot.rotation.z = a.stun ? 0.1 * Math.sin(a.stun * 6) : 0
    pivot.position.set(0, 0, 0)
    const pose = a.dodge ? dodgePose(a) : null
    if (pose) {
      const { rise, pitch, roll, x, z } = pose
      pivot.position.set(x, rise, z)
      pivot.rotation.x = pitch
      pivot.rotation.z = roll
    }
    if (!weapon) return
    if (pose?.hands) {
      const { x, rise, z } = pose.hands
      hands.position.set(x, rise, z)
      hands.quaternion.identity()
    } else {
      hands.position.copy(pivot.position)
      hands.quaternion.copy(pivot.quaternion)
    }
    const twins = gun === 'Twins'
    // Pull the arms in and lower the prop while the reload ring fills.
    const reload = a.reload && !a.stun ? Math.sin((Math.PI * a.reload) / weapons[gun].reload) : 0
    const height = (a.stun ? 0.93 : 1.225) - reload * 0.21 + 0.02 * Math.sin(run.time * 19) * walk
    if (gun === 'Bat') {
      // Cock the bat over the right shoulder, sweep through centre on contact, then recover.
      const swing = a.swing
      let turn = -0.77, lift = a.stun ? -0.5 : 0.53
      if (swing) {
        const t = swing.time
        const wind = T.MathUtils.smoothstep(t, -swing.windup, -0.06)
        const sweep = T.MathUtils.smoothstep(t, -0.06, 0.085)
        const recover = T.MathUtils.smoothstep(t, 0.09, batRecovery)
        turn += (-0.96 * wind + 3.22 * sweep) * (1 - recover)
        lift += (0.39 * wind - 1.04 * sweep) * (1 - recover)
        pivot.rotation.y = turn * 0.23
      }
      weapon.position.set(
        (grips ? 0.12 : 0.22) * Math.sin(turn),
        height + lift * 0.11,
        (grips ? 0.24 : 0.36) + 0.14 * Math.cos(turn),
      )
      weapon.rotation.set(-lift, turn, 0, 'YXZ')
      if (grips) return poseRook(height)
      base.updateWorldMatrix(true, true)
      for (const s of ['L', 'R']) {
        const k = s === 'R' ? -1 : 1
        const elbow = hands.localToWorld(new T.Vector3(0.29 * k + weapon.position.x * 0.55, height - 0.16, 0.21))
        const grip = weapon.localToWorld(new T.Vector3(0, 0, -k * 0.065))
        pointJoint(bones['Arm' + s], bones['Forearm' + s], elbow)
        pointJoint(bones['Forearm' + s], bones['Hand' + s], grip)
      }
      return
    }
    const back = twins ? 0 : a.flash * 1.8 + reload * 0.14
    weapon.position.set(twins ? 0 : -0.122, height, pistol.grip - back)
    if (twins) {
      for (const hand of weapon.children) {
        const kick = Math.sign(hand.position.x) === a.side ? a.flash : 0
        hand.position.z = -kick * 1.8
        hand.rotation.x = -kick * 1.45
      }
    } else weapon.rotation.x = -a.flash * 1.45 + reload * 0.57
    if (grips) {
      const longGun = rookLongGuns[gun]
      if (longGun) {
        // Lead with the left shoulder and seat the stock against the right.
        turnShoulders(-0.76)
        weapon.position.set(longGun.x, height, longGun.z - back * 0.25)
      } else if (gun === 'Revolver') turnShoulders(-0.26)
      return poseRook(height)
    }
    base.updateWorldMatrix(true, true)
    for (const s of ['L', 'R']) {
      const k = s === 'R' ? -1 : 1
      const elbow = hands.localToWorld(new T.Vector3(k * (twins ? 0.325 : 0.263), height - 0.105, 0.221))
      const recoil = twins && k === a.side ? a.flash * 1.8 : back
      const grip = hands.localToWorld(
        new T.Vector3(
          twins ? pistol.offset * k : k === -1 ? -0.122 : 0.008,
          height - (k === 1 ? 0.1 * reload : 0),
          0.53 - recoil + (!twins && k === 1 && gun !== 'Revolver' ? 0.185 : 0),
        ),
      )
      pointJoint(bones['Arm' + s], bones['Forearm' + s], elbow)
      pointJoint(bones['Forearm' + s], bones['Hand' + s], grip)
    }
  }
  function release(a) {
    // Pose once at the last simulation position, including offscreen deaths.
    update({ ...a, alive: true }, 0)
    if (weapon) weapon.visible = false
    base.updateMatrixWorld(true)
  }
  return { base, body, bones, hands, update, release }
}
