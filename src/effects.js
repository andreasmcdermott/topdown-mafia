import * as T from 'three'
import { combatHeight } from './level.js'
const rnd = (a, b) => a + (b - a) * Math.random()
const brass = [0xffefd4, 0xffbf53, 0xd7731c, 0xffed9d]
const chips = [0x642f1c, 0xca8952, 0xe2b783, 0x814b29]
const reds = [0x98000d, 0xc20916, 0x780716, 0xe3111a, 0x76000d]
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const dummy = new T.Object3D(),
  color = new T.Color()
function draw(buffer, index, x, y, z, w, h, d, a, tint, tilt = 0) {
  dummy.position.set(x, y, z)
  dummy.rotation.set(tilt, -a, 0)
  dummy.scale.set(w, h, d)
  dummy.updateMatrix()
  buffer.setMatrixAt(index, dummy.matrix)
  buffer.setColorAt(index, color.setHex(tint))
}
function update(buf, n) {
  buf.count = n
  buf.instanceMatrix.needsUpdate = true
  if (buf.instanceColor) buf.instanceColor.needsUpdate = true
}
export function effects(scene) {
  function batch(geo, max) {
    const buf = new T.InstancedMesh(geo, new T.MeshBasicMaterial(), max)
    buf.frustumCulled = false
    buf.instanceMatrix.setUsage(T.DynamicDrawUsage)
    buf.count = 0
    scene.add(buf)
    return buf
  }
  const marks = batch(new T.CylinderGeometry(1, 1, 1, 9), 1600)
  const bits = batch(new T.BoxGeometry(), 1400)
  const streaks = batch(new T.BoxGeometry(), 420)
  const flashes = Array.from({ length: 4 }, () => {
    const p = new T.PointLight(0xffb64b, 0, 3.7)
    scene.add(p)
    return p
  })
  let markIndex = 0,
    flashIndex = 0,
    parts = []
  function stain(x, y, r, len, a, c) {
    draw(marks, markIndex++ % 1600, x, 0.027 + (markIndex % 10) * 0.00043, y, len, 0.002, r, a, c)
    update(marks, Math.min(markIndex, 1600))
  }
  function pool(x, y) {
    for (let i = 0; i < 35; i++) {
      const a = rnd(-Math.PI, Math.PI),
        s = rnd(0, 0.63),
        r = rnd(0.075, 0.31)
      stain(
        x + s * Math.cos(a),
        y + s * Math.sin(a),
        r,
        r * rnd(0.9, 1.76),
        a,
        pick([0x550811, 0x68040b, 0x75070e]),
      )
    }
  }
  function spawn(e) {
    const blood = e.type === 'blood',
      burst = e.type === 'smash',
      fire = e.type === 'fire'
    const angle = fire ? e.yaw : blood ? e.dir : (e.dir || 0) + Math.PI
    const n = blood ? 104 : burst ? 79 : fire ? 9 : 34
    const offset = fire && e.gun !== 'Twins' ? 0.69 : 0
    const x = e.x + offset * Math.cos(angle),
      y = e.y + offset * Math.sin(angle)
    if (fire || !blood) {
      const lamp = flashes[flashIndex++ % 4]
      lamp.position.set(x, e.height ?? 1.49, y)
      lamp.intensity = fire ? 12 : 3.6
    }
    if (!fire && !blood) stain(x, y, 0.17, 0.23, angle, 0x311c1c)
    for (let i = 0; i < n; i++) {
      const dir = angle + rnd(-1, 1) * (burst ? Math.PI : fire ? 0.48 : 1.25),
        v = rnd(0.46, blood ? 6.9 : 8.2)
      const spark = fire || (!blood && !burst && i % 2 === 0)
      parts.push({
        x,
        y,
        h: e.height ?? (burst ? 0.83 : 1.18),
        vx: Math.cos(dir) * v,
        vy: Math.sin(dir) * v,
        vh: rnd(-2.3, 4.3),
        dir,
        life: fire ? 0.082 : spark ? rnd(0.13, 0.41) : 1.3,
        spark,
        blood,
        c: pick(blood ? reds : spark ? brass : chips),
        r: rnd(0.021, burst ? 0.118 : 0.059),
      })
    }
    if (parts.length > 1400) parts = parts.slice(-1400)
  }
  function tick(game, dt) {
    for (const p of flashes) p.intensity *= Math.exp(-dt * 32)
    let idx = 0
    parts = parts.filter((p) => {
      p.life -= dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      p.h += p.vh * dt
      p.vh -= 14 * dt
      if (p.h < 0.041 || p.life < 0) {
        if (p.blood) stain(p.x, p.y, p.r, p.r * rnd(1.1, 2.84), p.dir, p.c)
        else if (!p.spark) stain(p.x, p.y, p.r * 0.64, p.r * 1.23, p.dir, p.c)
        return false
      }
      draw(
        bits,
        idx++,
        p.x,
        p.h,
        p.y,
        p.r * (p.spark ? 5 : 2.1),
        p.r,
        p.r,
        p.dir,
        p.c,
        p.spark ? 0 : p.life * 7,
      )
      return true
    })
    update(bits, idx)
    let j = 0
    for (const s of game.shots) {
      if (j > 416) break
      const height = combatHeight + ((s.height ?? combatHeight) - combatHeight) * Math.max(0, 1 - s.age / 0.08)
      const l = Math.min(s.age * s.speed, game.slow ? 1.65 : 0.98)
      draw(
        streaks,
        j++,
        s.x - (Math.cos(s.dir) * l) / 2,
        height,
        s.y - (Math.sin(s.dir) * l) / 2,
        l,
        0.044,
        0.044,
        s.dir,
        s.owner.id ? 0xff5021 : 0xffbd37,
      )
      draw(streaks, j++, s.x, height, s.y, 0.22, 0.086, 0.086, s.dir, 0xfff5ce)
    }
    update(streaks, j)
  }
  return {
    pool,
    spawn,
    tick,
    reset() {
      parts = []
      markIndex = 0
      marks.count = bits.count = streaks.count = 0
      for (const p of flashes) p.intensity = 0
    },
  }
}
