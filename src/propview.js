import * as T from 'three'
import { ballRadius } from './billiards.js'
import { MAX_SHARDS } from './glass.js'
import { builder } from './geometry.js'

const glass = [0x2e6c54, 0xa74f27, 0x52223a, 0x275b5e]
const felt = [0xffbf35, 0xeb5836, 0x291f25, 0xfaf0d2, 0x96b7d9]
function shape(kind, variant) {
  const b = builder()
  const brass = 0xdca65a
  if (kind === 'stone') {
    b.box(0, 0, 0, 0.169, 0.169, 0.18, 0x59545a)
    b.box(0, 0, 0.076, 0.164, 0.164, 0.035, 0x965b32)
  } else if (kind === 'key') {
    b.box(0, 0, 0, 0.107, 0.275, 0.061, 0xffefd2)
  } else if (kind === 'bell') {
    b.tube(0, 0, 0.033, 0.212, 0.065, 0x21151d)
    b.tube(0, 0, 0.075, 0.189, 0.038, brass, 'gold')
    b.piece('orb', 0, 0, 0.095, 0.18, 0.18, 0.145, 0xffbf46, 'gold')
    b.tube(0, 0, 0.243, 0.027, 0.09, 0x693c27)
    b.tube(0, 0, 0.296, 0.074, 0.037, 0xffffbb, 'glow')
  } else if (kind === 'chip') {
    b.tube(0,0,0,0.084,0.048,[0xbb3034,0x2a6982,0x202537,0x29804d][variant])
    for (let i=0;i<3;i++) b.box(0,0,0,0.169,0.026,0.05,0xffefd2,'wood',i*Math.PI/3)
    for (const side of [-1,1]) b.tube(0,0,side*0.026,0.055,0.006,0xffd080)
  } else if (kind === 'plate') {
    b.tube(0,0,0,0.206,0.05,0xfff8e7)
    b.tube(0,0,0.024,0.184,0.009,0x24567e)
    b.tube(0,0,0.029,0.166,0.008,0xffefd2)
  } else if (kind === 'coin') {
    b.tube(0, 0, 0, 0.08, 0.036, 0xffb72f, 'gold')
    for (const side of [-1, 1]) b.tube(0, 0, 0.019 * side, 0.054, 0.004, 0xffec85, 'glow')
  } else if (kind === 'candle') {
    b.tube(0, 0, -0.19, 0.13, 0.05, brass, 'gold')
    b.tube(0, 0, -0.115, 0.048, 0.14, brass, 'gold')
    b.tube(0, 0, -0.048, 0.1, 0.044, brass, 'gold')
    b.tube(0, 0, 0.082, 0.072, 0.228, 0xffedb6)
    b.tube(0, 0, 0.2, 0.012, 0.037, 0x301517)
    b.piece('vase', 0, 0, 0.263, 0.049, 0.049, 0.144, 0xffc85b, 'glow', 0, Math.PI)
    b.ball(0, 0, 0.247, 0.039, 0xfff9cc, 'glow')
  } else if (kind === 'bottle') {
    const c = glass[variant]
    b.tube(0, 0, -0.064, 0.071, 0.28, c)
    b.tube(0, 0, 0.107, 0.032, 0.15, c)
    b.tube(0, 0, -0.044, 0.075, 0.094, 0xe5c894)
    b.tube(0, 0, 0.186, 0.036, 0.044, brass, 'gold')
  } else if (kind === 'ball') {
    b.ball(0, 0, 0, ballRadius, felt[variant])
    // Contrasting spots make rolling visible from the overhead camera.
    for (const side of [-1, 1]) {
      b.tube(0, 0, side * 0.071, 0.029, 0.007, variant === 3 ? 0xbf3030 : 0xfff3d2)
      if (variant !== 3) b.tube(0, 0, side * 0.075, 0.011, 0.005, 0x211821)
    }
  } else if (kind === 'ingot') {
    b.box(0, 0, -0.013, 0.33, 0.43, 0.108, 0xd68724, 'gold')
    b.box(0, 0, 0.054, 0.304, 0.406, 0.026, 0xffd463, 'gold')
    b.box(0, 0, 0.068, 0.085, 0.085, 0.004, 0xac6515, 'gold', Math.PI / 4)
  } else if (kind === 'bill') {
    b.box(0, 0, 0, 0.33, 0.158, 0.011, variant ? 0xffeec6 : 0xd7e5a8)
    for (const side of [-1, 1]) {
      if (variant) {
        b.box(-0.092, 0, 0.006 * side, 0.086, 0.113, 0.002, 0xab422c)
        b.box(0.05, 0.022, 0.006 * side, 0.14, 0.016, 0.002, 0x735747)
        continue
      }
      b.box(0, 0, 0.006 * side, 0.29, 0.12, 0.001, 0x38735a)
      b.box(0, 0, 0.007 * side, 0.094, 0.093, 0.001, 0xd8d58e, 'wood', Math.PI / 4)
    }
  } else if (kind === 'paper') {
    b.box(0, 0, 0, 0.39, 0.53, 0.012, 0xf4dfae)
    b.box(0, -0.15, 0.0065, 0.21, 0.033, 0.002, 0x995744)
    for (let i = 0; i < 5; i++)
      b.box(-0.02, i * 0.042 - 0.056, 0.0065, i === 4 ? 0.17 : 0.26, 0.009, 0.002, 0x887055)
  } else {
    b.box(0, 0, 0, 0.19, 0.28, 0.012, 0xffe9c6)
    b.box(0, 0, 0.007, 0.074, 0.074, 0.002, 0xa92528, 'wood', Math.PI / 4)
  }
  return b.bake()
}

