import { builder, canvasMap, halo, plane } from './geometry.js'

const iron = 0x233046,
  gold = 0xd19b50,
  stone = 0xe2c49a
const sides = [-1, 1]

// Roof signs face the overhead camera. The inset borders and bulbs stay legible
// when the camera pulls back at speed.
function sign(g, text, x, z, h, width, color, subtitle = '') {
  const map = canvasMap(768, 224, (c, w, d) => {
    c.fillStyle = '#11172b'
    c.fillRect(0, 0, w, d)
    c.strokeStyle = c.fillStyle = color
    c.shadowBlur = 14
    c.shadowColor = color
    c.lineWidth = 4
    c.strokeRect(8, 8, w - 16, d - 16)
    c.lineWidth = 1.5
    c.strokeRect(17, 17, w - 34, d - 34)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold 124px "Barlow Condensed"'
    c.letterSpacing = '10px'
    c.fillText(text, w / 2 + 5, subtitle ? 85 : 111, w - 80)
    if (!subtitle) return
    c.fillStyle = '#fff0c4'
    c.font = '600 39px "Barlow Condensed"'
    c.letterSpacing = '18px'
    c.fillText(subtitle, w / 2 + 9, 170, w - 110)
  })
  g.add(plane(map, width, (width * 224) / 768, x, z, h, true, false))
}

function windows(b, width, depth, height, color) {
  for (const s of sides) {
    for (let i = -4; i <= 4; i++) {
      const x = (i * (width - 2)) / 8
      b.box(x, (s * depth) / 2, height / 2, 1.32, 0.16, height - 1, iron)
      for (let k = 1.5; k < height - 0.6; k += 2.28)
        b.box(x, s * (depth / 2 + 0.1), k, 0.92, 0.06, 1.52, (i + s) % 3 ? color : 0x39404b, 'glow')
    }
  }
}

function bank(b, g) {
  b.box(0, 0, 3.3, 21.4, 17.9, 6.4, 0xbca58c)
  windows(b, 21, 18, 6, 0xffc06b)
  for (const s of sides) {
    b.box(0, s * 9.2, 0.33, 18.3, 2, 0.42, 0xf3d5ae)
    for (let i = -4; i <= 4; i++) {
      const x = i * 2.12,
        z = 9.22 * s
      b.tube(x, z, 3.3, 0.43, 5.8, stone)
      for (const h of [0.75, 5.94]) b.box(x, z, h, 1.15, 1.15, 0.46, 0xf6e1b6)
    }
    b.box(0, 9.27 * s, 6.28, 19.64, 1.7, 0.44, stone)
    halo(g, 0, 9.6 * s, 0.58, 17, 6, 0xffbc62, 0.72)
  }
  b.box(0, 0, 6.66, 21.9, 18.68, 0.55, stone)
  b.box(0, 0, 7, 21.12, 17.92, 0.3, 0x385f63)
  for (let i = -10; i <= 10; i++) b.box(i, 0, 7.19, 0.08, 17.8, 0.09, 0x588681)
  b.box(0, -1.9, 7.33, 8.52, 8.52, 0.38, stone, 'wood', Math.PI / 4)
  b.tube(0, -1.9, 7.78, 5.05, 0.8, 0x27434c)
  b.tube(0, -1.9, 8.26, 4.94, 0.24, gold)
  b.piece('orb', 0, -1.9, 8.36, 4.78, 4.78, 2.75, 0x43958d)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    for (let j = 0; j < 4; j++) {
      const t = ((j + 0.5) * Math.PI) / 8
      const r = 4.91 * Math.sin(t)
      b.box(
        r * Math.sin(a),
        -1.9 + r * Math.cos(a),
        8.36 + 2.82 * Math.cos(t),
        0.12,
        Math.hypot(4.91 * Math.cos(t), 2.82 * Math.sin(t)) * 0.4,
        0.12,
        gold,
        'wood',
        a,
        Math.atan2(2.82 * Math.sin(t), 4.91 * Math.cos(t)),
      )
    }
  }
  b.tube(0, -1.9, 11.11, 0.87, 0.5, gold)
  b.ball(0, -1.9, 11.7, 0.51, 0xffd98b)
  sign(g, 'MERCY BANK', 0, 6.15, 7.39, 11.8, '#ffe0a0')
}

