import * as T from 'three'
import { builder, canvasMap, plane, halo, sun } from './geometry.js'
import { model, person } from './assets.js'
import { coachwork } from './coachwork.js'
import { roadCenter } from './road.js'

// A rolling strip keeps the camera, shadows and playable space close to the origin.
function span(width, dawn, phase = 0) {
  const half = dawn ? 2 : 8
  const group = new T.Group(),
    b = builder()
  const tex = canvasMap(dawn ? 256 : 1024, 1024, (c, w, h) => {
    c.fillStyle = dawn ? '#49404a' : '#272f43'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < (dawn ? 3125 : 12500); i++) {
      c.fillStyle = i % 2 ? '#809db32b' : '#05071240'
      c.fillRect(Math.random() * w, Math.random() * h, Math.random() * 55, Math.random() * 4)
    }
    for (const side of [-1, 1]) {
      c.fillStyle = '#bcaa89'
      c.fillRect(0, h / 2 + side * (h / 2 - 24), w, 6)
      c.fillStyle = '#e2ce98'
      for (let x = 16; x < w; x += 256) c.fillRect(x, h / 2 + (side * h) / 6, 157, 6)
      for (let i = 0; i < 2; i++) {
        c.fillStyle = '#141a2760'
        c.fillRect(0, h / 2 + side * (h / 3 + (i - 0.5) * 105), w, 18)
      }
    }
    if (!dawn || !phase)
      for (const x of [0, w - 6]) {
        c.fillStyle = '#121622'
        c.fillRect(x, 0, 6, h)
      }
  })
  const asphalt = plane(tex, 2 * half, width * 2, 0, 0, 0)
  asphalt.material.transparent = false
  asphalt.material.depthWrite = true
  group.add(asphalt)
  for (const side of [-1, 1]) {
    const edge = width * side
    for (let x = 0.5 - half; x < half; x++) {
      b.box(x, edge + side * 0.65, 0.11, 0.995, 1.3, 0.22, 0x545a65)
      b.box(x, edge + side * 0.11, 0.13, 0.97, 0.22, 0.26, 0xaaa092)
    }
    const z = edge + side * 1.11
    // Rail sections stay tied to their position on the bridge.
    const section = (x) => {
      const chunk = new T.Group()
      chunk.userData = { side, x }
      group.add(chunk)
      return [chunk, builder()]
    }
    for (let x = 1 - half; x < half; x += 2) {
      const [chunk, rail] = section(x)
      rail.box(x, z, 0.39, 2, 0.47, 0.6, 0x292e3c)
      for (const y of [0.84, 1.18]) rail.box(x, z, y, 2, 0.13, 0.12, 0x786455)
      for (const dx of [-1, 0]) rail.box(x + dx, z, 0.92, 0.09, 0.09, 0.65, 0x353848)
      chunk.add(rail.bake())
    }
    for (const x of dawn ? [0] : [-4, 4]) {
      const u = x + side * (dawn ? 0.75 : 1.6)
      const v = edge + side * 0.65
      if (!dawn || (phase % 2 === 0) === (side === 1)) {
        const [lamp, post] = section(u)
        post.tube(u, v, 1.55, 0.064, 3, 0x292e3b)
        post.tube(u, v, 0.52, 0.153, 0.68, 0x343143)
        post.tube(u, v, 2.98, 0.24, 0.15, 0xc79955)
        post.tube(u, v, 3.27, 0.185, 0.55, 0xffdfa2, 'glow')
        post.tube(u, v, 3.6, 0.24, 0.12, 0x39313a)
        halo(lamp, u, v, 3.25, 2.9, 2.9, 0xffae55, 0.91)
        halo(lamp, u, v - side * 1.64, 0.022, 5, 6, 0xff973a, 0.54)
        lamp.add(post.bake())
      }
      for (let j = 0; j < (dawn ? 80 : 165); j++) {
        const dx = (Math.random() - 0.5) * (dawn ? 4 : 8)
        b.box(
          x + dx,
          z + side * (0.6 + Math.random() * 13),
          -1.2,
          0.15 + Math.random() * 0.62,
          0.055,
          0.02,
          Math.abs(dx - side * 1.6) < 0.48 && j % 2 ? 0xc38856 : dawn ? 0x564658 : 0x1d304c,
          'glow',
        )
      }
    }
    for (const x of dawn ? (phase % 2 ? [] : [0]) : [-8, 0]) {
      const [truss, steel] = section(x)
      steel.box(x, z, 1.4, 0.45, 0.48, 2.8, 0x263344)
      for (const s of [-1, 1])
        steel.box(x + s * 2, z, 1.69, 4.55, 0.25, 0.22, 0x435164, 'wood', 0, 0, -s * 0.49)
      steel.box(x, z, 2.83, 0.54, 0.54, 0.09, 0xb48354)
      steel.box(x, z, 2.92, 0.26, 0.26, 0.11, 0xf48445, 'glow')
      truss.add(steel.bake())
    }
  }
  group.add(b.bake())
  return group
}

