import { builder, halo } from './geometry.js'

const brass = 0xe5b661

export function barrel(b, x, y) {
  b.tube(x, y, 0.69, 0.452, 1.36, 0xa22922)
  for (const h of [0.07, 0.4, 1, 1.33]) b.tube(x, y, h, 0.47, 0.065, 0x33262a)
  b.tube(x, y, 0.71, 0.46, 0.19, 0xedac4a)
  b.tube(x, y, 1.386, 0.415, 0.045, 0xd03828)
  b.tube(x + 0.26, y - 0.15, 1.42, 0.068, 0.05, brass, 'gold')
  for (const a of [-1, 1]) b.box(x, y, 1.42, 0.52, 0.086, 0.018, 0xffde89, 'glow', (a * Math.PI) / 4)
}

export function mirror(b, x, y, w, d) {
  const v = d > w
  const edge = Math.max(w, d)
  const strip = (length, depth, height, h, tint, mat) =>
    b.box(x, y, height, v ? depth : length, v ? length : depth, h, tint, mat)
  const thickness = Math.min(w, d)
  strip(edge, thickness, 1.02, 1.32, brass, 'gold')
  strip(edge - 0.14, thickness + 0.025, 1.02, 1.14, 0x87bfc7)
  strip(edge - 0.18, thickness + 0.035, 1.33, 0.1, 0xd8faff, 'glow')
  strip(edge - 0.1, thickness - 0.03, 1.69, 0.04, 0xb7efff, 'glow')
  for (let i = 0; i < edge; i += 0.58) {
    const k = i - edge / 2
    b.box(
      x + (v ? 0 : k),
      y + (v ? k : 0),
      1.02,
      v ? thickness + 0.06 : 0.045,
      v ? 0.045 : thickness + 0.06,
      1.21,
      brass,
      'gold',
    )
  }
}

// Hollow spokes leave the floor readable as guards move underneath.
export function chandeliers(scene, game) {
  const lights = game.overhead.map(({ x, y }) => {
    const b = builder()
    b.tube(0, 0, 0.39, 0.035, 1.05, brass, 'gold')
    b.piece('vase', 0, 0, 0, 0.22, 0.22, 0.24, brass, 'gold')
    b.ball(0, 0, -0.15, 0.14, 0xffedc6, 'glow')
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4,
        u = Math.cos(a) * 0.66,
        v = Math.sin(a) * 0.66
      b.box(u / 2, v / 2, 0, 0.7, 0.052, 0.055, brass, 'gold', -a)
      b.tube(u, v, 0.06, 0.128, 0.085, brass, 'gold')
      b.piece('vase', u, v, 0.18, 0.092, 0.092, 0.22, 0xffd586, 'glow', 0, Math.PI)
      b.ball(u, v, 0.3, 0.055, 0xfffadd, 'glow')
      b.piece('prism', u, v, -0.16, 0.065, 0.065, 0.3, 0xadd9ed, 'gold', 0, Math.PI)
    }
    const model = b.bake(false)
    model.position.set(x, 2.65, y)
    halo(model, 0, 0, 0.24, 3.5, 3.5, 0xffbe4d, 0.72)
    scene.add(model)
    return { model, pool: halo(scene, x, y, 0.023, 8, 8, 0xffa650, 0.58) }
  })
  return (g) => {
    lights.forEach(({ model, pool }, i) => {
      const lamp = g.overhead[i]
      pool.visible = !!lamp.hp
      model.visible = !!(lamp.hp || lamp.fall)
      model.position.y = 2.65 - (lamp.drop || 0)
      model.rotation.z = (lamp.drop || 0) * 0.42
    })
  }
}
