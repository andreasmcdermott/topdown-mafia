import { builder, canvasMap, group, halo, plane } from './geometry.js'

const iron = 0x222e3a
const brass = 0xdb9d40

function lifebelt(b, x, y, z) {
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    b.box(
      x + Math.sin(a) * 0.28,
      y + Math.cos(a) * 0.28,
      z,
      0.145,
      0.13,
      0.11,
      i % 4 ? 0xe04a25 : 0xffe4b4,
      'wood',
      a,
    )
  }
}

function tender() {
  const b = builder()
  const hull = 0x237273
  b.box(0, 0.32, -0.24, 1.48, 3.95, 0.69, hull)
  b.box(0, 0.32, 0.13, 1.44, 3.92, 0.09, 0x58372d)
  b.box(0, -1.81, -0.12, 1.01, 0.68, 0.56, hull)
  b.box(0, -2.22, -0.09, 0.51, 0.45, 0.56, hull)
  b.box(0, 2.22, 0.24, 1.58, 0.18, 0.41, hull)
  for (const side of [-1, 1]) {
    b.box(side * 0.74, 0.32, 0.23, 0.13, 3.93, 0.44, hull)
    b.box(side * 0.74, 0.32, 0.45, 0.14, 3.95, 0.06, 0xe5ba7d)
    b.box(side * 0.39, -2.08, 0.23, 0.14, 1.2, 0.45, hull, 'wood', side * 0.63)
    b.box(side * 0.39, -2.08, 0.45, 0.14, 1.2, 0.06, 0xe5ba7d, 'wood', side * 0.63)
  }
  for (const y of [-1.5, -0.42, 0.53, 1.85]) b.box(0, y, 0.33, 1.41, 0.29, 0.1, 0xa96942)
  b.box(0, 1.18, 0.49, 1.07, 0.87, 0.62, 0x985936)
  for (const side of [-1, 1]) b.box(side * 0.33, 1.18, 0.51, 0.075, 0.9, 0.63, iron)
  lifebelt(b, 0, -0.4, 0.5)
  return b.bake()
}

function tugboat() {
  const b = builder()
  // The hull narrows at the bow. The capstan, funnel and cabin read from above.
  for (let i = 0; i < 24; i++) {
    const z = (i - 11.5) * 0.38
    const w = Math.min(1, 0.14 + i * 0.17, 0.78 + (23 - i) * 0.12)
    b.box(0, z, -0.24, w * 1.98, 0.385, 1.13, 0x8c392d)
    b.box(0, z, 0.36, w * 2.04, 0.385, 0.35, iron)
    b.box(0, z, 0.55, w * 1.86, 0.373, 0.08, i % 3 ? 0x905739 : 0xae6b42)
  }
  for (const side of [-1, 1]) {
    b.box(side * 0.97, 0.47, 0.71, 0.1, 6.46, 0.28, iron)
    b.box(side * 0.56, -3.54, 0.71, 0.1, 1.74, 0.28, iron, 'wood', side * 0.49)
    for (const y of [-1.8, 0.1, 2.5]) b.tube(side * 1.01, y, 0.21, 0.26, 0.44, iron, 'wood', Math.PI / 2)
    const lamp = side < 0 ? 0xff4a32 : 0x43efa9
    b.tube(side * 0.78, -1.62, 1.99, 0.092, 0.23, lamp, 'glow')
  }
  b.box(0, -1.15, 1.16, 1.6, 2.58, 1.2, 0xd5b57c)
  b.box(0, -1.15, 1.48, 1.64, 2.63, 0.47, 0x203644)
  for (let i = -2; i <= 2; i++) {
    b.box(i * 0.38, -2.46, 1.48, 0.05, 0.09, 0.59, brass)
    b.box(0, -1.15 + i * 0.6, 1.48, 1.68, 0.067, 0.56, brass)
  }
  b.box(0, -1.15, 1.87, 1.85, 2.88, 0.18, 0xf1dcab)
  lifebelt(b, 0, -0.61, 2.03)
  b.tube(0, -1.94, 2.13, 0.095, 0.46, iron)
  b.tube(0, -1.94, 2.42, 0.155, 0.21, 0xffdf7d, 'glow')
  b.box(0, 1.24, 0.81, 1.52, 1.98, 0.48, 0x364851)
  b.tube(0, 1.23, 1.77, 0.41, 1.68, 0xd16435)
  for (const z of [1.16, 2.16, 2.58]) b.tube(0, 1.23, z, 0.44, 0.17, iron)
  b.tube(0, 1.23, 2.675, 0.32, 0.019, 0x0e111b)
  for (const y of [-3.14, 3.32]) {
    b.tube(0, y, 0.8, 0.21, 0.5, iron)
    b.tube(0, y, 1.04, 0.32, 0.1, brass)
  }
  const boat = b.bake()
  halo(boat, 0, -1.94, 2.52, 2.2, 2.2, 0xffc547, 0.83)
  return boat
}

