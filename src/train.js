import * as T from 'three'
import { builder, canvasMap, plane, halo, sun } from './geometry.js'
import { aisle, breadth, coaches, windows } from './express.js'

const gold = 0xe7b661,
  iron = 0x182332,
  oak = 0x512927

function carriageFloor(c, i) {
  const tex = canvasMap(1400, 740, (ctx) => {
    ctx.scale(100, 100)
    const paint = (color, ...args) => {
      ctx.fillStyle = color
      ctx.fillRect(...args)
    }
    const outline = (color, size, ...args) => {
      ctx.strokeStyle = color
      ctx.lineWidth = size
      ctx.strokeRect(...args)
    }
    paint('#321d24', 0, 0, 14, breadth)
    if (i === 2) {
      for (let j = 0; j < 12; j++)
        for (let k = 0; k < 22; k++)
          paint((j + k) % 2 ? '#44414a' : '#ad9580', k * 0.67, j * 0.67, 0.65, 0.65)
    } else {
      for (let j = 0; j < 25; j++)
        for (let k = -1; k < 7; k++)
          paint(
            ['#734135', '#7b4a38', '#91543c', '#764632'][(k + j * 3 + 1) % 4],
            k * 2.36 + (j % 3) * 0.81,
            j * 0.3,
            2.34,
            0.28,
          )
    }
    if (i !== 0 && i !== 3) {
      const half = i === 5 ? 2.99 : 1.19
      paint(['', '#27394a', '#762432', '', '#204740', '#7a2735'][i], 0, aisle - half, 14, half * 2)
      for (const sign of [-1, 1])
        for (const t of [0.09, 0.19, 0.28])
          paint('#d5a45b', 0, aisle + sign * (half - t), 14, t === 0.19 ? 0.044 : 0.016)
      for (let x = 0.5; x < 14; x += 1) {
        ctx.save()
        ctx.translate(x, aisle)
        ctx.rotate(Math.PI / 4)
        outline('#d5a45b48', 0.028, -0.31, -0.31, 0.62, 0.62)
        paint('#e1c2856e', -0.075, -0.075, 0.15, 0.15)
        ctx.restore()
      }
    } else {
      for (const side of [-1, 1])
        for (let j = 0; j < 28; j++) paint('#edc8798a', j * 0.5, aisle + 1.14 * side, 0.36, 0.07)
    }
    if (i === 0 || i === 3 || i === 5) {
      ctx.font = '600 0.46px "Barlow Condensed"'
      ctx.textAlign = 'center'
      ctx.fillStyle = '#ffe7a8b8'
      const [title, x] = { 0: ['P. M.   RAIL', 2.64], 3: ['U. S.   MAIL', 4.2], 5: ['PRIVATE', 3.4] }[i]
      ctx.fillText(title, x, 2.18)
    }
    for (let j = 0; j < 13000; j++)
      paint(
        j % 2 ? '#180e172c' : '#ffc28213',
        Math.random() * 14,
        Math.random() * 7.4,
        0.02 + Math.random() * 0.12,
        0.012,
      )
    for (const y of [0, breadth]) {
      const grad = ctx.createLinearGradient(0, y, 0, y === 0 ? 1.15 : breadth - 1.15)
      grad.addColorStop(0, '#0d0f22e6')
      grad.addColorStop(1, '#0d0f2200')
      paint(grad, 0, y, 14, y === 0 ? 1.15 : -1.15)
    }
  })
  const tile = plane(tex, 14, breadth, c.x + 7, aisle, 0)
  tile.material.transparent = false
  tile.material.depthWrite = true
  return tile
}
function carBody(b, c) {
  const x = c.x + 7
  b.box(x, aisle, -0.34, 14, breadth + 0.23, 0.61, c.color)
  for (const side of [-1, 1]) {
    const y = side < 0 ? 0 : breadth
    b.box(x, y, 0.28, 14, 0.31, 0.56, c.color)
    for (const h of [-0.45, 0.07, 0.53, 1.44]) b.box(x, y, h, 14, 0.368, 0.057, gold, 'gold')
    b.box(x, y, 1.53, 14, 0.34, 0.13, c.color)
    for (let k = 0; k < 8; k++) {
      const u = c.x + 2 * k
      b.box(u, y, 1, 0.44, 0.34, 0.93, c.color)
      for (const end of [-1, 1]) b.box(u + end * 0.215, y, 1, 0.034, 0.34, 0.91, gold, 'gold')
    }
    for (const offset of [-5, -3.66, 3.66, 5]) {
      b.tube(x + offset, y, -0.95, 0.58, 0.28, iron, 'wood', Math.PI / 2)
      b.tube(x + offset, y, -0.95, 0.33, 0.31, 0x72656a, 'wood', Math.PI / 2)
    }
    if (c === coaches.at(-1)) continue
    const q = c.end + 1.5
    b.box(c.end, aisle + side * 2.57, 0.74, 0.26, 2.26, 1.48, c.color)
    b.box(c.end, aisle + side * 2.57, 1.51, 0.26, 2.26, 0.06, gold)
    b.box(q, aisle + side * 0.76, -0.12, 3, 1.52, 0.22, 0x504745)
    for (let k = -7; k <= 7; k++) b.box(q + k * 0.2, aisle + side * 0.76, 0, 0.12, 1.52, 0.035, 0x806f63)
    for (const h of [0.18, 0.91]) b.box(q, aisle + side * 1.53, h, 3, 0.092, 0.09, gold)
    for (const dx of [-1.35, -0.18, 0.18, 1.35])
      b.box(q + dx, aisle + side * 1.53, 0.47, 0.1, 0.1, 0.94, iron)
  }
}
// A red pair of markers on the brake van and a coal tender beyond the private coach.
function trainEnds(scene, b) {
  const front = coaches.at(-1).end
  for (const side of [-1, 1]) {
    const y = aisle + side * 2.76
    b.box(-0.36, y, 0.14, 0.62, 0.63, 0.84, iron)
    b.tube(-0.47, y, 0.77, 0.212, 0.43, 0xff4f26, 'glow')
    b.tube(-0.47, y, 1.02, 0.24, 0.105, iron)
    halo(scene, -0.47, y, 1.21, 2.6, 2.6, 0xff3925, 0.93)
    b.box(front + 4.6, y, 0.22, 7.1, 0.29, 2.27, iron)
    b.box(front + 4.6, y, 1.39, 7.1, 0.3, 0.08, gold, 'gold')
  }
  for (const x of [-0.52, front + 0.6]) b.box(x, aisle, -0.42, 1.44, 0.6, 0.52, iron)
  b.box(front + 4.6, aisle, 0.07, 7.1, 5.47, 1.26, iron)
  for (const dx of [1.17, 8]) b.box(front + dx, aisle, 0.96, 0.29, 5.46, 0.84, iron)
  for (let i = 0; i < 9; i++)
    for (let j = -3; j <= 3; j++) {
      const h = 1.45 - 0.13 * Math.abs(j) + 0.17 * Math.sin(i + j)
      b.piece(
        'orb',
        front + 1.8 + i * 0.72,
        aisle + j * 0.711,
        h,
        0.62,
        0.59,
        0.48,
        (i + j) % 3 ? 0x202436 : 0x36384c,
      )
    }
}