function sign(text) {
  return canvasMap(512, 128, (c, w, h) => {
    c.fillStyle = '#122f32'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = c.fillStyle = '#ffde9e'
    c.lineWidth = 5
    c.strokeRect(8, 8, w - 16, h - 16)
    c.font = '600 72px "Barlow Condensed"'
    c.textAlign = 'center'
    c.fillText(text, w / 2, 90)
  })
}

export function bridge(scene, map, driving) {
  scene.background = new T.Color(driving ? 0x382f42 : 0x0e1828)
  scene.add(new T.HemisphereLight(driving ? 0xffd1ae : 0xdce6ff, 0x93605b, 1.47))
  const light = sun(scene, -5, 16, 8, driving ? 2.1 : 1.76, driving ? 24 : 13)
  if (driving) {
    // Occlude each wreck progressively as it sinks beneath the reflections.
    const water = new T.Mesh(new T.PlaneGeometry(190, 170), new T.MeshBasicMaterial({ color: 0x382f42 }))
    water.rotation.x = -Math.PI / 2
    water.position.set(26, -1.32, 0)
    scene.add(water)
    light.target.position.x = 12
    scene.fog = new T.Fog(0x9c7070, 41, 80)
  }
  const length = driving ? 4 : 16
  const templates = Array.from({ length: driving ? 4 : 1 }, (_, i) => span(map.halfWidth, driving, i))
  const tiles = Array.from({ length: driving ? 24 : 4 }, (_, i) => {
    const tile = templates[i % templates.length].clone()
    tile.matrixAutoUpdate = false
    return tile
  })
  scene.add(...tiles)
  const finish = plane(sign(driving ? 'PORT MERCY' : 'PIER  7'), 6.5, 1.6, 0, 0, 0.04)
  finish.rotation.order = 'YXZ'
  if (driving) finish.rotation.y = -Math.PI / 2
  scene.add(finish)
  return (distance, breaches = []) => {
    const origin = roadCenter(map, distance)
    const base = Math.floor(distance / (length * tiles.length)) * tiles.length
    const start = Math.floor(distance / length) - (driving ? 3 : 1)
    tiles.forEach((g, i) => {
      // Each section shears to meet its two neighbors. Wrapping by a whole
      // strip preserves the lamps and texture when a tile returns up ahead.
      let index = base + i
      if (index < start) index += tiles.length
      if (index >= start + tiles.length) index -= tiles.length
      const d = index * length
      const left = roadCenter(map, d - length / 2) - origin
      const right = roadCenter(map, d + length / 2) - origin
      g.matrix.set(
        1,
        0,
        0,
        d - distance,
        0,
        1,
        0,
        0,
        (right - left) / length,
        0,
        1,
        (right + left) / 2,
        0,
        0,
        0,
        1,
      )
      g.matrixWorldNeedsUpdate = true
      for (const piece of g.children) {
        const { side, x } = piece.userData
        if (!side) continue
        const worldX = d + x
        piece.visible = !breaches.some((b) => b.lane === side && Math.abs(worldX - b.distance) < 3.3)
      }
    })
    finish.position.x = map.length - distance
    finish.position.z = roadCenter(map, map.length) - origin
  }
}

export function barrier() {
  const b = builder()
  for (const s of [-1, 1]) {
    b.box(0, s * 1.48, 0.53, 0.24, 0.15, 1.06, 0x87452c)
    b.box(0, s * 1.48, 0.1, 0.8, 0.36, 0.2, 0x2f2930)
    b.tube(0, s * 1.48, 1.25, 0.12, 0.21, 0xff3616, 'glow')
  }
  for (let i = 0; i < 14; i++)
    b.box(0, (i - 6.5) * 0.3, 0.84, 0.36, 0.302, 0.58, i % 2 ? 0xef5936 : 0xffefbd, 'glow')
  const o = b.bake()
  for (const s of [-1, 1]) halo(o, 0, s * 1.48, 1.39, 2.1, 2.1, 0xff3010, 0.88)
  return o
}

