import * as T from 'three'
import { person } from './assets.js'
import { halo } from './geometry.js'
import { band } from './audio.js'

// A costume change shares one extra geometry per color, including on retries.
const wardrobe = new Map()
const fabrics = {
  Bruno: [
    [1, 12, 17],
    [7, 31, 43],
    [33, 60, 66],
  ],
  Nell: [
    [116, 3, 7],
    [194, 12, 9],
  ],
  Vince: [
    [172, 117, 51],
    [6, 18, 79],
  ],
  Rook: [
    [172, 117, 51],
    [242, 173, 85],
  ],
}
export function costume(rig, model, tint) {
  rig.body.traverse((part) => {
    if (!part.isSkinnedMesh) return
    const key = model + tint
    if (!wardrobe.has(key)) {
      const geo = part.geometry.clone()
      const c = geo.attributes.color
      const target = new T.Color(tint)
      for (let i = 0; i < c.count; i++) {
        const k = fabrics[model].findIndex(
          ([r, g, b]) =>
            Math.round(255 * c.getX(i)) === r &&
            Math.round(255 * c.getY(i)) === g &&
            Math.round(255 * c.getZ(i)) === b,
        )
        if (k < 0) continue
        const shade = [1, 0.58, 1.16][k]
        c.setXYZ(i, target.r * shade, target.g * shade, target.b * shade)
      }
      wardrobe.set(key, geo)
    }
    part.geometry = wardrobe.get(key)
  })
}

// Patrons never take a bullet meant for a guard, block a doorway or count
// toward the clear. The simulation moves them through the swing doors.
export function ensemble(scene, game) {
  const cast = game.map.civilians.map((a, i) => {
    const rig = person(a.model)
    costume(rig, a.model, [0x2ca997, 0x423461, 0x972c42, 0x386d8d, 0xc18e39, 0x4f7f73][i % 6])
    halo(rig.base, 0, 0, 0.02, 1.15, 0.89, 0x150919, 0.74, true, false)
    scene.add(rig.base)
    return rig
  })
  return (g, dt) => {
    band(g)
    g.civilians.forEach((a, i) => {
      const rig = cast[i]
      rig.base.visible = a.alive
      if (!rig.base.visible) return
      rig.update(a, dt)
      if (g.panic) return
      const beat = g.time * Math.PI * 4
      const sway = Math.sin(beat * 0.5 + i)
      rig.base.rotation.y += 0.12 * sway
      rig.base.position.y = 0.025 * (1 + Math.sin(beat))
      if (a.role === 'guest') {
        rig.base.position.x += 0.13 * sway
        return
      }
      const piano = a.role === 'pianist'
      const { ArmR, ArmL, ForearmR, ForearmL } = rig.bones
      ArmR.rotateX(piano ? 0.56 : 0.38)
      ArmL.rotateX(piano ? 0.56 : 0.28)
      ForearmR.rotateX((piano ? 0.82 : 1.12) + 0.16 * Math.sin(beat * 2))
      ForearmL.rotateX((piano ? 0.82 : 0.68) - 0.16 * Math.sin(beat * 2))
    })
  }
}