function luggage(b, { x, y }) {
  for (let i = 0; i < 3; i++) {
    const h = 0.27 + i * 0.52,
      w = 1.25 - i * 0.08
    b.box(x, y, h, w, 0.96, 0.5, [0x78362e, 0x265456, 0xa96332][i])
    b.box(x, y, h + 0.095, w + 0.02, 0.976, 0.034, oak)
    for (const side of [-1, 1]) {
      b.box(x + w * 0.31 * side, y, h, 0.083, 0.981, 0.519, oak)
      b.box(x + w * 0.31 * side, y, h + 0.27, 0.115, 0.153, 0.028, gold)
    }
    b.box(x, y + 0.5, h, 0.32, 0.085, 0.07, gold, 'gold')
  }
  b.box(x + 0.14, y, 1.569, 0.25, 0.18, 0.02, 0xffe5ad, 'wood', -0.34)
}
function berth(b, { x, y, w }) {
  b.box(x, y, 0.32, w, 1.08, 0.58, oak)
  b.box(x, y, 0.59, w, 1.04, 0.12, 0xe6d3ae)
  b.box(x + 0.44, y, 0.66, w - 1.02, 1.1, 0.14, 0x387074)
  b.box(x - w / 2 + 0.46, y, 0.74, 0.66, 0.9, 0.23, 0xffebc1)
  b.box(x - w / 2 + 1, y, 0.74, 0.36, 1.05, 0.04, 0xeee4cb)
  b.box(x, y - 0.49, 0.85, w, 0.12, 0.38, oak)
  for (const side of [-1, 1]) b.box(x + side * (w / 2 - 0.07), y, 0.47, 0.14, 1.12, 0.94, 0x9c6c3f)
}
function dining(b, { x, y, w, h }) {
  for (const side of [-1, 1]) {
    b.tube(x + side * w * 0.33, y, 0.61, 0.094, 1.17, gold, 'gold')
    b.tube(x + side * w * 0.33, y, 0.11, 0.34, 0.16, iron)
  }
  b.box(x, y, 1.1, w, h, 0.16, 0xefdec7)
  for (const side of [-1, 1]) {
    b.box(x, y + (side * h) / 2, 0.94, w, 0.04, 0.45, 0xe6d2b6)
    b.box(x + side * (w / 2 - 0.12), y, 1.19, 0.055, h, 0.017, 0xa03538)
  }
}
function paneView(scene) {
  const b = builder()
  b.box(0, 0, 1, 1.54, 0.105, 0.88, 0x63a9ad, 'glow')
  for (const x of [-0.5, -0.3]) b.box(x, 0, 1, 0.081, 0.121, 0.85, 0xb5e4d9, 'glow', 0, 0, -0.36)
  const part = b.bake(false).children[0]
  const mesh = new T.InstancedMesh(part.geometry, part.material, windows.length)
  mesh.frustumCulled = false
  scene.add(mesh)
  const m = new T.Matrix4()
  let previous, count
  return (game) => {
    if (game === previous && count === game.brokenWindows?.size) return
    previous = game
    count = game.brokenWindows?.size
    mesh.count = 0
    windows.forEach((p, i) => {
      if (!game.brokenWindows?.has(i)) mesh.setMatrixAt(mesh.count++, m.makeTranslation(p.x, 0, p.y))
    })
    mesh.instanceMatrix.needsUpdate = true
  }
}

