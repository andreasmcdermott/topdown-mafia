import * as T from 'three'
import { builder, canvasMap, plane, halo, sun } from './geometry.js'
import { avenues, streets, banks, blocks, fixtures, railX } from './city.js'
import { batchGlows } from './cityBatch.js'
import { waterfront } from './cityRiver.js'
import { landmarks, foundry, rowHouses, streetcar } from './cityLandmarks.js'

const iron = 0x242633,
  brass = 0xc9954d
function pavement([lo, hi]) {
  const tex = canvasMap((hi - lo) * 16, 156 * 16, (ctx, w, h) => {
    ctx.fillStyle = '#353c4a'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < (hi - lo) * 310; i++) {
      ctx.fillStyle = i % 2 ? '#0c0c1b44' : '#a6b0ab20'
      ctx.fillRect(Math.random() * w, Math.random() * h, Math.random() * 9, 2)
    }
    ctx.translate(-lo * 16, h / 2)
    ctx.scale(16, 16)
    function lane(length) {
      ctx.fillStyle = '#181c2b48'
      for (const z of [-3.6, -2, 2, 3.6]) ctx.fillRect(-length / 2, z - 0.25, length, 0.5)
      ctx.fillStyle = '#e9c780'
      for (let x = -length / 2 + 5; x < length / 2 - 5; x += 4) ctx.fillRect(x - 1, -0.08, 2, 0.16)
      for (const side of [-1, 1]) {
        const edge = side * (length / 2 - 1.45)
        ctx.fillStyle = '#ddd1bca8'
        for (let i = -5; i <= 5; i++) ctx.fillRect(edge - 0.85, i - 0.25, 1.7, 0.5)
        ctx.fillRect(edge - side * 1.58, -side * 5.6, 0.17, side * 5.1)
        ctx.fillStyle = '#171e2b'
        ctx.fillRect(-length / 2, side * 5.55, length, side * 0.48)
        ctx.fillStyle = '#e4c38d'
        ctx.fillRect(-length / 2, side * 5.48, length, side * 0.07)
        for (let n = -3; n <= 3; n++) ctx.fillRect(side * 4 + n * 0.13, side * 5.6, 0.05, side * 0.35)
      }
    }
    for (const x of avenues)
      for (const y of streets) {
        if (x < lo || x > hi) continue
        ctx.save()
        ctx.translate(x, y)
        ctx.fillStyle = '#1c2533'
        ctx.beginPath()
        ctx.arc(2, -1.8, 0.44, 0, Math.PI * 2)
        ctx.fill()
        for (let k = -2; k <= 2; k++) {
          ctx.fillStyle = '#4b515b'
          ctx.fillRect(1.71, -1.8 + k * 0.12, 0.58, 0.05)
        }
        if (x < hi - 6) {
          ctx.save()
          ctx.translate(20, 0)
          lane(28)
          ctx.restore()
        }
        if (y < 72) {
          ctx.rotate(Math.PI / 2)
          ctx.translate(18, 0)
          lane(24)
        }
        ctx.restore()
      }
    // Freight rails and timber ties across the depot district.
    if (lo > 0) {
      for (let y = -78; y < 78; y += 0.8) {
        ctx.fillStyle = '#1c18263d'
        ctx.fillRect(railX - 1.25, y, 2.5, 0.24)
      }
      for (const x of [railX - 0.78, railX + 0.78]) {
        ctx.fillStyle = '#111525'
        ctx.fillRect(x - 0.16, -78, 0.32, 156)
        ctx.fillStyle = '#939495'
        ctx.fillRect(x - 0.06, -78, 0.12, 156)
      }
    }
  })
  const street = plane(tex, hi - lo, 156, (hi + lo) / 2, 0, 0)
  street.material.transparent = false
  street.material.depthWrite = true
  return street
}

function lettering(text, color) {
  return canvasMap(1024, 192, (c, w, h) => {
    c.fillStyle = '#171e2b'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = c.fillStyle = color
    c.lineWidth = 5
    c.strokeRect(8, 8, w - 16, h - 16)
    c.font = '600 120px "Barlow Condensed"'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.letterSpacing = '12px'
    c.fillText(text, w / 2, h / 2, w - 60)
  })
}