// Thin, irregular facets catch the light as they tumble.
function shardBatch(scene) {
  const geo = new T.BufferGeometry()
  geo.setAttribute(
    'position',
    new T.Float32BufferAttribute([-0.46, 0, -0.29, 0.58, 0, -0.04, -0.23, 0, 0.35, -0.12, 0.14, 0], 3),
  )
  geo.setIndex([0, 1, 2, 0, 3, 1, 1, 3, 2, 2, 3, 0])
  const shape = geo.toNonIndexed()
  shape.computeVertexNormals()
  const mesh = new T.InstancedMesh(
    shape,
    new T.MeshStandardMaterial({ roughness: 0.13, metalness: 0.22 }),
    MAX_SHARDS,
  )
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  const m = new T.Matrix4(),
    scale = new T.Vector3(),
    tint = new T.Color()
  const hues = [0x4ac19a, 0xf0964e, 0xc4628e, 0x6dbedf, 0xfff3e5]
  return function update(shards) {
    mesh.count = shards.length
    for (const [i, s] of shards.entries()) {
      if (!s.dirty) continue
      mesh.setMatrixAt(i, m.compose(s.position, s.rotation, scale.setScalar(s.size)))
      mesh.setColorAt(i, tint.setHex(s.glint ? 0xe2fffa : hues[s.variant]))
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true
      s.dirty = false
    }
  }
}
// Geometry and GPU buffers are shared across the hotel and reused on every retry.
export function propView(scene, items) {
  const groups = new Map()
  for (const [index, { kind, variant }] of items.entries()) {
    const key = kind + variant
    if (!groups.has(key)) groups.set(key, { kind, variant, slots: [] })
    groups.get(key).slots.push(index)
  }
  const batches = []
  for (const { kind, variant, slots } of groups.values()) {
    for (const part of shape(kind, variant).children) {
      const mesh = new T.InstancedMesh(part.geometry, part.material, slots.length)
      mesh.castShadow = part.castShadow
      mesh.receiveShadow = part.receiveShadow
      mesh.frustumCulled = false
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      scene.add(mesh)
      batches.push({ mesh, slots, flame: kind === 'candle' && !part.castShadow })
    }
  }
  const transform = new T.Matrix4(),
    hide = new T.Matrix4().makeScale(0, 0, 0)
  const size = new T.Vector3(1, 1, 1)
  const drawGlass = shardBatch(scene)
  return function update({ items: props, glass }, reset = false) {
    drawGlass(glass.shards)
    for (const { mesh, slots, flame } of batches) {
      for (let i = 0; i < slots.length; i++) {
        const item = props[slots[i]]
        if (!reset && !item.dirty) continue
        mesh.setMatrixAt(
          i,
          item.hidden || item.broken || item.pocketed || (flame && !item.lit)
            ? hide
            : transform.compose(item.position, item.rotation, size),
        )
        mesh.instanceMatrix.needsUpdate = true
      }
    }
    for (const item of props) item.dirty = false
  }
}