function harbor(floor, width, depth) {
  const dock = builder()
  dock.box(width / 2, depth / 2, -1.02, width + 80, depth + 50, 0.4, 0x15506a)
  dock.box(width / 2, depth / 2, -0.52, width, depth, 1, 0x372f30)
  for (const x of [0, width]) {
    for (let y = 0; y <= depth; y += 3) {
      dock.tube(x, y, -0.1, 0.26, 1.6, 0x784f33)
      dock.tube(x, y, 0.68, 0.29, 0.18, iron)
    }
  }
  const ripples = builder()
  for (const side of [-1, 1]) {
    for (let i = 0; i < 340; i++) {
      const tint = i % 5 ? 0x245d71 : 0x367888
      const x = width / 2 + side * (width / 2 + Math.random() * 14)
      const y = depth / 2 + side * (depth / 2 + Math.random() * 7)
      ripples.box(x, Math.random() * (depth + 8) - 4, -0.79, 0.07, 0.17 + Math.random(), 0.025, tint, 'glow')
      ripples.box(Math.random() * width, y, -0.79, 0.23 + Math.random(), 0.08, 0.025, tint, 'glow')
    }
  }
  const tug = tugboat(),
    skiff = tender(),
    waves = ripples.bake(false)
  floor.add(dock.bake(false), waves, tug, skiff)
  floor.userData.update = ({ time }) => {
    tug.position.set(width + 1.55 + 0.045 * Math.sin(time), 0.06 * Math.sin(time * 2.1), 8.4)
    tug.rotation.x = 0.016 * Math.cos(time * 1.75)
    skiff.position.set(-1.32, 0.07 * Math.sin(time * 2.26), 13.9 + 0.16 * Math.cos(time))
    skiff.rotation.set(0.034 * Math.cos(time * 2.14), 0.14, 0.052 * Math.sin(time * 1.72))
    waves.position.set(0.2 * Math.sin(time), 0, 0.33 * Math.sin(1.2 * time))
  }
  floor.userData.update({ time: 0 })
}