function waterTower(b, x, y, h) {
  for (const dx of [-1, 1]) for (const dy of [-1, 1]) b.box(x + dx, y + dy, h + 0.95, 0.2, 0.2, 1.9, iron)
  b.tube(x, y, h + 3, 1.67, 2.5, 0x954f32)
  for (const z of [1.83, 2.5, 3.6, 4.2]) b.tube(x, y, h + z, 1.73, 0.115, iron)
  b.piece('prism', x, y, h + 4.8, 1.96, 1.96, 1.16, 0x365962)
  b.tube(x, y, h + 5.42, 0.2, 0.2, brass)
}

const facades = [0x884839, 0x9c735e, 0x475661, 0x6b4346, 0x496b69, 0xa0704c]
const trim = [0xc0a481, 0xc5a898, 0x879297, 0xae7763, 0x8ba296, 0xd8bb88]
const awning = [0xa62c31, 0x267164, 0x335579, 0x94422c]
function building(b, x, y, w, d, h, seed) {
  const stone = trim[seed % trim.length]
  b.box(x, y, h / 2, w, d, h, facades[seed % facades.length])
  b.box(x, y, 0.45, w + 0.18, d + 0.18, 0.74, iron)
  b.box(x, y, h, w + 0.4, d + 0.4, 0.34, stone)
  b.box(x, y, h + 0.2, w - 0.35, d - 0.35, 0.22, seed % 2 ? 0x394052 : 0x474453)
  for (const side of [-1, 1]) {
    b.box(x, y + (side * d) / 2, h + 0.4, w + 0.35, 0.25, 0.5, stone)
    b.box(x + (side * w) / 2, y, h + 0.4, 0.25, d, 0.5, stone)
    b.box(x, y + (side * d) / 2, h + 0.66, w + 0.4, 0.34, 0.08, iron)
    b.box(x + (side * w) / 2, y, h + 0.66, 0.34, d, 0.08, iron)
    for (let row = 1.9; row < h - 0.5; row += 2.62) {
      for (let i = -w / 2 + 1.25; i < w / 2 - 0.6; i += 2.24) {
        const light = Math.random() < 0.58
        b.box(x + i, y + (side * d) / 2, row, 1.32, 0.14, 1.66, iron)
        if (light)
          for (const dx of [-0.28, 0.28])
            b.box(
              x + i + dx,
              y + side * (d / 2 + 0.08),
              row,
              0.46,
              0.05,
              1.34,
              seed % 3 ? 0xffbd67 : 0xffe4a0,
              'glow',
            )
      }
      for (let j = -d / 2 + 1.4; j < d / 2 - 0.6; j += 2.6)
        b.box(x + (side * w) / 2, y + j, row, 0.09, 1.32, 1.5, Math.random() < 0.6 ? 0xffb054 : iron, 'glow')
    }
    for (let i = -4; i <= 4; i++)
      b.box(
        x + i * 0.67,
        y + side * (d / 2 + 0.61),
        3.09,
        0.68,
        1.4,
        0.25,
        i % 2 ? 0xe6cf9e : awning[seed % 4],
        'wood',
        0,
        side * 0.23,
      )
    b.box(x + side * w * 0.35, y - d * 0.19, h + 1.1, 1, 1.3, 1.8, 0x773c34)
    b.box(x + side * w * 0.35, y - d * 0.19, h + 2, 1.18, 1.48, 0.22, stone)
    b.box(x + side * w * 0.35, y - d * 0.19, h + 2.12, 0.74, 1, 0.06, iron)
  }
  for (let k = 0; k < 2; k++) {
    const z = y + d * (k ? 0.21 : -0.07)
    b.box(x - 1, z, h + 0.52, 5.2, 2.9, 0.46, iron)
    for (let i = -2; i <= 2; i++)
      b.box(x - 1 + i, z, h + 0.8, 0.85, 2.53, 0.25, (seed + k) % 3 ? 0x537685 : 0xd89450)
  }
  if (seed % 3 === 0) waterTower(b, x + w / 2 - 2.85, y + d / 2 - 3.3, h + 0.3)
  else {
    b.box(x + w / 2 - 2.5, y + d / 2 - 3.1, h + 0.93, 2.61, 2.7, 1.3, 0x716760)
    b.tube(x + w / 2 - 2.5, y + d / 2 - 3.1, h + 1.6, 0.9, 0.17, iron)
    for (let i = -3; i <= 3; i++)
      b.box(x + w / 2 - 2.5 + i * 0.2, y + d / 2 - 3.1, h + 1.71, 0.09, 1.34, 0.08, 0x999490)
  }
}