function hotel(b, g) {
  b.box(0, 0, 3.6, 21.48, 17.85, 7, 0x8c4640)
  windows(b, 21, 18, 7, 0xffda89)
  for (const [i, w, d] of [
    [0, 22, 18.3],
    [1, 18.7, 15.2],
    [2, 15, 11.8],
  ]) {
    const h = 7.22 + i * 1.17
    b.box(0, 0, h - 0.56, w - 0.46, d - 0.46, 1.09, 0x572f3a)
    b.box(0, 0, h, w, d, 0.28, gold)
    b.box(0, 0, h + 0.2, w - 0.5, d - 0.5, 0.21, 0x303346)
    for (const s of sides) {
      b.box(0, s * (d / 2 - 0.2), h - 0.4, w - 1, 0.14, 0.1, 0xffc579, 'glow')
      b.box(s * (w / 2 - 0.2), 0, h - 0.4, 0.14, d - 1, 0.1, 0xffc579, 'glow')
    }
  }
  for (const s of sides) {
    for (const t of sides) {
      b.box(s * 9.93, t * 7.92, 4.05, 1.76, 1.76, 8, 0xd7aa74)
      b.piece('prism', s * 9.93, t * 7.92, 8.83, 1.19, 1.19, 1.76, gold)
      b.ball(s * 9.93, t * 7.92, 9.85, 0.18, 0xffecab, 'glow')
    }
    for (let i = -5; i <= 5; i++) b.box(i * 1.12, s * 3.98, 10, 0.97, 1.8, 0.24, i % 3 ? 0xf4a453 : 0x965b49)
  }
  sign(g, 'MARLOWE', 0, 0, 10, 13.2, '#ffc564', 'HOTEL')
}

function club(b, g) {
  b.box(0, 0, 2.56, 21.42, 17.86, 4.92, 0x483246)
  windows(b, 21, 18, 5, 0xff7e68)
  b.box(0, 0, 5.12, 22, 18.4, 0.33, 0x292239)
  for (const s of sides) {
    for (const i of [0, 1]) {
      b.box(0, s * (9 - i * 0.32), 5.4, 21.8 - i * 0.64, 0.1, 0.13, 0xff5274, 'glow')
      b.box(s * (10.85 - i * 0.32), 0, 5.4, 0.1, 18 - i * 0.64, 0.13, 0xff5274, 'glow')
    }
    for (let i = 0; i < 4; i++) {
      b.box(
        s * (3.3 + i * 1.38),
        -3.9 + 0.35 * i,
        5.49,
        1.07,
        5 - i * 0.84,
        0.18,
        0x47677f,
        'wood',
        -s * 0.49,
      )
    }
    halo(g, s * 7, 7.74, 5.52, 9, 6, 0xee165c, 0.56)
  }
  b.tube(0, 9, 3.62, 3.12, 0.64, 0x892344)
  b.tube(0, 9, 3.95, 3.14, 0.16, 0xff577e, 'glow')
  b.tube(0, 9, 4.08, 2.89, 0.14, 0x791c3b)
  b.box(0, 10.38, 0.2, 3.18, 3.22, 0.04, 0xa1224c)
  halo(g, 0, 10.4, 0.27, 13, 8, 0xff155e, 0.89)
  b.tube(0, -3.49, 5.51, 2.68, 0.28, 0x38cacc, 'glow')
  b.tube(0, -3.49, 5.68, 2.42, 0.11, 0x164765)
  b.box(0.32, -3.67, 5.88, 0.26, 2.5, 0.1, 0xffcd84, 'glow', 0.18)
  b.ball(-0.17, -2.48, 5.86, 0.57, 0xffcd84, 'glow')
  b.box(0.89, -4.6, 5.88, 1.38, 0.6, 0.1, 0xffcd84, 'glow', -0.26)
  sign(g, 'BLUEBIRD', 0, 2.89, 5.52, 14, '#73ffff', 'JAZZ CLUB')
  halo(g, 0, 2.8, 5.65, 23, 9, 0x128aca, 0.45)
}

function station(b, g) {
  b.box(0, 0, 2.9, 21.5, 17.95, 5.7, 0x945238)
  windows(b, 21, 18, 5.6, 0xffb568)
  b.box(0, 0, 5.8, 22, 18.48, 0.25, stone)
  for (const s of sides) {
    const x = s * 5.25
    b.tube(x, -1.8, 5.98, 4.36, 13, 0x587d86, 'wood', Math.PI / 2)
    for (let i = -4; i <= 4; i++) b.tube(x, -1.8 + i * 1.61, 5.98, 4.46, 0.19, iron, 'wood', Math.PI / 2)
    b.box(x, -1.8, 10.38, 0.31, 13.2, 0.3, gold)
  }
  b.box(0, 6.4, 6.6, 21.8, 5.14, 1.53, 0x463c40)
  sign(g, 'UNION STATION', 0, 6.35, 7.42, 13.4, '#ffdc88')
  b.tube(0, 0, 10.5, 3.23, 0.5, gold)
  b.tube(0, 0, 10.77, 3.02, 0.14, 0xffe1a6, 'glow')
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    b.box(Math.sin(a) * 2.59, Math.cos(a) * 2.59, 10.88, 0.14, 0.46, 0.07, iron, 'wood', a)
  }
  b.box(0, -1.17, 10.94, 0.16, 2.64, 0.09, iron)
  b.box(-0.63, 0.42, 10.97, 0.18, 1.74, 0.09, iron, 'wood', -1)
  b.tube(0, 0, 11.06, 0.25, 0.14, 0x922823)
}