export function train(scene, game, decorate) {
  const props = new Map(),
    surfaces = new T.Group()
  const key = sun(scene, -12, 23, -8, 2.45, 16)
  key.color.setHex(0xffdbb2)
  key.shadow.mapSize.set(1280, 1280)
  scene.add(surfaces, new T.HemisphereLight(0xc5ddff, 0x4f5f89, 0.85))
  const panes = paneView(scene)
  const bodies = coaches.map((c, i) => {
    const b = builder()
    carBody(b, c)
    scene.add(carriageFloor(c, i))
    return b
  })
  for (const r of game.solid) {
    if (r.frame) continue
    const small = Number.isFinite(r.hp)
    const b = small ? builder() : bodies[Math.min(bodies.length - 1, Math.floor(r.x / 17))]
    if (r.luggage) luggage(b, r)
    else if (r.berth) berth(b, r)
    else if (r.plates) dining(b, r)
    else decorate(b, r)
    if (small) {
      const mesh = b.bake()
      scene.add(mesh)
      halo(mesh, r.x, r.y, 0.013, r.w + 1.3, r.h + 1.2, 0x050206, 0.88, true, false)
      props.set(r.x + ':' + r.y, mesh)
    }
  }
  const ends = builder()
  trainEnds(scene, ends)
  scene.add(ends.bake())
  for (const b of bodies) surfaces.add(b.bake())
  const doors = game.panels.map(() => {
    const b = builder()
    b.box(0, 0, 0.7, 1.2, 0.2, 1.4, oak)
    b.box(0, 0, 1.05, 0.92, 0.22, 0.52, 0x497279)
    b.box(0, 0, 1.41, 1.2, 0.23, 0.067, gold, 'gold')
    const mesh = b.bake()
    scene.add(mesh)
    return mesh
  })
  const track = landscape()
  const rear = new T.OrthographicCamera()
  const size = new T.Vector2()
  const gate = builder()
  for (const h of [0.18, 0.9]) gate.box(0, aisle, h, 0.12, 3.13, 0.1, gold)
  const barrier = gate.bake()
  scene.add(barrier)
  return {
    props,
    surfaces,
    focusShadows(cam, x, y) {
      key.target.position.set(x, 0, y)
      key.position.set(x - 12, 23, y - 8)
      track.move(game.time, x)
    },
    update(_, g) {
      game = g
      barrier.visible = !!game.trainCut
      barrier.position.x = (game.trainCut || 0) + 0.07
      panes(g)
      game.panels.forEach((leaf, i) => {
        doors[i].position.set(leaf.x, 0, leaf.y)
        doors[i].rotation.y = -leaf.angle
      })
    },
    render(renderer, cam) {
      renderer.render(track.scene, cam)
      renderer.autoClear = false
      renderer.clearDepth()
      const left = cam.position.x - cam.right
      const cut = game.trainCut
      if (cut > left) {
        // The overhead camera looks squarely across the coupler. Slide a clipped
        // second view of the old car away, including bodies, lamps and debris.
        const width = renderer.getSize(size).x
        const px = width / (cam.right * 2)
        const edge = Math.round((cut - left) * px)
        const travel = 3.6 * (game.time - game.uncoupledAt) ** 2
        renderer.setScissorTest(true)
        renderer.setScissor(edge, 0, width - edge, size.y)
        renderer.render(scene, cam)
        const end = Math.round(edge - travel * px)
        if (end > 0) {
          rear.copy(cam)
          rear.position.x += travel
          renderer.setScissor(0, 0, end, size.y)
          renderer.shadowMap.autoUpdate = false
          renderer.render(scene, rear)
          renderer.shadowMap.autoUpdate = true
        }
        renderer.setScissorTest(false)
      } else renderer.render(scene, cam)
      renderer.autoClear = true
    },
  }
}