function park(b) {
  b.box(0, 0, 0.18, 22, 18, 0.12, 0x365943)
  for (const side of [-1, 1]) {
    b.box(0, side * 8.9, 0.5, 22, 0.42, 0.74, 0x87837a)
    b.box(side * 10.9, 0, 0.5, 0.42, 18, 0.74, 0x87837a)
    for (const y of [-6, -2.4, 2.4, 6]) {
      const x = side * 8
      b.tube(x, y, 1.6, 0.21, 3, 0x57322c)
      b.ball(x, y, 3.26, 1.86, 0x245047)
      b.ball(x + 0.45, y - 0.18, 3.97, 1.35, 0x467749)
      b.ball(x - 0.48, y + 0.36, 4.21, 0.92, 0x648444)
    }
    for (const x of [-3.5, 3.5]) {
      b.box(x, side * 5.8, 0.55, 2.42, 0.7, 0.4, 0x975431)
      b.box(x, side * 6.13, 0.93, 2.42, 0.14, 0.67, 0xc78b4f)
    }
  }
  b.box(0, 0, 0.25, 3.4, 18, 0.06, 0xb49473)
  b.box(0, 0, 0.25, 22, 3.4, 0.06, 0xb49473)
  b.tube(0, 0, 0.47, 4.1, 0.45, 0xb69d7d)
  b.tube(0, 0, 0.71, 3.7, 0.1, 0x368995)
  b.tube(0, 0, 1.29, 0.6, 1.3, 0xcdb899)
  b.tube(0, 0, 1.94, 1.8, 0.28, 0xdbc1a0)
  b.tube(0, 0, 2.1, 1.6, 0.07, 0x5fb8b8)
  b.ball(0, 0, 2.43, 0.52, brass)
}

function marquee(b, g) {
  b.box(-12.3, 0, 0.19, 3, 3.8, 0.03, 0xa42032)
  b.box(-12.3, 0, 3.22, 3.2, 6, 0.39, brass)
  b.box(-12.3, 0, 3.46, 3, 5.8, 0.12, 0x911e35)
  for (const side of [-1, 1]) {
    b.tube(-fixtures.postX, side * 2.54, 1.63, 0.11, 3, brass)
    b.box(-12.3, side * 1.69, 0.217, 3, 0.1, 0.02, brass)
  }
  for (let i = -6; i <= 6; i++) b.ball(-13.78, i * 0.44, 3.52, 0.116, 0xffdf93, 'glow')
  for (const y of [-2, 0, 2]) halo(g, -13.9, y, 3.61, 3.7, 4.4, 0xff9a31, 0.7)
}

// The quay and motor yard have open loading bays visible from the street.
function yard(b, g, quay) {
  const yard = builder()
  yard.box(0, 0, 0.16, 22, 18, 0.1, 0x52505a)
  for (let i = -4; i <= 4; i++) yard.box(i * 2, -5, 0.23, 0.09, 6, 0.02, 0xc1975e)
  yard.box(0, 3, 2.32, 21, 11, 4.35, 0x884739)
  yard.box(0, 3, 4.57, 21.6, 11.5, 0.41, iron)
  for (let i = -15; i <= 15; i++) yard.box(i * 0.68, 3, 4.83, 0.12, 11.4, 0.13, 0x546471)
  for (const x of [-7, 0, 7]) {
    yard.box(x, -2.71, 1.93, 5, 0.6, 3.42, 0x222533)
    for (let j = 0; j < 8; j++) yard.box(x, -3.06, 0.45 + j * 0.36, 4.71, 0.2, 0.32, 0x45636c)
    yard.box(x, -3.15, 3.84, 5.7, 1.55, 0.19, brass)
    yard.box(x, -3.97, 3.8, 5, 0.12, 0.16, 0xffd679, 'glow')
  }
  for (const side of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const x = side * (5.15 + i * 1.78),
        y = -6.45
      if (quay) {
        const h = i === 1 ? 3.3 : 1.65
        yard.box(x, y, 0.21 + h / 2, 1.68, 1.68, h, 0x975636)
        for (const d of [-1, 1]) {
          yard.box(x + d * 0.71, y, h + 0.26, 0.18, 1.68, 0.1, 0xd6995e)
          yard.box(x, y + d * 0.71, h + 0.26, 1.26, 0.18, 0.1, 0xd6995e)
        }
        yard.box(x, y, h + 0.26, 1.8, 0.16, 0.1, 0xd6995e, 'wood', Math.PI / 4)
      } else {
        yard.tube(x, y, 1.04, 0.69, 1.62, 0x913129)
        for (const z of [0.35, 1.19, 1.85]) yard.tube(x, y, z, 0.72, 0.12, iron)
      }
    }
  const shed = yard.bake()
  if (!quay) shed.rotation.y = -Math.PI / 2
  g.add(shed)
  g.add(
    plane(
      lettering(quay ? 'PIER  7' : 'MOTOR WORKS', '#95e7dc'),
      quay ? 9 : 7,
      1.8,
      quay ? 0 : -3,
      0,
      5,
      true,
      false,
    ),
  )
}