export function terminalFloor({ rooms, bounds }) {
  const { right: width, bottom: depth } = bounds
  const density = Math.min(64, Math.floor(4096 / width))
  const tex = canvasMap(width * density, depth * density, (c) => {
    c.scale(density, density)
    const paint = (color, ...r) => {
      c.fillStyle = color
      c.fillRect(...r)
    }
    const stencil = (name, x, y, size) => {
      c.font = 'bold ' + size + 'px "Barlow Condensed", sans-serif'
      c.textAlign = 'center'
      c.fillStyle = '#ecdcb29e'
      c.fillText(name, x, y)
    }
    for (const { x, y, w, h, name } of rooms) {
      const office = ['Dispatch', 'Time Office', 'Pilot House'].includes(name)
      const wood = name === 'The Quay' || name === 'Rum Row'
      const mess = name === 'Crew Mess'
      const size = mess ? 0.6 : 2
      const row = wood ? 0.33 : size
      paint(office || wood ? '#48332a' : '#374149', x, y, w, h)
      for (let i = 0; i < w; i += size)
        for (let j = 0; j < h; j += row) {
          const tileW = Math.min(size, w - i) - 0.02,
            tileH = Math.min(row, h - j) - 0.02
          const light = Math.round((i + j) / size) % 2
          paint(
            mess ? (light ? '#bbaa90' : '#38525a') : office ? '#936343' : wood ? '#986b50' : '#69767a',
            x + i,
            y + j,
            tileW,
            tileH,
          )
          paint('#0a1921' + (16 + Math.floor(Math.random() * 37)).toString(16), x + i, y + j, tileW, tileH)
          if (wood)
            for (const off of [0.08, tileW - 0.12]) paint('#3d302f', x + i + off, y + j + 0.13, 0.05, 0.05)
        }
      c.lineWidth = 0.07
      c.strokeStyle = '#eab257'
      c.strokeRect(x + 0.49, y + 0.49, w - 0.98, h - 0.98)
    }
    for (const x of [3, 6.2, 34.4, 37.6]) {
      paint('#bda369', x, 0.5, 0.09, 23)
      for (let j = 0; j < 60; j++) paint('#342825', x, 0.5 + j * 0.38, 0.09, 0.19)
    }
    for (const y of [5.9, 8.1]) for (let x = 10; x < 31; x += 1.35) paint('#e9b459', x, y, 0.92, 0.08)
    for (const x of [13, 20.5, 28]) {
      stencil('0' + (1 + (x - 13) / 7.5), x, 2.35, 1.48)
      for (const y of [3, 12]) c.strokeRect(x - 0.75, y - 0.75, 1.5, 1.5)
    }
    stencil('PIER  7', 4.6, 4.65, 0.88)
    stencil('PORT  MERCY', 4.6, 11, 0.48)
    stencil('CUSTOMS', 36, 6, 0.64)
    stencil('DISPATCH', 45, 7.6, 0.92)
    stencil('BONDED', 45, 18, 0.86)
    stencil('INSPECTION', 55.35, 6.58, 0.67)
    stencil('RUM  ROW', 63.5, 17.5, 0.8)
    stencil('QUAY  07', 75.5, 5.29, 1.08)
    // The pilot's painted compass points towards the gangway.
    c.save()
    c.translate(75.8, 19.3)
    c.strokeStyle = '#e6c28191'
    c.lineWidth = 0.05
    for (const r of [2.49, 2.61, 2.96]) {
      c.beginPath()
      c.arc(0, 0, r, 0, 2 * Math.PI)
      c.stroke()
    }
    for (let i = 0; i < 32; i++) {
      paint('#e6c28191', -0.025, -2.96, 0.05, i % 2 ? 0.14 : 0.35)
      if (i % 4 === 0) {
        c.beginPath()
        c.moveTo(0, -2.43)
        c.lineTo(0.34, -0.45)
        c.lineTo(0, 0)
        c.closePath()
        c.fill()
      }
      c.rotate(Math.PI / 16)
    }
    c.restore()
    for (const x of [51.65, 55.3, 59, 64, 68]) {
      c.strokeStyle = '#d3994a'
      c.lineWidth = 0.07
      c.strokeRect(x - 1.12, 13, 2.24, x < 57 ? 2.56 : 3.72)
    }
    for (const x of [78.5, 78.74]) paint('#433932', x, 0.6, 0.08, 13.8)
    for (let y = 0.8; y < 14; y += 0.38) paint('#dca457', 78.5, y, 0.32, 0.17)
    for (const x of [4.6, 36]) {
      for (const y of [6, 15, 20]) {
        c.beginPath()
        c.moveTo(x - 0.58, y + 0.27)
        c.lineTo(x, y - 0.18)
        c.lineTo(x + 0.58, y + 0.27)
        c.lineWidth = 0.18
        c.stroke()
      }
    }
    for (let n = 0; n < 32000; n++)
      paint(
        n % 2 ? '#05091126' : '#edd5bd1d',
        Math.random() * width,
        Math.random() * depth,
        Math.random() * 0.17,
        0.025,
      )
    for (let x = 1; x < width; x += 5) {
      c.save()
      c.translate(x, 0)
      c.transform(1, 0, -0.38, 1, 0, 0)
      paint('#121b302b', 0, 0, 0.6, depth)
      paint('#121b302b', 0.7, 0, 0.08, depth)
      c.restore()
    }
  })
  const mesh = plane(tex, width, depth, width / 2, depth / 2, 0)
  mesh.material.transparent = false
  mesh.material.depthWrite = true
  const floor = group()
  floor.add(mesh)
  harbor(floor, width, depth)
  return floor
}

