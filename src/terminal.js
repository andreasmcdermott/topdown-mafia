import { canvasMap, plane } from './geometry.js'

export function terminalFloor({ rooms, bounds }) {
  const { right: width, bottom: depth } = bounds
  const tex = canvasMap(width * 64, depth * 64, (c) => {
    c.scale(64, 64)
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
      const office = name === 'Dispatch' || name === 'Time Office'
      paint(office ? '#55423a' : '#404951', x, y, w, h)
      for (let i = 0; i < w; i += 2)
        for (let j = 0; j < h; j += 2) {
          paint(
            office ? '#936343' : '#69767a',
            x + i,
            y + j,
            Math.min(2, w - i) - 0.02,
            Math.min(2, h - j) - 0.02,
          )
          paint('#0a1921' + (16 + Math.floor(Math.random() * 37)).toString(16), x + i, y + j, 1.98, 1.98)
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
  return mesh
}

export function industrialProp({ box }, { kind, x, y, w, h }) {
  if (kind === 'pallet') {
    box(x, y, 0.09, w, h, 0.18, 0x52362b)
    for (const i of [-1, 0, 1]) {
      const u = x + (i * w) / 3
      box(u, y, 0.52, w / 3 - 0.035, h - 0.04, 0.65, i ? 0xb57743 : 0xc79252)
      for (const s of [-1, 1]) box(u + s * 0.26, y, 0.52, 0.056, h, 0.68, 0x483a35)
      box(u, y, 0.85, 0.31, 0.41, 0.015, 0xead6aa)
      for (let j = 0; j < 4; j++) box(u, y - 0.12 + j * 0.056, 0.86, 0.22, 0.022, 0.005, 0x423a36)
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