const signs = {
  0: 'RIVER LINE',
  3: 'CITY HALL',
  7: 'HARBOR',
  8: 'BELL & CO',
  12: 'PORT AUTHORITY',
  13: 'BONDED',
  17: 'RAIL MAIL',
  20: 'NORTH DEPOT',
}
function blockScene(block) {
  const { x, y, id } = block
  const g = new T.Group(),
    b = builder()
  g.position.set(x, 0, y)
  b.box(0, 0, 0.06, 28, 24, 0.13, 0x847777)
  for (const side of [-1, 1]) {
    for (let i = -6; i <= 6; i++) {
      b.box(i * 2.12, side * 10.55, 0.145, 2.09, 2.55, 0.06, 0x9a8e80)
      b.box(side * 12.54, i * 1.39, 0.145, 2.55, 1.36, 0.06, 0x9a8e80)
    }
    b.box(0, side * 11.86, 0.16, 28, 0.28, 0.16, 0xd1b990)
    b.box(side * 13.86, 0, 0.16, 0.28, 23.5, 0.16, 0xd1b990)
    for (const s of [-1, 1]) {
      const u = side * fixtures.lampX,
        v = s * fixtures.lampY
      b.tube(u, v, 1.94, 0.085, 3.64, iron)
      b.tube(u, v, 0.56, 0.22, 0.82, iron)
      b.tube(u, v, 3.39, 0.41, 0.17, brass)
      b.tube(u, v, 3.9, 0.31, 0.87, 0xffdf8d, 'glow')
      b.piece('prism', u, v, 4.52, 0.52, 0.52, 0.46, iron)
      halo(g, u, v, 3.9, 3.5, 3.5, 0xffa437, 0.78)
      halo(g, u, v, 0.28, 10, 10, 0xff8a2e, 0.64)
    }
    if (id === 9 && side < 0) continue
    b.box(side * fixtures.binX, 2.2, 0.5, 0.68, 1.2, 0.77, 0x213d42)
    b.box(side * fixtures.binX, 2.2, 0.94, 0.8, 1.26, 0.11, 0x384853)
  }
  if (id === 9) marquee(b, g)
  if (landmarks[id]) landmarks[id](b, g)
  else if (id === 14 || id === 23) yard(b, g, id === 14)
  else if (block.alley) {
    b.box(0, 0, 0.177, 4.7, 23.4, 0.02, 0x4b4651)
    for (let i = -9; i <= 9; i++) b.box(0, i * 1.22, 0.19, 4.6, 0.05, 0.01, 0x343641)
    for (const side of [-1, 1]) {
      building(b, side * 6.55, 0, 8.4, 17.8, 5.3 + side * 0.72, id + side)
      for (const y of [-8.4, 8.4]) {
        b.box(side * 2.4, y, 2.6, 0.36, 0.65, 0.19, 0xffc986, 'glow')
        halo(g, side * 2.1, y, 0.25, 5, 6, 0xf99846, 0.83)
      }
    }
  } else if (id === 5) rowHouses(b, id)
  else if (id === 19 || id === 22) foundry(b, g, id)
  else if (block.park) park(b)
  else {
    const height = 5.7 + (id % 3) * 1.28
    if (id % 3 === 0 || id >= 12) building(b, 0, 0, 21.7, 17.8, height, id)
    else {
      building(b, -5.42, 0, 10.46, 17.8, height, id)
      building(b, 5.42, 0, 10.46, 17.8, 8.26 - (id % 3) * 1.28, id + 1)
    }
    const text = signs[id]
    const name = plane(
      lettering(text, id % 2 ? '#ffd18b' : '#95e7dc'),
      9.4,
      1.76,
      -(id % 3 && id < 12 ? 5.4 : 0),
      -6,
      height + 0.75,
      true,
      false,
    )
    g.add(name)
    halo(g, 0, 9.5, 0.22, 13, 5, 0xff9636, 0.5)
  }
  g.add(b.bake())
  batchGlows(g)
  // Static geometry never moves. Compute bounds before the first drive past.
  g.updateMatrixWorld(true)
  g.traverse((o) => {
    o.matrixAutoUpdate = false
    if (o.isMesh) o.geometry.computeBoundingSphere()
  })
  return g
}