export const landmarks = { 2: bank, 9: hotel, 11: club, 16: station }

// Narrow brick homes share a stoop and a pitched roof line.
export function rowHouses(b, id) {
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 5.34
    const h = 4.7 + ((id + i) % 3) * 0.54
    b.box(x, 0, h / 2, 5.28, 17.8, h, [0x903c30, 0x806458, 0x974f36, 0xb37c57][i])
    for (const s of sides) {
      b.box(x + s * 1.3, 0, h + 0.45, 2.91, 18.1, 0.22, i % 2 ? 0x384657 : 0x505563, 'wood', 0, 0, -s * 0.43)
      b.box(x, 8.98 * s, 1.3, 1.26, 0.19, 2.28, 0x2d4747)
      b.box(x, 9.42 * s, 0.41, 1.98, 1.06, 0.54, 0x94796d)
      for (const dx of sides) {
        for (const z of [1.69, 3.78]) {
          b.box(x + dx * 1.61, s * 8.97, z, 1.04, 0.19, 1.45, iron)
          b.box(x + dx * 1.61, s * 9.1, z, 0.86, 0.09, 1.21, i % 3 ? 0xffb563 : 0x618093, 'glow')
        }
        b.box(x - 1.09, s * 4.88, h + 1, 1.52, 2.3, 0.33, 0x292a37)
        b.box(x - 1.09, s * 4.88, h + 1.21, 1.23, 2.04, 0.15, 0x7395a3)
      }
    }
    b.box(x + 1.55, 2.25, h + 1.06, 0.77, 1.56, 2.5, 0x9c4d38)
    b.box(x + 1.55, 2.25, h + 2.31, 0.93, 1.67, 0.16, stone)
  }
}

export function foundry(b, g, id) {
  b.box(0, 0, 2.05, 21.45, 17.88, 4, 0x79362b)
  windows(b, 21, 18, 4, 0xe98b40)
  b.box(0, 0, 4.2, 22, 18.24, 0.36, iron)
  for (let i = -2; i <= 2; i++) {
    b.box(-3.17, i * 3.42, 4.94, 14.75, 3.67, 0.25, 0x51606c, 'wood', 0, -0.33)
    b.box(-3.17, i * 3.42 + 1.64, 4.95, 14.7, 0.09, 1.08, 0xff943f, 'glow')
  }
  for (const s of sides) {
    const r = id === 22 ? 2.74 : 1.23
    b.tube(7.56, s * 4, 7.2, r, 5.9, id === 22 ? 0x9b8578 : 0x924838)
    for (let i = 0; i < 3; i++) b.tube(7.56, s * 4, 6 + i * 1.9, r + 0.08, 0.47, stone)
    b.tube(7.56, s * 4, 10.18, r * 0.82, 0.12, id === 22 ? 0x7c807e : iron)
  }
  sign(g, id === 22 ? 'GRAIN CO.' : 'IRON WORKS', -3, 0, 5.76, 10, '#ffc773')
}

export function streetcar() {
  const b = builder()
  const green = 0x177362
  b.box(0, 0, 0.44, 1.95, 8.18, 0.53, iron)
  b.box(0, 0, 1.06, 2.12, 8.11, 0.96, green)
  b.box(0, 0, 1.48, 2.16, 8.15, 0.12, gold)
  b.box(0, 0, 2.05, 2.06, 8.04, 1.08, 0xffda8e, 'glow')
  b.box(0, 0, 2.65, 2.18, 8.19, 0.2, stone)
  b.box(0, 0, 2.82, 2.27, 8.34, 0.16, green)
  b.box(0, 0, 2.94, 1.58, 6.4, 0.21, 0xf4c073)
  b.box(0, 0, 3.09, 1.65, 6.46, 0.17, 0xb29161)
  for (let i = -4; i <= 4; i++) {
    b.box(0, i, 2.06, 2.12, 0.14, 1.11, green)
    b.box(0, i * 0.72, 3.2, 1.51, 0.07, 0.08, iron)
  }
  for (const s of sides) {
    b.box(0, s * 4, 2.08, 2, 0.19, 0.79, 0xffd787, 'glow')
    b.box(0, s * 4, 2, 0.16, 0.22, 0.96, green)
    b.ball(0, s * 4.06, 1.02, 0.2, 0xffffb1, 'glow')
    b.box(0, 1.5 * s, 3.47, 0.09, 2.93, 0.1, gold, 'wood', 0, -0.22 * s)
  }
  const group = b.bake()
  halo(group, 0, 0, 0.025, 5, 12, 0x091420, 0.92, true, false)
  const lamp = halo(group, 0, 6.4, 0.04, 3.44, 8, 0xffbf66, 0.75)
  return { group, lamp }
}
