import * as T from 'three'
import { dodgePose, pistol, weapons } from './sim.js'
import { separateHat } from './hat.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const store = {}
const loader = new GLTFLoader()
// Bake the palette into vertex colors. Parts on the same skeleton can share
// one draw, while the original Blender files stay completely editable.
const surface = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: T.DoubleSide })
function tinted(mesh) {
  const geom = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone()
  const count = geom.attributes.position.count,
    colors = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) mesh.material.color.toArray(colors, i * 3)
  geom.setAttribute('color', new T.BufferAttribute(colors, 3))
  return geom
}
function optimize(gltf) {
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
    const geo = mergeGeometries(siblings.map(tinted))
    if (!geo) continue
    separateHat(geo, first.skeleton, surface)
    first.geometry = geo
    first.material = surface
    first.frustumCulled = false
    for (const obj of others) remove.add(obj)
  }
  for (const obj of remove) obj.removeFromParent()
}
export async function loadModels(paths) {
  await Promise.all(
    Object.entries(paths).map(async ([file, url]) => {
      const name = file.split('/').pop().split('.')[0]
      const asset = url instanceof ArrayBuffer ? await loader.parseAsync(url, '') : await loader.loadAsync(url)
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
  const mix = new T.AnimationMixer(body)
  const actions = store[name].animations
  const idle = mix.clipAction(actions.find((a) => a.name.endsWith('Idle'))).play()
  const run = mix.clipAction(actions.find((a) => a.name.endsWith('Run'))).play()
  run.weight = 0
  idle.time = Math.random() * 2
  let weapon,
    gun = '',
    walk = 0
  function equip(type) {
    if (weapon) hands.remove(weapon)
    gun = type
    weapon = type ? equipment(type) : null
    if (weapon) hands.add(weapon)
  }
  function update(a, dt) {
    if (!playing) {
      mix.update(dt)
      return
    }
    if (!a.alive) return
    base.position.set(a.x, 0, a.y)
    base.rotation.y = Math.PI / 2 - (a.burst ? a.lock : a.yaw)
    if (a.gun !== gun) equip(a.gun)
    walk = T.MathUtils.damp(walk, a.vault ? 0 : Math.min(a.speed / 2.5, 1), 19, dt)
    run.weight = walk
    idle.weight = 1 - walk
    run.timeScale = 0.58 + a.speed * 0.13
    mix.update(dt)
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
    const back = twins ? 0 : a.flash * 1.8 + reload * 0.14
    weapon.position.set(twins ? 0 : -0.122, height, pistol.grip - back)
    if (twins) {
      for (const hand of weapon.children) {
        const kick = Math.sign(hand.position.x) === a.side ? a.flash : 0
        hand.position.z = -kick * 1.8
        hand.rotation.x = -kick * 1.45
      }
    } else weapon.rotation.x = -a.flash * 1.45 + reload * 0.57
    base.updateWorldMatrix(true, true)
    for (const s of ['L', 'R']) {
      const k = s === 'R' ? -1 : 1
      const recoil = twins && k === a.side ? a.flash * 1.8 : back
      const elbow = hands.localToWorld(new T.Vector3(k * (twins ? 0.325 : 0.263), height - 0.105, 0.221))
      const grip = hands.localToWorld(
        new T.Vector3(
          twins ? pistol.offset * k : k === -1 ? -0.122 : 0.008,
          height - (k === 1 ? 0.1 * reload : 0),
          0.53 - recoil + (!twins && k === 1 ? 0.185 : 0),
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