// Each vent is anchored to a drain or smokestack. Fade the small puffs
// through a shared instance buffer instead of adding a light per street.
function steam(scene) {
  const vents = []
  for (const x of avenues)
    for (const y of streets) if ((x / 40 + y / 36) % 2 === 0) vents.push([x + 2, y - 1.8, 0.15])
  for (const s of [-1, 1]) vents.push([147.56, 54 + 4 * s, 10.24])
  const mist = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: 0xc2d1de, transparent: true, opacity: 0.115, depthWrite: false }),
    vents.length * 5,
  )
  const stamp = new T.Object3D()
  mist.frustumCulled = false
  scene.add(mist)
  return (x, y, w, h, time) => {
    let count = 0
    for (const [u, v, base] of vents) {
      if (Math.abs(u - x) > w + 5 || Math.abs(v - y) > h + 7) continue
      for (let i = 0; i < 5; i++) {
        const t = (time * 0.31 + i * 0.2 + (u + v + 200) * 0.13) % 1
        const size = Math.sin(t * Math.PI) * (base > 1 ? 1.05 : 0.46)
        stamp.scale.set(size * 1.45, size, size)
        stamp.position.set(u + t * t * 3, base + t * 4, v + Math.sin(t * 5 + i) * 0.29)
        stamp.rotation.y = t * 3 + i
        stamp.updateMatrix()
        mist.setMatrixAt(count++, stamp.matrix)
      }
    }
    mist.count = count
    mist.instanceMatrix.needsUpdate = true
  }
}

const light = [
  // Sky, ground bounce, sky intensity, sun, strength
  [0xfff1df, 0xb18381, 1.53, 0xffd09b, 2.25],
  [0xc7c6f6, 0xb06966, 1.36, 0xff935b, 1.99],
  [0x94a6f4, 0xad7d8c, 1.23, 0xffb08a, 1.39],
  [0x859ee4, 0xa47b97, 1.15, 0x9bbeff, 1.06],
]
export function cityScenery(scene) {
  scene.background = new T.Color(0x142939)
  const sky = new T.HemisphereLight()
  scene.add(sky, ...banks.map(pavement))
  const key = sun(scene, -16, 27, 12, 1.86, 37)
  key.shadow.mapSize.set(1536, 1536)
  const tram = streetcar()
  scene.add(tram.group)
  const water = waterfront(scene)
  const vents = steam(scene)
  const groups = blocks.map(blockScene)
  scene.add(...groups)
  const glow = []
  scene.traverse((o) => {
    if (o.material?.blending === T.AdditiveBlending) glow.push([o.material, o.material.opacity])
  })
  let phase
  return (x, y, w, h, game) => {
    const stage = Math.min(game.cleared.size, light.length - 1)
    if (stage !== phase) {
      phase = stage
      const [top, bottom, ambient, color, power] = light[stage]
      sky.color.setHex(top)
      sky.groundColor.setHex(bottom)
      sky.intensity = ambient
      key.color.setHex(color)
      key.intensity = power
      for (const [material, opacity] of glow) material.opacity = opacity * (0.4 + stage * 0.27)
    }
    tram.group.position.set(game.tram.x, 0, game.tram.y)
    tram.lamp.position.z = game.tram.dir * 6.4
    water(game.time)
    vents(x, y, w, h, game.time)
    key.target.position.set(x, 0, y)
    key.position.set(x - 22, 24, y + 14)
    for (const g of groups)
      g.visible = Math.abs(g.position.x - x) < w + 23 && Math.abs(g.position.z - y) < h * 1.12 + 22
  }
}