export function industrialProp({ box, tube }, { kind, x, y, w, h, winch, cargo }) {
  if (kind === 'pallet') {
    box(x, y, 0.09, w, h, 0.18, 0x52362b)
    for (const i of [-1, 0, 1]) {
      const u = x + (i * w) / 3
      box(u, y, 0.52, w / 3 - 0.035, h - 0.04, 0.65, i ? 0xb57743 : 0xc79252)
      for (const s of [-1, 1]) box(u + s * 0.26, y, 0.52, 0.056, h, 0.68, 0x483a35)
      box(u, y, 0.85, 0.31, 0.41, 0.015, 0xead6aa)
      for (let j = 0; j < 4; j++) box(u, y - 0.12 + j * 0.056, 0.86, 0.22, 0.022, 0.005, 0x423a36)
    }
  } else if (cargo) {
    // Contraband travels in dark green cases, still breakable like the plain crates.
    box(x, y, 0.56, w - 0.05, h - 0.05, 1.12, 0x274744)
    for (let i = -2; i <= 2; i++)
      box(x, y + i * 0.28, 1.125, w - 0.05, 0.265, 0.06, i % 2 ? 0x437065 : 0x386058)
    for (const side of [-1, 1]) {
      box(x + side * 0.51, y, 0.59, 0.099, h, 1.18, 0xae7944)
      box(x, y + side * 0.65, 1.16, w, 0.14, 0.055, 0x966037)
    }
    box(x, y, 1.164, 0.65, 0.55, 0.02, 0xecd39c)
    box(x, y - 0.04, 1.18, 0.39, 0.16, 0.02, 0x7e362a)
    box(x, y + 0.1, 1.18, 0.23, 0.04, 0.02, iron)
  } else if (winch) {
    box(x, y, 0.42, w, h, 0.82, 0x315456)
    box(x, y, 0.82, w, h, 0.16, iron)
    for (const z of [0.93, 1.63]) tube(x, y, z, 0.84, 0.13, iron)
    for (let i = 0; i < 7; i++) tube(x, y, 1.02 + i * 0.084, 0.69, 0.075, 0xa57949)
    tube(x, y, 1.71, 0.33, 0.12, brass)
    for (let i = 0; i < 6; i++) {
      const u = x + Math.sin((i * Math.PI) / 3) * 0.59
      const v = y + Math.cos((i * Math.PI) / 3) * 0.59
      tube(u, v, 1.71, 0.075, 0.09, 0x707476)
    }
  } else if (kind === 'locker') {
    const n = Math.round(w / 0.63)
    for (let i = 0; i < n; i++) {
      const u = x + ((i + 0.5) * w) / n - w / 2
      box(u, y, 0.88, w / n - 0.025, h, 1.76, 0x315456)
      box(u, y + h / 2, 0.9, w / n - 0.06, 0.026, 1.59, 0x477071)
      for (let j = 0; j < 3; j++) box(u, y + h / 2 + 0.019, 1.35 + j * 0.08, 0.32, 0.024, 0.04, 0x192d35)
      box(u + 0.155, y + h / 2 + 0.03, 0.93, 0.037, 0.06, 0.19, 0xe4b768)
    }
  } else if (kind === 'wall') {
    const v = w < h
    box(x, y, 0.65, w, h, 1.3, 0x4d5156)
    box(x, y, 1.31, w + 0.08, h + 0.08, 0.09, 0x1c2832)
    box(x, y, 1.2, w + 0.05, h + 0.05, 0.065, 0xefab42)
    const count = Math.ceil(Math.max(w, h) / 1.28)
    for (let i = 0; i < count; i++) {
      const offset = (i + 0.5) / count - 0.5
      const u = x + (v ? 0 : w * offset),
        z = y + (v ? h * offset : 0)
      box(u, z, 0.68, 0.413, 0.413, 1.36, 0x293540)
      box(u, z, 1.37, 0.32, 0.32, 0.04, 0x75868f)
    }
  } else return false
  return true
}
