import { canvasMap, plane } from './geometry.js'

const iron = 0x20343f,
  enamel = 0x155354,
  brass = 0xe6ae50,
  gold = 0xffd065
const tau = Math.PI * 2

export function bankFloor(map) {
  const { right: w, bottom: h } = map.bounds
  const density = 76
  const tex = canvasMap(w * density, h * density, (c) => {
    c.scale(density, density)
    const fill = (x, y, w, h, color) => {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    const border = (x, y, w, h, inset, line, color) => {
      c.strokeStyle = color
      c.lineWidth = line
      c.strokeRect(x + inset, y + inset, w - inset * 2, h - inset * 2)
    }
    function seal(x, y, r) {
      c.save()
      c.translate(x, y)
      c.scale(r, r)
      for (const [size, color] of [
        [1, '#131f29'],
        [0.98, '#d1a05a'],
        [0.96, '#193641'],
        [0.9, '#b37d3b'],
        [0.89, '#152c32'],
      ]) {
        c.fillStyle = color
        c.beginPath()
        c.arc(0, 0, size, 0, tau)
        c.fill()
      }
      for (let i = 0; i < 32; i++) {
        c.rotate(tau / 32)
        c.fillStyle = i % 2 ? '#a67542' : '#e0b765'
        c.beginPath()
        c.moveTo(-0.053, -0.56)
        c.lineTo(0, i % 2 ? -0.76 : -0.87)
        c.lineTo(0.053, -0.56)
        c.fill()
      }
      c.strokeStyle = '#d6ad66'
      c.lineWidth = 0.021
      c.beginPath()
      c.arc(0, 0, 0.5, 0, tau)
      c.stroke()
      c.fillStyle = '#e9c784'
      c.font = 'bold .56px Georgia, serif'
      c.textAlign = 'center'
      c.fillText('M', 0, 0.18)
      c.restore()
    }
    for (const [i, { x, y, w, h }] of map.rooms.entries()) {
      c.save()
      c.translate(x, y)
      c.beginPath()
      c.rect(0, 0, w, h)
      c.clip()
      fill(0, 0, w, h, '#25272c')
      if (i === 6 || i === 7) {
        for (let j = 0; j < h / 0.32; j++)
          for (let k = -1; k < w / 2; k++)
            fill(
              2 * k + (j % 3) * 0.67,
              j * 0.32,
              1.98,
              0.31,
              ['#754334', '#673632', '#764736'][(k + j * 2 + 3) % 3],
            )
        fill(1, 1, w - 2, h - 2, '#712635')
        border(1, 1, w - 2, h - 2, 0.19, 0.06, '#b58d5e')
        border(1, 1, w - 2, h - 2, 0.33, 0.025, '#e7c08b')
      } else {
        const palette = i < 2 ? ['#b8ad94', '#a59b88'] : i === 2 ? ['#314859', '#293e4b'] : ['#6a7776', '#677172']
        for (let u = 0; u < w; u++)
          for (let v = 0; v < h; v++) {
            fill(u, v, 0.985, 0.985, palette[(u + v) % 2])
            c.save()
            c.translate(u, v)
            c.rotate(Math.PI / 4)
            fill(-0.093, -0.093, 0.186, 0.186, i < 2 ? '#253c42' : '#c49c61')
            c.restore()
          }
      }
      border(0, 0, w, h, 0.5, 0.61, '#172933')
      for (const a of [0.28, 0.67, 0.91]) border(0, 0, w, h, a, 0.04, '#cba566')
      for (let j = 0; j < 4; j++) {
        const shade = c.createLinearGradient(0, 0, 0, 1.5)
        shade.addColorStop(0, '#040411d6')
        shade.addColorStop(1, '#04041100')
        fill(0, 0, j % 2 ? h : w, 1.5, shade)
        c.translate(j % 2 ? h : w, 0)
        c.rotate(tau / 4)
      }
      c.restore()
    }
    // Brass inlay follows the centre aisle from the entrance to the vault.
    for (const [y, h] of [
      [26, 10],
      [10, 16],
    ]) {
      fill(20.65, y, 4.7, h, '#154144')
      for (const x of [20.77, 20.89, 25.08, 25.2]) fill(x, y, 0.035, h, '#dbad67')
      for (let j = 1; j < h; j++)
        for (const x of [21.1, 24.9]) {
          c.save()
          c.translate(x, y + j)
          c.rotate(tau / 8)
          fill(-0.085, -0.085, 0.17, 0.17, '#d8a55a')
          c.restore()
        }
    }
    seal(23, 20.5, 3.08)
    seal(23, 29.3, 2.07)
    seal(23, 6.7, 1.64)
    c.textAlign = 'center'
    c.font = 'bold .52px Georgia, serif'
    c.fillStyle = '#f4cd83'
    c.fillText('MERCY BANK', 23, 32.25, 3.44)
    c.font = '.31px Georgia, serif'
    c.fillText('E S T.   1 8 7 4', 23, 32.78)
    for (let i = 0; i < 140000; i++)
      fill(Math.random() * w, Math.random() * h, 0.02, 0.02, i % 2 ? '#ffffff18' : '#00132726')
  })
  const floor = plane(tex, w, h, w / 2, h / 2, 0)
  floor.material.transparent = false
  floor.material.depthWrite = true
  return floor
}

export function vaultLeaf({ box, tube }, side) {
  box(0, 0, 0.75, 1.2, 0.22, 1.5, iron)
  for (const y of [0.16, 0.73, 1.35]) {
    box(0, 0, y, 1.18, 0.26, 0.105, brass, 'gold')
    for (const x of [-0.47, 0.47]) box(x, 0, y, 0.07, 0.31, 0.07, 0xb7cfdb, 'gold')
  }
  box(side * 0.5, 0, 0.75, 0.135, 0.31, 1.5, 0x526971)
  tube(0, 0, 1.52, 0.42, 0.09, brass, 'gold')
  tube(0, 0, 1.58, 0.35, 0.065, iron)
  for (let i = 0; i < 3; i++) box(0, 0, 1.65, 0.64, 0.053, 0.06, gold, 'gold', (i * tau) / 6)
  tube(0, 0, 1.71, 0.096, 0.1, 0xffdf8b, 'glow')
}

export function bankProp({ box, tube }, r) {
  const { x, y: z, w, h } = r
  if (r.pane) {
    // Blue highlights separate intact teller windows from open counters.
    box(x, z, 1.46, w, h, 0.55, 0x74c7ce)
    for (const dx of [-0.86, 0.86]) box(x + dx, z, 1.47, 0.066, 0.17, 0.61, brass, 'gold')
    box(x, z, 1.74, w, 0.16, 0.043, 0xb2edff, 'glow')
    box(x, z, 1.52, w, 0.145, 0.052, 0xc0edff)
  } else if (r.teller || r.cart) {
    if (r.cart) {
      for (const dx of [-1, 1])
        for (const dz of [-0.39, 0.39]) {
          tube(x + dx, z + dz, 0.14, 0.14, 0.09, iron, 'wood', tau / 4)
          box(x + dx, z + dz, 0.64, 0.065, 0.065, 0.97, brass, 'gold')
        }
      box(x, z, 0.34, w, h, 0.145, iron)
    } else {
      box(x, z, 0.55, w, h, 1.1, enamel)
      for (let i = -2; i <= 2; i++) box(x + i, z, 0.58, 0.072, h + 0.033, 0.86, brass, 'gold')
    }
    box(x, z, 1.06, w, h, 0.15, brass, 'gold')
    box(x, z, 1.15, w, h, 0.06, r.cart ? 0x44302b : 0x233e46)
  } else if (r.kind === 'locker') {
    box(x, z, 0.85, w, h, 1.7, iron)
    const n = Math.round(w / 0.74),
      stride = w / n
    for (let i = 0; i < n; i++) {
      const u = x + (i + 0.5) * stride - w / 2
      box(u, z, 1.72, stride - 0.04, h, 0.071, 0x42606a)
      box(u, z, 1.76, 0.27, 0.15, 0.034, brass, 'gold')
      for (let j = 0; j < 3; j++) {
        box(u, z, 0.32 + j * 0.54, stride - 0.04, h + 0.025, 0.5, 0x324957)
        box(u, z, 0.34 + j * 0.54, 0.17, h + 0.064, 0.065, gold, 'gold')
      }
    }
  } else return false
  return true
}
