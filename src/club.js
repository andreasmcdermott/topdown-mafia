import { builder, canvasMap, halo, plane } from './geometry.js'

const brass = 0xdcb465
const wine = 0x81233e
const ink = 0x191526
const teal = 0x163d48

function inlay(c) {
  const rect = (x, y, w, d, color) => {
    c.fillStyle = color
    c.fillRect(x, y, w, d)
  }
  const edge = (x, y, w, d, color = '#b18d58', size = 0.04) => {
    c.strokeStyle = color
    c.lineWidth = size
    c.strokeRect(x, y, w, d)
  }
  function oval(x, y, w, h, color) {
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
  function fan(x, y, r, a = 0) {
    c.save()
    c.translate(x, y)
    c.scale(r, r)
    c.rotate(a)
    for (let k = -4; k <= 4; k++) {
      c.save()
      c.rotate(k * 0.337)
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(-0.125, -0.78)
      c.lineTo(0, -1)
      c.lineTo(0.125, -0.78)
      c.closePath()
      c.fillStyle = k % 2 ? '#8c663e' : '#be995d'
      c.fill()
      c.restore()
    }
    oval(0, 0, 0.24, 0.24, '#261933')
    oval(0, 0, 0.135, 0.135, '#e2bd70')
    c.restore()
  }
  const rug = (x, y, w, d, color) => {
    rect(x, y, w, d, color)
    for (const off of [0.035, 0.14, 0.31])
      edge(
        x + off,
        y + off,
        w - 2 * off,
        d - 2 * off,
        off === 0.035 ? '#211421' : '#b28c59',
        off === 0.14 ? 0.056 : 0.027,
      )
    for (let u = x + 0.66; u < x + w - 0.5; u += 0.72)
      for (let v = y + 0.66; v < y + d - 0.5; v += 0.72) {
        c.save()
        c.translate(u, v)
        c.rotate(Math.PI / 4)
        edge(-0.11, -0.11, 0.22, 0.22, '#eec79f29', 0.024)
        c.restore()
      }
  }
  const planks = (x, y, w, d) => {
    for (let row = 0; row * 0.32 < d; row++) {
      const z = y + row * 0.32
      for (let i = -1; i * 2 < w; i++) {
        const u = x + i * 2 + (row % 3) * 0.66
        rect(u, z, 1.99, 0.309, ['#794335', '#744337', '#663931', '#844e3b'][Math.floor(Math.random() * 4)])
        for (let j = 0; j < 8; j++)
          rect(u + Math.random(), z + Math.random() * 0.3, Math.random(), 0.013, '#37151f2e')
      }
    }
  }
  const stencil = (str, x, y, size, color) => {
    c.font = '600 ' + size + 'px "Barlow Condensed", sans-serif'
    c.fillStyle = color
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(str, x, y)
  }
  return { rect, edge, oval, fan, rug, planks, stencil }
}

export function clubFloor({ rooms, bounds }) {
  const w = bounds.right,
    d = bounds.bottom
  const scale = 64
  const texture = canvasMap(w * scale, d * scale, (c) => {
    c.scale(scale, scale)
    const { rect, edge, oval, fan, rug, planks, stencil } = inlay(c)
    for (const { x, y, w, h, name } of rooms) {
      c.save()
      c.beginPath()
      c.rect(x, y, w, h)
      c.clip()
      rect(x, y, w, h, '#211923')
      if (x === 48) {
        // Wet blue cobbles and a cast iron drain at the staff entrance.
        for (let j = 0; j < h / 0.35; j++)
          for (let i = -1; i < 9; i++)
            rect(
              x + i * 0.71 + (j % 2) * 0.355,
              y + j * 0.35,
              0.688,
              0.333,
              ['#384356', '#3c4859', '#374052', '#404457'][Math.floor(Math.random() * 4)],
            )
        for (let v = y + 1; v < y + h; v += 3) {
          rect(52, v, 0.76, 1.2, '#1a2439')
          for (let i = 0; i < 7; i++) rect(52.02, v + i * 0.169, 0.71, 0.043, '#657084')
        }
      } else if (name === 'Kitchen' || name === 'Supper Room') {
        const tile = name === 'Kitchen' ? 0.51 : 0.86
        for (let i = 0; i < w / tile; i++)
          for (let j = 0; j < h / tile; j++) {
            const color =
              name === 'Kitchen' ? ((i + j) % 4 ? '#768184' : '#75878a') : (i + j) % 2 ? '#a58b70' : '#3a3642'
            rect(x + i * tile, y + j * tile, tile - 0.021, tile - 0.021, color)
          }
      } else if (name === 'Distillery' || name === 'Bottle Store') {
        for (let i = 0; i < w; i++)
          for (let j = 0; j < h; j++) rect(x + i, y + j, 0.979, 0.979, (i + j) % 3 ? '#534945' : '#574745')
      } else planks(x, y, w, h)
      edge(x + 0.55, y + 0.55, w - 1.1, h - 1.1, '#bd935b')
      edge(x + 0.64, y + 0.64, w - 1.28, h - 1.28, '#ad8f65', 0.02)
      c.restore()
    }
    rug(4.92, 22.1, 3.16, 13.8, '#611f33')
    rug(13.75, 0.8, 20.5, 6.48, '#21354b')
    rug(35.9, 10.92, 11.2, 10.15, '#244041')
    rug(35.95, 22.94, 11.1, 8.47, '#243747')
    rug(14, 22.93, 20, 12.14, '#491b32')
    rug(21.47, 27, 5.06, 9, '#78253d')

    // The stage apron and the entrance share a blue and gold fan motif.
    oval(24, 24.8, 5.04, 3.28, '#231830')
    for (const [r, fill] of [
      [0.09, '#d8a460'],
      [0.18, '#622234'],
      [0.34, '#c19150'],
      [0.39, '#14243d'],
    ])
      oval(24, 24.8, 5.04 - r, 3.28 - r, fill)
    fan(24, 26, 2.65)
    for (const x of [21.2, 26.8]) fan(x, 26.3, 1.07)
    rect(20.4, 26.82, 7.2, 1.2, '#161b30')
    edge(20.4, 26.82, 7.2, 1.2, '#cf9e62', 0.075)
    stencil('T H E    B L U E B I R D', 24, 27.45, 0.714, '#f7d396')
    for (const x of [20.87, 27.13]) fan(x, 27.56, 0.32)
    fan(24, 34.3, 1.93)
    stencil('D E L I V E R I E S', 51, 27.45, 0.45, '#e3bd789e')
    stencil('B L U E B I R D    •    1 9 2 9', 6.5, 29.65, 0.32, '#efc379')
    edge(35.86, 5.4, 10.35, 1.7, '#c09359', 0.056)

    // Parquet sunburst and illuminated stair treads to the north gallery.
    rug(15, 9.1, 18, 11.8, '#20223b')
    for (const x of [18, 30])
      for (let k = 0; k < 6; k++) {
        rect(x - 1.21, 8.15 + k * 0.31, 2.42, 0.27, '#853140')
        rect(x - 1.21, 8.14 + k * 0.31, 2.42, 0.042, '#cb974a')
      }
    oval(24, 15, 4.06, 4.06, '#cb9a55')
    oval(24, 15, 3.97, 3.97, '#271823')
    c.save()
    c.translate(24, 15)
    for (let k = 0; k < 32; k++) {
      c.rotate(Math.PI / 16)
      c.beginPath()
      c.moveTo(0, 0)
      c.lineTo(-0.377, -3.84)
      c.lineTo(0.377, -3.84)
      c.fillStyle = k % 2 ? '#925637' : '#b87743'
      c.fill()
    }
    c.restore()
    oval(24, 15, 1.74, 1.74, '#d9a361')
    oval(24, 15, 1.62, 1.62, '#18344b')
    fan(24, 15, 1.36)
    fan(24, 15, 1.36, Math.PI)
    for (const [u, z] of [
      [18, 15],
      [30, 15],
      [41.5, 16.2],
      [41.5, 28.4],
    ])
      fan(u, z, 0.82)

    for (let i = 0; i < 48000; i++)
      rect(Math.random() * w, Math.random() * d, 0.07, 0.018, i % 2 ? '#1404131e' : '#ffe7ae17')
    for (const { x, y, w, h } of rooms) {
      for (const [u, z, length, angle] of [
        [x, y, w, 0],
        [x + w, y, h, Math.PI / 2],
        [x + w, y + h, w, Math.PI],
        [x, y + h, h, -Math.PI / 2],
      ]) {
        c.save()
        c.translate(u, z)
        c.rotate(angle)
        const shade = c.createLinearGradient(0, 0, 0, 1.45)
        shade.addColorStop(0, '#070515bd')
        shade.addColorStop(1, '#07051500')
        rect(0, 0, length, 1.45, shade)
        c.restore()
      }
    }
  })
  const floor = plane(texture, w, d, w / 2, d / 2, 0)
  floor.material.transparent = false
  floor.material.depthWrite = true
  return floor
}

export function clubProp(b, r) {
  const { x, y, w, h, kind } = r
  if (kind === 'wall') {
    const v = w < h,
      len = Math.max(w, h)
    const strip = (z, size, depth, tint, mat) =>
      b.box(x, y, z, v ? depth : len, v ? len : depth, size, tint, mat)
    const alley = x >= 48
    strip(0.65, 1.3, 0.32, alley ? 0x4a3e47 : teal)
    strip(0.16, 0.22, 0.36, ink)
    strip(1.15, 0.06, 0.365, brass, 'gold')
    strip(1.29, 0.13, 0.405, ink)
    strip(1.356, 0.013, 0.21, alley ? 0x696878 : 0x89643f)
    const count = Math.ceil(len / 2.08)
    for (let i = 0; i < count; i++) {
      const shift = len * ((i + 0.5) / count - 0.5)
      const u = v ? x : x + shift,
        z = v ? y + shift : y
      b.box(u, z, 0.72, 0.41, 0.41, 1.31, alley ? 0x4a4854 : ink)
      b.box(u, z, 1.38, 0.425, 0.425, 0.045, brass, 'gold')
      b.box(u, z, 1.42, 0.22, 0.22, 0.06, teal, 'wood', Math.PI / 4)
    }
  } else if (r.plates) {
    const kitchen = y < 22 && x < 13
    b.box(x, y, 0.56, w - 0.28, h - 0.19, 1.12, kitchen ? 0x4a5960 : 0x63203a)
    b.box(x, y, 1.05, w, h, 0.055, brass, 'gold')
    b.box(x, y, 1.125, w, h, 0.105, kitchen ? 0x83949e : 0xe1c593)
    if (!kitchen) b.box(x, y, 1.178, w, 0.65, 0.008, wine)
  } else if (r.range) {
    // Black iron range, copper stockpots and cast-iron burners.
    b.box(x, y, 0.58, w, h, 1.16, ink)
    b.box(x, y, 1.17, w, h, 0.07, 0x474e53)
    b.box(x - 0.6, y, 1.42, 0.08, h, 0.56, ink)
    for (let i = 0; i < 4; i++) {
      const v = y + (i - 1.5) * 1.17
      b.tube(x, v, 1.23, 0.49, 0.083, ink)
      b.tube(x, v, 1.28, 0.396, 0.047, 0xe85532, 'glow')
      if (i !== 2) {
        b.tube(x, v, 1.49, 0.36, 0.41, 0xca6a33, 'gold')
        b.tube(x, v, 1.71, 0.38, 0.04, brass, 'gold')
        b.tube(x, v, 1.73, 0.32, 0.024, i ? 0x915237 : 0xa88749)
        b.box(x + 0.42, v, 1.6, 0.16, 0.27, 0.05, ink)
      } else for (let j = 0; j < 4; j++) b.box(x, v, 1.32, 0.85, 0.048, 0.04, ink, 'wood', (j * Math.PI) / 4)
    }
  } else if (r.safe) {
    // Open ledger with a perforated, red-edged ticket across the right leaf.
    b.box(x, y, 0.77, w, h, 1.54, ink)
    b.box(x, y, 1.55, w, h, 0.09, 0x3b4243)
    b.box(x, y, 1.615, 1.19, 0.89, 0.04, 0x74371d)
    for (const side of [-1, 1]) {
      b.box(x + side * 0.28, y, 1.669, 0.52, 0.82, 0.067, 0xf9dfa6)
      for (let i = -3; i <= 3; i++) b.box(x + side * 0.28, y + i * 0.094, 1.71, 0.36, 0.014, 0.008, ink)
    }
    b.box(x + 0.3, y - 0.09, 1.723, 0.65, 0.31, 0.012, 0xb32424, 'wood', 0.41)
    b.box(x + 0.3, y - 0.09, 1.738, 0.57, 0.22, 0.012, 0xf0b34e, 'wood', 0.41)
  } else if (r.still) {
    b.tube(x, y, 0.2, 0.74, 0.4, ink)
    b.piece('vase', x, y, 0.73, 0.72, 0.72, 1.09, 0xce7534, 'gold')
    b.piece('prism', x, y, 1.53, 0.73, 0.73, 0.62, 0xcb6c2d, 'gold')
    for (const z of [0.46, 0.9, 1.25]) b.tube(x, y, z, 0.735, 0.064, brass, 'gold')
    b.tube(x, y, 1.91, 0.125, 0.61, brass, 'gold')
    b.tube(x, y, 2.21, 0.18, 0.092, 0x8c502b)
    b.tube(x, y + 0.41, 1.66, 0.17, 0.24, brass, 'gold')
    b.tube(x, y + 0.41, 1.79, 0.14, 0.025, 0xedd6a2)
    b.box(x, y + 0.408, 1.817, 0.18, 0.027, 0.015, 0x991414, 'wood', -0.75)
  } else if (kind === 'bar') {
    b.box(x, y, 0.53, w - 0.14, h - 0.2, 1.05, teal)
    for (let i = 0; i < w; i++) b.box(x - w / 2 + 0.12 + i, y, 0.54, 0.065, h - 0.14, 1, brass, 'gold')
    b.box(x, y, 1.01, w, h, 0.092, brass, 'gold')
    b.box(x, y, 1.114, w, h, 0.127, 0x28162a)
    b.box(x, y, 1.18, w - 0.17, h - 0.17, 0.008, 0x5a372b)
  } else if (r.secret) {
    b.box(x, y, 0.78, w, h - 0.13, 1.56, ink)
    for (let i = 0; i < 14; i++) {
      const u = x - w / 2 + 0.18 + i * 0.2
      for (let j = 0; j < 3; j++) {
        const top = 0.38 + j * 0.47
        b.box(u, y, top, 0.175, h, 0.38, [teal, wine, 0x57341d][(i + j) % 3])
        b.box(u, y, top + 0.09, 0.15, h + 0.02, 0.035, brass, 'gold')
      }
    }
    for (const z of [0.11, 0.61, 1.1, 1.58]) b.box(x, y, z, w, h + 0.05, 0.088, brass, 'gold')
    b.box(x, y + h / 2 + 0.05, 1.2, 0.4, 0.09, 0.4, 0xffc463, 'glow', 0, 0, Math.PI / 4)
  } else return false
  return true
}

// Cover the street side of the threshold. The crowd runs fully underneath
// before retiring, while the south wall still bounds the combat area.
function frontExit(scene, b, { entrances, bounds }) {
  const x = entrances.front[0]
  const y = bounds.bottom
  for (const side of [-1, 1]) {
    const post = x + side * 2.35
    b.box(post, y, 1.26, 0.25, 0.52, 2.52, teal)
    b.box(post, y - 0.28, 1.26, 0.13, 0.04, 2.5, brass, 'gold')
    halo(scene, post, y - 0.14, 1.8, 2.3, 2.3, 0xffac42, 0.7)
  }
  b.box(x, y + 0.87, 2.56, 5.12, 2.32, 0.24, ink)
  for (const side of [-1, 1]) {
    b.box(x + side * 2.48, y + 0.87, 2.7, 0.09, 2.29, 0.07, brass, 'gold')
    for (let i = 0; i < 6; i++) b.ball(x + side * (1.1 + i * 0.23), y + 0.19, 2.71, 0.055, 0xffdf93, 'glow')
  }
  b.box(x, y - 0.22, 2.7, 5.05, 0.08, 0.07, brass, 'gold')
  // Recessed teal panels and a fluted brass edge on the awning.
  for (let i = -5; i <= 5; i++) {
    b.box(x + i * 0.44, y + 1.22, 2.68, 0.42, 1.25, 0.04, i % 2 ? 0x143239 : 0x1b4144)
  }
  for (const edge of [0.56, 1.9]) b.box(x, y + edge, 2.7, 4.9, 0.034, 0.04, brass, 'gold')
  const sign = canvasMap(320, 104, (c) => {
    const { rect, edge, stencil } = inlay(c)
    rect(0, 0, 320, 104, '#134339')
    edge(4, 4, 312, 96, '#e7b662', 6)
    stencil('E X I T', 160, 52, 72, '#fff1c1')
  })
  scene.add(plane(sign, 1.82, 0.59, x, y + 0.2, 2.71, true, false))
}

export function clubScene(scene, game) {
  const b = builder()
  frontExit(scene, b, game.map)
  // The upper gallery has a brass balustrade between the two staircases.
  for (let i = -11; i <= 11; i++) {
    const x = 24 + i * 0.4
    b.tube(x, 8, 1.58, 0.042, 0.46, brass, 'gold')
    b.ball(x, 8, 1.61, 0.074, brass, 'gold')
  }
  b.box(24, 8, 1.85, 9.36, 0.16, 0.13, brass, 'gold')
  b.piece('cylinder', 40.85, 4, 2.16, 0.074, 0.074, 6.91, 0xda8a45, 'gold', 0, 0, Math.PI / 2)
  for (const x of [38.5, 39.75, 41.95, 43.2])
    b.piece('cylinder', x, 4, 2.16, 0.119, 0.119, 0.155, brass, 'gold', 0, 0, Math.PI / 2)
  halo(scene, 43.87, 9, 1.79, 2.4, 2, 0xffb347, 0.57)
  // Pleated velvet backdrop, bulb rim and a silver radio microphone.
  for (let i = -16; i <= 16; i++) {
    b.box(24 + i * 0.29, 22.33, 1.04, 0.31, 0.3, 2.07, i % 2 ? 0x62243d : wine, 'wood', i % 2 ? 0.31 : -0.31)
    b.ball(24 + i * 0.29, 22.5, 2.04, 0.072, 0xffd382, 'glow')
  }
  b.tube(24, 26.16, 0.043, 0.23, 0.08, ink)
  b.tube(24, 26.16, 0.74, 0.029, 1.43, brass, 'gold')
  b.tube(24, 26.16, 1.5, 0.105, 0.29, 0xbfc4c0)
  for (let i = -2; i <= 2; i++) b.tube(24, 26.16, 1.5 + i * 0.043, 0.109, 0.016, ink)
  // Carved double bass with bridge, fingerboard and four strings.
  const bass = builder()
  bass.piece('orb', 0, 0, 0.58, 0.42, 0.17, 0.44, 0xa14d20)
  bass.piece('orb', 0, 0, 0.97, 0.32, 0.16, 0.3, 0xbe6b2f)
  bass.box(0, 0, 1.35, 0.103, 0.13, 1.46, 0x482727)
  bass.box(0, 0.08, 1.49, 0.084, 0.061, 1.04, ink)
  bass.box(0, 0.177, 0.68, 0.25, 0.049, 0.067, 0xe9ca8e)
  for (let i = 0; i < 4; i++) {
    bass.box((i - 1.5) * 0.023, 0.207, 1.14, 0.009, 0.01, 1.47, 0xd59f6b)
    bass.ball((i % 2 ? 1 : -1) * 0.077, 0, 1.88 + i * 0.045, 0.041, brass, 'gold')
  }
  const instrument = bass.bake()
  instrument.position.set(26.88, 0.04, 25.63)
  scene.add(instrument)
  b.box(24, 22.59, 1.97, 9.72, 0.067, 0.09, brass, 'gold')
  for (const x of [20, 28])
    for (const side of [-1, 1])
      halo(scene, x + side * 0.5, 25.7, 0.016, 5, 6, side === 1 ? 0x953960 : 0x0e79bd, 0.61)
  for (let i = 0; i < 26; i++) b.ball(20.47 + i * 0.282, 28, 0.039, 0.046, 0xffdb8d, 'glow')
  scene.add(b.bake())
  const spots = [0x276dff, 0xeb4777, 0xffb84e].map((color) =>
    halo(scene, 24, 25, 0.025, 5.5, 5.5, color, 0.7),
  )
  const steam = [-1.5, -0.5, 1.5].map((i) => halo(scene, 1, 15.37 + i * 1.17, 1.8, 1, 1, 0xffefd2, 0.2))
  return (g = game) => {
    const time = g.time
    steam.forEach((puff, i) => {
      const t = (time * 0.8 + i / 3) % 1
      puff.position.set(1 + 0.16 * Math.sin(time * 4 + i), 1.74 + t * 1.65, puff.position.z)
      puff.material.opacity = 0.49 * Math.sin(t * Math.PI)
      puff.scale.setScalar(0.52 + t)
    })
    instrument.rotation.z = g.panic ? -0.09 : 0.042 * Math.sin(time * 7)
    for (const [i, o] of spots.entries()) {
      o.visible = !g.panic
      o.position.x = 24 + (i - 1) * 2.8 + Math.sin(time * 1.54 + i * 2.3) * 1.1
      o.position.z = 25.5 + Math.cos(time * 2 + i) * 0.78
    }
  }
}