export function tollBooth() {
  const b = builder()
  b.box(0, 0, 0.61, 5.6, 0.86, 1.22, 0x8f8782)
  b.box(0, 0, 1.23, 5.6, 0.8, 0.12, 0xffb052)
  b.box(0, 0, 1.75, 2.6, 0.8, 1.1, 0x24414b)
  b.box(0, 0, 2.42, 2.78, 0.98, 0.23, 0x653129)
  for (const s of [-1, 1]) b.box(0, s * 0.42, 1.8, 2, 0.035, 0.54, 0xffda88, 'glow')
  const o = b.bake()
  o.add(plane(sign('TOLL'), 2.56, 0.66, 0, 0, 2.55))
  return o
}

export function vehicle(name, breakable = false, rival = false) {
  const group = new T.Group(),
    car = model(name),
    wheels = [],
    lamps = new Map()
  group.add(car)
  if (rival) {
    // Gold roof bands distinguish the pursuing crew from green civilian cars.
    const kit = builder()
    for (const side of [-1, 1]) kit.box(-0.86, side * 0.42, 1.98, 2.29, 0.11, 0.016, 0xffba50, 'glow')
    kit.box(-0.86, 0, 1.98, 0.41, 0.41, 0.016, 0xffba50, 'glow', Math.PI / 4)
    group.add(kit.bake(false))
    const paint = new T.MeshStandardMaterial({ color: 0x502132, roughness: 0.48 })
    car.traverse((mesh) => {
      if (mesh.material?.name === 'Billiard green') mesh.material = paint
    })
  }
  car.traverse((o) => {
    if (/^(Front|Rear)[LR](001)?$/.test(o.name)) wheels.push(o)
  })
  halo(group, 0, 0, 0.012, 6.3, 4, 0x030415, 1, true, false)
  halo(group, 0, 0, 0.018, 6.1, 3.6, 0x030415, 1, true, false)
  for (const s of [-1, 1]) {
    const h = name === 'Lark' ? 0.93 : 1.01
    lamps.set(s, [
      halo(group, 2.11, s * 0.64, h, 1.95, 1.95, 0xffc060, 0.85),
      halo(group, 2.11, s * 0.64, h, 0.63, 0.62, 0xfff5bb, 1),
      halo(group, 4.6, s * 0.74, 0.027, 7.6, 2.45, 0xffc87b, 0.51),
    ])
    halo(group, -2.65, s * 0.68, 0.035, 2.4, 0.64, 0xff2d0c, 0.6)
    halo(group, -2.04, s * 0.68, 0.88, 0.62, 0.54, 0xff2200, 0.88)
  }
  return {
    group,
    damage: breakable ? coachwork(car, name === 'Regent', lamps) : null,
    roll(distance) {
      for (const w of wheels) w.rotateZ(-distance / 0.405)
    },
  }
}

export function rider(parent, name) {
  const rig = person(name)
  rig.base.scale.setScalar(0.86)
  parent.add(rig.base)
  // All the legs and the hanging coat tails are below the door line.
  // Drop whole triangles at the weighted belt seam. Keep the standing
  // geometry and tracks intact for the on-foot levels.
  rig.body.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return
    const { geometry, skeleton } = mesh
    const { skinIndex } = geometry.attributes
    const hidden = skeleton.bones.map((b) => /^(Thigh|Shin|Foot|Coat)/.test(b.name))
    const indices = geometry.index?.array ?? Array.from({ length: skinIndex.count }, (_, i) => i)
    const torso = new T.BufferGeometry()
    for (const [key, attr] of Object.entries(geometry.attributes)) torso.setAttribute(key, attr)
    const visible = []
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i], b = indices[i + 1], c = indices[i + 2]
      if (hidden[skinIndex.getX(a)] || hidden[skinIndex.getX(b)] || hidden[skinIndex.getX(c)]) continue
      visible.push(a, b, c)
    }
    torso.setIndex(visible)
    mesh.geometry = torso
  })
  const tilt = new T.Quaternion()
  const axis = new T.Vector3(1, 0, 0)
  const hip = new T.Vector3()
  return (a, height, dt, slump = 0, lean = 0) => {
    rig.base.quaternion.identity()
    rig.update({ ...a, alive: true, reload: 0 }, dt)
    // Tilt about the seat, independent of where the weapon is pointing.
    rig.base.rotateX(slump)
    rig.base.quaternion.premultiply(tilt.setFromAxisAngle(axis, lean))
    hip.set(0, 0.76, 0).applyQuaternion(rig.base.quaternion)
    rig.base.position.set(a.x, height + 0.76, a.y).sub(hip)
  }
}