// The world slides beneath the train. Tile a short stretch of line instead of
// shifting the actors, their collision bodies and all the loose tabletop pieces.
function landscape() {
  const scene = new T.Scene()
  scene.background = new T.Color(0x142d43)
  const moon = sun(scene, -10, 8, 4, 1.44)
  moon.castShadow = false
  moon.color.setHex(0x9eb6ee)
  scene.add(new T.HemisphereLight(0xc5ddff, 0x4f5f89, 1.35))
  const backdrop = canvasMap(3072, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#173042'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 4000; i++) {
      ctx.fillStyle = i % 4 ? '#3970906a' : '#8eafc960'
      ctx.fillRect(Math.random() * w, Math.random() * h, Math.random() * 55 + 3, Math.random() * 3 + 1)
    }
  })
  backdrop.wrapS = backdrop.wrapT = T.RepeatWrapping
  backdrop.repeat.set(3, 2)
  const river = plane(backdrop, 192, 48, 0, aisle, -4, true, false)
  scene.add(river)
  const span = 72
  const b = builder()
  const scenery = new T.Group()
  b.box(0, aisle, -2.1, span, 8.7, 0.75, 0x484960)
  for (let i = -45; i < 45; i++) {
    b.box(i * 0.8, aisle, -1.66, 0.34, 5.5, 0.24, 0x704639)
    for (const side of [-1, 1]) {
      b.box(i * 0.8, aisle + side * 4, -1.32, 0.72, 0.75, 0.17, 0x3e5063)
      b.box(i * 0.8, aisle + side * 4, -1.215, 0.061, 0.74, 0.08, 0x6c7697)
    }
  }
  // One third of the strip crosses the river on a riveted steel bridge.
  b.box(-12, aisle, -2.42, 48, 23, 0.85, 0x213845)
  for (const side of [-1, 1]) {
    b.box(0, aisle + side * 1.9, -1.4, span, 0.14, 0.22, 0x9da9ba)
    const z = aisle + side * 4.36
    for (let j = 0; j < 320; j++) {
      const x = -36 + 48 * Math.random(),
        y = aisle + side * (4.52 + Math.random() * 5.7)
      b.box(x, y, -1.99, 0.2 + Math.random() * 0.71, Math.random() * 0.3, 0.05, j % 3 ? 0x3c5764 : 0x192534)
    }
    // Low-poly pines, ballast and telegraph poles flank the embankment.
    for (let i = 0; i < 17; i++) {
      const x = -34.5 + i * 2.63,
        y = z + side * (1.38 + 1.6 * Math.random())
      const h = 1.62 + Math.random() * 1.4
      b.tube(x, y, -1.46, 0.122, 1.22, 0x3b2224)
      for (let j = 0; j < 3; j++)
        b.piece(
          'prism',
          x,
          y,
          -1.42 + h * (0.26 + j * 0.23),
          1.24 - j * 0.24,
          1.24 - j * 0.24,
          h * 0.68,
          [0x102536, 0x214349, 0x335e60][j],
        )
    }
    for (let i = -2; i < 1; i++) {
      const x = i * 16 + 1.3,
        y = z + side * 0.86
      b.tube(x, y, -0.26, 0.13, 3.65, 0x55392f)
      b.box(x, y, 1.24, 0.2, 1.64, 0.15, 0x5c4d3f)
      for (const q of [-0.6, 0, 0.6]) b.tube(x, y + q, 1.38, 0.08, 0.18, 0xcccabd)
      b.box(x, y - side * 0.81, 1.39, 0.28, 0.22, 0.29, 0xffb859, 'glow')
      halo(scenery, x, y - side * 0.81, 1.67, 2.7, 2.7, 0xff8e35, 0.67)
    }
    for (const h of [-1.7, -0.46]) b.box(24, z, h, 24, 0.25, 0.2, 0x607692)
    for (let j = 0; j < 8; j++) {
      const x = 12 + j * 3
      b.box(x, z, -1.1, 0.22, 0.27, 1.34, 0x304158)
      b.box(x + 1.5, z, -1.1, 3.2, 0.15, 0.14, 0x8294a2, 'wood', 0, 0, j % 2 ? 0.39 : -0.39)
      if (j % 2) continue
      b.tube(x, z, -0.06, 0.13, 0.61, iron)
      b.ball(x, z, 0.29, 0.19, 0xff5833, 'glow')
      halo(scenery, x, z, 0.55, 2.1, 2.1, 0xff3d0b, 0.84)
    }
  }
  scenery.add(b.bake(false))
  const track = [scenery, scenery.clone(), scenery.clone()]
  scene.add(...track)
  return {
    scene,
    move(t, x) {
      const distance = t * 13.8
      const phase = Math.round((x + distance) / span) * span - distance
      for (const [i, strip] of track.entries()) strip.position.x = phase + (i - 1) * span
      river.position.x = x
      backdrop.offset.x = (x + distance) / 64
    },
  }
}
