import * as T from 'three'
import { builder, canvasMap, plane, halo, sun } from './geometry.js'
import { model, person } from './assets.js'

// A rolling strip keeps the camera, shadows and playable space close to the origin.
function span(width, dawn) {
  const group = new T.Group(),
    b = builder()
  const tex = canvasMap(1024, 1024, (c, w, h) => {
    c.fillStyle = dawn ? '#49404a' : '#272f43'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 12500; i++) {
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
    for (const x of [0, w - 6]) {
      c.fillStyle = '#121622'
      c.fillRect(x, 0, 6, h)
    }
  })
  const asphalt = plane(tex, 16, width * 2, 0, 0, 0)
  asphalt.material.transparent = false
  asphalt.material.depthWrite = true
  group.add(asphalt)
  for (const side of [-1, 1]) {
    const edge = width * side
    for (let x = -7.5; x < 8; x++) {
      b.box(x, edge + side * 0.65, 0.11, 0.995, 1.3, 0.22, 0x545a65)
      b.box(x, edge + side * 0.11, 0.13, 0.97, 0.22, 0.26, 0xaaa092)
    }
    const z = edge + side * 1.11
    b.box(0, z, 0.39, 16, 0.47, 0.6, 0x292e3c)
    for (const y of [0.84, 1.18]) b.box(0, z, y, 16, 0.13, 0.12, 0x786455)
    for (let x = -8; x < 8; x += 1) b.box(x, z, 0.92, 0.09, 0.09, 0.65, 0x353848)
    for (const x of [-4, 4]) {
      const u = x + side * 1.6
      const v = edge + side * 0.65
      b.tube(u, v, 1.55, 0.064, 3, 0x292e3b)
      b.tube(u, v, 0.52, 0.153, 0.68, 0x343143)
      b.tube(u, v, 2.98, 0.24, 0.15, 0xc79955)
      b.tube(u, v, 3.27, 0.185, 0.55, 0xffdfa2, 'glow')
      b.tube(u, v, 3.6, 0.24, 0.12, 0x39313a)
      halo(group, u, v, 3.25, 2.9, 2.9, 0xffae55, 0.91)
      halo(group, u, v - side * 1.64, 0.022, 5, 6, 0xff973a, 0.54)
      for (let j = 0; j < 165; j++) {
        const dx = Math.random() * 8 - 4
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
    for (const x of [-8, 0]) {
      b.box(x, z, 1.4, 0.45, 0.48, 2.8, 0x263344)
      for (const s of [-1, 1]) b.box(x + s * 2, z, 1.69, 4.55, 0.25, 0.22, 0x435164, 'wood', 0, 0, -s * 0.49)
      b.box(x, z, 2.83, 0.54, 0.54, 0.09, 0xb48354)
      b.box(x, z, 2.92, 0.26, 0.26, 0.11, 0xf48445, 'glow')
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
    light.target.position.x = 12
    scene.fog = new T.Fog(0x9c7070, 41, 80)
  }
  const tile = span(map.halfWidth, driving)
  const tiles = Array.from({ length: driving ? 7 : 4 }, () => tile.clone())
  scene.add(...tiles)
  const finish = plane(sign(driving ? 'PORT MERCY' : 'PIER  7'), 6.5, 1.6, 0, 0, 0.04)
  finish.rotation.order = 'YXZ'
  if (driving) finish.rotation.y = -Math.PI / 2
  scene.add(finish)
  return (distance) => {
    tiles.forEach((g, i) => (g.position.x = (i - 1) * 16 - (distance % 16)))
    finish.position.x = map.length - distance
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

export function vehicle(name) {
  const group = new T.Group(),
    car = model(name),
    wheels = []
  group.add(car)
  car.traverse((o) => {
    if (/^(Front|Rear)[LR]/.test(o.name)) wheels.push(o)
  })
  halo(group, 0, 0, 0.012, 6.3, 4, 0x030415, 1, true, false)
  halo(group, 0, 0, 0.018, 6.1, 3.6, 0x030415, 1, true, false)
  for (const s of [-1, 1]) {
    const h = name === 'Lark' ? 0.93 : 1.01
    halo(group, 2.11, s * 0.64, h, 1.95, 1.95, 0xffc060, 0.85)
    halo(group, 2.11, s * 0.64, h, 0.63, 0.62, 0xfff5bb, 1)
    halo(group, 4.6, s * 0.74, 0.027, 7.6, 2.45, 0xffc87b, 0.51)
    halo(group, -2.65, s * 0.68, 0.035, 2.4, 0.64, 0xff2d0c, 0.6)
    halo(group, -2.04, s * 0.68, 0.88, 0.62, 0.54, 0xff2200, 0.88)
  }
  return {
    group,
    roll(distance) {
      for (const w of wheels) w.rotateZ(-distance / 0.405)
    },
  }
}

export function rider(parent, name) {
  const rig = person(name)
  rig.base.scale.setScalar(0.86)
  parent.add(rig.base)
  const seated = ['ThighL', 'ThighR'].map((b) => rig.bones[b]).filter(Boolean)
  const rest = seated.map((b) => b.quaternion.clone())
  return (a, height, dt, slump = 0) => {
    rig.base.rotation.x = 0
    rig.base.rotation.z = 0
    rig.update({ ...a, alive: true }, dt)
    rig.base.rotation.order = 'YXZ'
    rig.base.rotation.x = slump
    rig.base.position.y = height
    seated.forEach((b, i) => {
      b.quaternion.copy(rest[i])
      b.rotateX(-Math.PI / 2)
    })
  }
}
