import { bankFloor, bankProp, vaultLeaf } from './bankView.js'
import { barrel, mirror, chandeliers } from './breakables.js'
import { train } from './train.js'
import { clubFloor, clubProp, clubScene } from './club.js'
import * as T from 'three'
import { tableLayout, pocketRadius } from './billiards.js'
import { builder, canvasMap, plane, halo, sun } from './geometry.js'
import { industrialProp, terminalFloor } from './terminal.js'
import { gap, rooms, bounds } from './level.js'
const brass = 0xdca65a,
  bronz = 0x986438,
  oak = 0x663928,
  walnut = 0x402128,
  ink = 0x211821
function floor() {
  const width = bounds.right - bounds.left,
    height = bounds.bottom - bounds.top
  const density = Math.min(90, Math.floor(4096 / Math.max(width, height)))
  const tex = canvasMap(width * density, height * density, (c) => {
    c.scale(density, density)
    c.translate(-bounds.left, -bounds.top)
    const rect = (x, y, w, h, color) => {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    const box = (x, y, w, h, color, l) => {
      c.strokeStyle = color
      c.lineWidth = l
      c.strokeRect(x, y, w, h)
    }
    const rug = (x, y, w, h, color) => {
      rect(x, y, w, h, color)
      box(x, y, w, h, '#1a1214', 0.066)
      for (const q of [0.072, 0.159, 0.32])
        box(x + q, y + q, w - q * 2, h - q * 2, '#bd965b', q === 0.159 ? 0.052 : 0.018)
      c.save()
      c.beginPath()
      c.rect(x + 0.33, y + 0.33, w - 0.66, h - 0.66)
      c.clip()
      for (let i = x; i < x + w + 0.4; i += 0.61)
        for (let j = y; j < y + h + 0.4; j += 0.61) {
          c.save()
          c.translate(i, j)
          c.rotate(Math.PI * 0.25)
          box(-0.19, -0.19, 0.38, 0.38, '#f1c69724', 0.014)
          box(-0.046, -0.046, 0.092, 0.092, '#f1c69728', 0.024)
          c.restore()
        }
      c.restore()
    }
    const wallShade = (x, y, a, w) => {
      c.save()
      c.translate(x, y)
      c.rotate(a)
      const grad = c.createLinearGradient(0, 0, 0, 1.2)
      grad.addColorStop(0, 'rgba(2,0,12,.9)')
      grad.addColorStop(1, 'rgba(2,0,12,0)')
      rect(0, 0, w, 1.2, grad)
      c.restore()
    }
    const medallion = (x, y, size) => {
      c.save()
      c.translate(x, y)
      c.strokeStyle = '#d9b575'
      for (const factor of [0.38, 0.89, 0.95, 1]) {
        c.beginPath()
        c.arc(0, 0, size * factor, 0, Math.PI * 2)
        c.lineWidth = 0.028
        c.stroke()
      }
      for (let i = 0; i < 16; i++) {
        c.rotate(Math.PI / 8)
        c.beginPath()
        c.moveTo(0, -size * (i % 2 ? 0.65 : 0.88))
        c.lineTo(size * 0.074, -size * 0.3)
        c.lineTo(0, 0)
        c.lineTo(-size * 0.074, -size * 0.3)
        c.closePath()
        c.fillStyle = i % 2 ? '#a07445' : '#c99b59'
        c.fill()
      }
      c.restore()
    }
    for (const [n, room] of rooms.entries()) {
      const { w, h } = room
      c.save()
      c.translate(room.x, room.y)
      rect(0, 0, w, h, '#2b191b')
      c.beginPath()
      c.rect(0, 0, w, h)
      c.clip()
      if ([3, 1, 7, 10, 12].includes(n)) {
        c.save()
        c.translate(w / 2, h / 2)
        const limit = Math.ceil(Math.hypot(w, h) / 1.44) + 1
        c.rotate(Math.PI / 4)
        for (let i = -limit; i < limit; i++)
          for (let j = -limit; j < limit; j++) {
            rect(
              i * 0.72,
              j * 0.72,
              0.7,
              0.7,
              (i + j) % 2 ? '#31333a' : n === 3 || n === 7 ? '#968879' : n === 12 ? '#4c5b61' : '#695952',
            )
            rect(i * 0.72 - 0.065, j * 0.72 - 0.065, 0.115, 0.115, '#b89258')
          }
        c.restore()
      } else {
        for (let j = 0; j < h / 0.298; j++)
          for (let i = -1; i < w / 2.42; i++) {
            const x = i * 2.42 + (j % 3) * 0.81,
              y = j * 0.298
            rect(
              x,
              y,
              2.408,
              0.289,
              n === 5 ? '#514039' : ['#714335', '#784736', '#6a3e33', '#744a3a'][Math.floor(Math.random() * 4)],
            )
            for (let f = 0; f < 12; f++)
              rect(x + Math.random(), y + Math.random() * 0.279, Math.random() * 1.35, 0.01, '#24081023')
          }
      }
      box(0.53, 0.53, w - 1.06, h - 1.06, '#c69958', 0.031)
      box(0.61, 0.61, w - 1.22, h - 1.22, '#a3754b', 0.019)
      if (n === 0) rug(1.36, 1.41, 9.3, 10.18, '#643033')
      if (n === 1) rug(3.97, 4.36, 4.1, 5.66, '#223e41')
      if (n === 2) rug(2.51, 1.53, 6.86, 6.31, '#5a2630')
      if (n === 3) {
        rug(4.77, 0, 3.39, 10, '#8e2732')
        rug(7.98, 3.85, 4.04, 2.34, '#84242c')
      }
      if (n === 4) rug(0.99, 1.16, 10.11, 7.63, '#304648')
      if (n === 6) rug(1.1, 1.18, 9.8, 4.64, '#4b323f')
      if (n === 7) {
        rug(3, 1.1, 10, 7.8, '#1b404b')
        medallion(8, 5, 2.5)
      }
      if (n === 8) rug(0.9, 1.3, 6.2, 7.4, '#672e34')
      if (n === 9) {
        rug(1.1, 1.05, 15.8, 4, '#433244')
        rug(1.1, 6.65, 15.8, 4.94, '#513042')
        for (const u of [2.5, 15.5]) medallion(u, 5.84, 0.73)
      }
      if (n === 10) {
        rug(2.5, 0, 3, 17, '#862c34')
        for (const v of [3, 8.5, 14]) medallion(4, v, 0.9)
      }
      if (n === 11) rug(0.92, 1.2, 8.16, 6.6, '#25423c')
      if (n === 12) medallion(5, 4, 1.62)
      for (let j = 0; j < 310 * w * h; j++)
        rect(
          Math.random() * w,
          Math.random() * h,
          0.018,
          0.018,
          Math.random() < 0.4 ? '#ffffff15' : '#14081229',
        )
      wallShade(0, 0, 0, w)
      wallShade(w, h, Math.PI, w)
      wallShade(w, 0, Math.PI / 2, h)
      wallShade(0, h, -Math.PI / 2, h)
      c.restore()
    }
  })
  const o = plane(tex, width, height, bounds.left + width / 2, bounds.top + height / 2, 0)
  o.material.depthWrite = true
  o.material.transparent = false
  o.material.roughness = 0.72
  return o
}
function decorate(b, r) {
  const { x, y: z, w, h: d, kind } = r,
    { box, tube, ball, piece } = b
  if (kind === 'barrel') return barrel(b, x, z)
  if (kind === 'mirror') return mirror(b, x, z, w, d)
  if (kind === 'wall') {
    const v = w < d,
      t = v ? d : w
    function strip(l, thick, height, y, color, material) {
      box(x, z, y, v ? thick : l, v ? l : thick, height, color, material)
    }
    strip(t, 0.32, 1.27, 0.64, 0x55322d)
    strip(t, 0.355, 0.17, 0.11, walnut)
    strip(t, 0.36, 0.05, 0.42, bronz)
    strip(t, 0.38, 0.05, 1.18, brass, 'gold')
    strip(t, 0.418, 0.109, 1.29, ink)
    strip(t, 0.185, 0.013, 1.354, 0x9e6545)
    for (let n = 0; n <= Math.round(t / 2.34); n++) {
      const q = (n / Math.max(1, Math.round(t / 2.34)) - 0.5) * (t - 0.25)
      const u = v ? x : x + q,
        a = v ? z + q : z
      box(u, a, 0.67, 0.431, 0.431, 1.34, walnut)
      box(u, a, 1.35, 0.468, 0.468, 0.072, bronz)
      box(u, a, 1.405, 0.367, 0.367, 0.034, ink)
    }
  } else if (kind === 'column') {
    box(x, z, 0.11, w, d, 0.22, ink)
    tube(x, z, 0.93, 0.36, 1.72, 0x40464b)
    for (const y of [0.23, 0.34, 1.55, 1.65]) tube(x, z, y, 0.4, 0.075, brass, 'gold')
    box(x, z, 1.8, 0.51, 0.51, 0.181, walnut)
    box(x, z, 1.91, 0.496, 0.496, 0.043, 0xedbc75, 'glow')
  } else if (kind === 'sofa') {
    box(x, z, 0.29, w, d, 0.51, walnut)
    const back = r.back
    box(x, z + back * 0.4, 0.64, w, 0.28, 0.77, 0x69252a)
    for (const i of [-1, 1]) box(x + i * (w * 0.5 - 0.139), z, 0.568, 0.28, d, 0.52, 0x802d2a)
    const seats = Math.round(w / 1.1)
    for (let i = 0; i < seats; i++) {
      const u = (w - 0.59) / seats,
        p = x + (i - (seats - 1) / 2) * u
      box(p, z - back * 0.13, 0.531, u - 0.023, 0.82, 0.15, 0x983e32)
      for (let j = -1; j <= 1; j++) ball(p + u * j * 0.28, z - back * 0.106, 0.602, 0.025, bronz)
    }
  } else if (kind === 'pool' || kind === 'rugTable') {
    const pool = kind === 'pool'
    box(x, z, 0.426, w - 0.22, d - 0.22, 0.744, walnut)
    box(x, z, 0.82, w, d, 0.149, brass, 'gold')
    box(x, z, 0.897, w + 0.036, d + 0.036, 0.128, oak)
    box(x, z, 0.968, w - 0.27, d - 0.27, 0.034, pool ? 0x18765f : 0x31605a)
    if (pool) {
      const { halfWidth, halfDepth, pockets } = tableLayout(r)
      const cushion = 0x105342
      const mouth = pocketRadius * 2
      for (const side of [-1, 1]) {
        const end = x + side * halfWidth
        box(end + side * 0.1, z, 1, 0.18, 2 * halfDepth - mouth, 0.083, oak)
        box(end + side * 0.045, z, 1.025, 0.09, 2 * halfDepth - mouth, 0.081, cushion)
        for (const half of [-1, 1]) {
          const u = x + (half * halfWidth) / 2,
            v = z + side * halfDepth
          box(u, v + side * 0.1, 1, halfWidth - mouth, 0.18, 0.083, oak)
          box(u, v + side * 0.045, 1.025, halfWidth - mouth, 0.09, 0.081, cushion)
          for (const i of [-1, 0, 1])
            box(
              u + (i * halfWidth) / 4,
              v + side * 0.135,
              1.044,
              0.037,
              0.037,
              0.009,
              0xf7dda0,
              'gold',
              Math.PI / 4,
            )
        }
      }
      for (const p of pockets) {
        tube(p.x, p.z, 1, pocketRadius + 0.023, 0.037, bronz, 'gold')
        tube(p.x, p.z, 1.017, pocketRadius, 0.016, 0x211618)
        tube(p.x, p.z, 1.025, pocketRadius - 0.02, 0.008, 0x09080c)
      }
      // Stow the cue along the apron, clear of the playing surface.
      box(x, z + d / 2 + 0.04, 0.86, 2.69, 0.032, 0.032, 0xe5bf81)
      for (const sign of [-1, 1]) box(x + sign, z + d / 2 + 0.04, 0.84, 0.064, 0.11, 0.06, bronz, 'gold')
    }
  } else if (kind === 'shelf') {
    box(x, z, 0.77, w, d * 0.79, 1.53, walnut)
    for (let y = 0.24; y < 1.5; y += 0.46) {
      box(x, z, y, w, d, 0.077, oak)
    }
    box(x, z, 1.58, w + 0.034, d + 0.05, 0.097, bronz)
  } else if (kind === 'crate') {
    box(x, z, 0.54, w - 0.07, d - 0.07, 1.08, 0x85502c)
    for (let i = 0; i < 5; i++)
      box(x, z + (i - 2) * d * 0.19, 1.086, w - 0.08, d * 0.18, 0.044, i % 2 ? 0xb67a45 : 0x945e34)
    for (const a of [-1, 1]) {
      box(x + a * w * 0.37, z, 0.582, 0.117, d, 1.147, 0x59362a)
      box(x, z + a * d * 0.43, 0.59, w, 0.109, 1.168, 0xb77b44)
    }
    box(x, z, 1.16, w * 0.979, 0.136, 0.049, 0xc89054, 'wood', -0.685)
  } else if (kind === 'planter') {
    piece('vase', x, z, 0.351, 0.358, 0.358, 0.694, 0x965038)
    tube(x, z, 0.692, 0.378, 0.082, brass, 'gold')
    for (let i = 0; i < 19; i++)
      piece(
        'prism',
        x + Math.cos(i * 2.4) * 0.16,
        z + Math.sin(i * 2.4) * 0.16,
        1.039,
        0.156,
        0.069,
        0.83 + (i % 5) * 0.085,
        i % 2 ? 0x33614a : 0x48703e,
        'wood',
        -i * 2.4,
        0,
        -0.26 - (i % 4) * 0.24,
      )
  } else if (kind === 'piano') {
    box(x, z, 0.71, w, d, 1.36, ink)
    box(x, z, 1.406, w + 0.079, d + 0.078, 0.069, 0x55322b)
    box(x, z + d / 2 + 0.14, 0.983, 1.87, 0.34, 0.072, walnut)
    for (let i = 0; i < 14; i++)
      if (![2, 6].includes(i % 7))
        box(x + (i - 6.5) * 0.116, z + d / 2 + 0.064, 1.14, 0.057, 0.153, 0.072, ink)
  } else {
    box(x, z, 0.52, w - 0.16, d - 0.14, 1.024, walnut)
    box(x, z, 0.24, w, d, 0.053, bronz)
    box(x, z, 1.047, w, d, 0.089, brass, 'gold')
    box(x, z, 1.121, w + 0.056, d + 0.045, 0.119, oak)
    for (let i = 0; i < Math.round(w / 1.01); i++)
      box(x - w / 2 + 0.22 + i * 0.93, z, 1.19, 0.045, d, 0.024, bronz)
    if (kind === 'desk') box(x, z, 1.191, 1.18, 0.806, 0.026, 0x263f39)
  }
}
export function hotel(scene, game) {
  if (game.map.id === 'express') return train(scene, game, decorate)
  scene.background = new T.Color(0x100f16)
  const club = game.map.id === 'speakeasy'
  const freight = game.map.id === 'freight'
  const bank = game.map.id === 'bank'
  const makeFloor = bank ? bankFloor : club ? clubFloor : freight ? terminalFloor : floor
  const specialProp = bank ? bankProp : club ? clubProp : freight ? industrialProp : null
  const ground = makeFloor(game.map)
  scene.add(ground)
  const animate = club ? clubScene(scene, game) : ground.userData.update
  const lightFixtures = chandeliers(scene, game)
  scene.add(new T.HemisphereLight(freight ? 0xb5d9ff : 0xc3cdff, 0x94759d, 0.87))
  // A single oblique key casts moving silhouettes from characters, props and
  // swinging doors. Spend shadow texels on the camera footprint, not the map.
  const offset = new T.Vector3(-14, 21, -11)
  const key = sun(scene, ...offset, 2.38, 15)
  key.color.setHex(freight ? 0xffeed6 : 0xffdaa1)
  key.shadow.mapSize.set(1280, 1280)
  key.shadow.normalBias = 0.013
  const axis = offset.clone().normalize()
  const right = new T.Vector3().crossVectors(key.up, axis).normalize()
  const up = new T.Vector3().crossVectors(axis, right)
  function focusShadows(camera, x, z) {
    const size = Math.ceil(Math.hypot(camera.right, camera.top * 1.1) + 2)
    const cam = key.shadow.camera
    if (cam.right !== size) {
      Object.assign(cam, { left: -size, right: size, top: size, bottom: -size })
      cam.updateProjectionMatrix()
    }
    // Snap in light space so fine edges don't shimmer as the camera pans.
    const target = key.target.position.set(x, 0, z)
    const step = (2 * size) / key.shadow.mapSize.x
    for (const basis of [right, up]) {
      const value = target.dot(basis)
      target.addScaledVector(basis, Math.round(value / step) * step - value)
    }
    key.position.copy(target).add(offset)
  }
  const props = new Map(),
    masonry = builder(),
    b = builder()
  for (const r of game.solid) {
    const movable = isFinite(r.hp)
    const structural = r.kind === 'column' || r.kind === 'wall'
    const bucket = movable ? builder() : structural ? masonry : b
    if (!specialProp?.(bucket, r)) decorate(bucket, r)
    let shadowParent = scene
    if (movable) {
      const o = bucket.bake()
      // Keep breakable shipping crates visibly taller than table surfaces.
      if (r.kind === 'crate') o.scale.y = 1.36
      props.set(r.x + ':' + r.y, o)
      scene.add(o)
      shadowParent = o
    }
    if (r.kind !== 'wall') halo(shadowParent, r.x, r.y, 0.012, r.w + 1.69, r.h + 1.43, 0x050206, 0.94, true, false)
    if (['bar', 'rugTable', 'column'].includes(r.kind))
      halo(scene, r.x, r.y, 0.016, 5, 4.8, 0xff822c, 0.48)
  }
  const doorMeshes = game.doors.map((d) => {
    const pair = []
    for (const sign of [-1, 1]) {
      const kit = builder()
      if (d.vault) vaultLeaf(kit, sign)
      else {
        kit.box(0, 0, 0.62, gap * 0.5, 0.2, 1.24, freight ? 0x477071 : 0x8c4025)
        kit.box(0, 0, 0.66, 0.87, 0.219, 0.884, freight ? 0x24353e : walnut)
        kit.box(0, 0, 1.251, gap * 0.5, 0.218, 0.047, brass, 'gold')
        kit.box(-sign * 0.5, 0, 0.92, 0.064, 0.282, 0.53, brass, 'gold')
      }
      const o = kit.bake()
      pair.push(o)
      o.name = 'Door leaf'
      scene.add(o)
    }
    return pair
  })
  const surfaces = masonry.bake()
  scene.add(surfaces, b.bake())
  return {
    props,
    surfaces,
    focusShadows,
    update(doors, g, dt) {
      animate?.(g, dt)
      lightFixtures(g)
      doors.forEach((d, i) =>
        doorMeshes[i].forEach((o, j) => {
          const leaf = d.panels[j]
          o.position.set(leaf.x, 0, leaf.y)
          o.rotation.y = -leaf.angle
        }),
      )
    },
  }
}
