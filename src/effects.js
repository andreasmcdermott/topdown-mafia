import * as T from 'three'
import { advanceParticle, ceramic, floor, liquid, metal } from './particles.js'
import { combatHeight, marlowe } from './level.js'
import { hitBox, shotHeight } from './sim.js'
const rnd = (a, b) => a + (b - a) * Math.random()
const brass = [0xffefd4, 0xffbf53, 0xd7731c, 0xffed9d]
const chips = [0x642f1c, 0xca8952, 0xe2b783, 0x814b29]
const stone = [0xa49a93, 0xd3bca6, 0x56525a, 0x86756b]
const pottery = [0xb55832, 0x8d4023, 0xd48952, 0xe6b382, 0x436442]
const particleLimit = 1400
const rubbleLimit = 1200
const markLimit = 4800
const holeLimit = 420
const reds = [0x98000d, 0xc20916, 0x780716, 0xe3111a, 0x76000d]
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const dummy = new T.Object3D(),
  color = new T.Color()
function draw(buffer, index, x, y, z, w, h, d, a, tint, tilt = 0) {
  dummy.position.set(x, y, z)
  dummy.rotation.set(tilt, -a, 0, 'YXZ')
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
// A chipped edge around a dark center, both flush with the struck face.
function chipGeometry() {
  const outline = [0.82, 1.12, 0.81, 1.32, 0.83, 1.03, 0.89, 1.15, 0.86, 1.26, 0.87, 1.08]
  const geo = new T.CircleGeometry(1, outline.length)
  const points = geo.attributes.position
  for (let i = 1; i < points.count; i++) {
    const radius = outline[(i - 1) % outline.length]
    points.setXY(i, points.getX(i) * radius, points.getY(i) * radius)
  }
  return geo
}
export function effects(scene, surfaces, bounds = marlowe.bounds) {
  function batch(geo, max, material = new T.MeshBasicMaterial()) {
    const buf = new T.InstancedMesh(geo, material, max)
    buf.frustumCulled = false
    buf.instanceMatrix.setUsage(T.DynamicDrawUsage)
    buf.count = 0
    scene.add(buf)
    return buf
  }
  const marks = batch(new T.CylinderGeometry(1, 1, 1, 9), markLimit)
  const holes = batch(chipGeometry(), holeLimit * 2)
  const probe = new T.Raycaster()
  probe.far = 0.85
  marks.name = 'Floor stains'
  holes.name = 'Bullet holes'
  const spray = batch(new T.BoxGeometry(), particleLimit)
  spray.name = 'Sparks and droplets'
  const fragments = new T.DodecahedronGeometry(1)
  const finish = new T.MeshStandardMaterial({ roughness: 0.85 })
  const bits = batch(fragments, particleLimit, finish)
  bits.name = 'Flying fragments'
  const rubble = batch(fragments, rubbleLimit, finish)
  rubble.name = 'Settled fragments'
  bits.receiveShadow = rubble.receiveShadow = true
  const resting = new Map()
  const streaks = batch(new T.BoxGeometry(), 420)
  const flashes = Array.from({ length: 4 }, () => {
    const p = new T.PointLight(0xffb64b, 0, 3.7)
    scene.add(p)
    return p
  })
  let rubbleIndex = 0,
    holeIndex = 0,
    markIndex = 0,
    flashIndex = 0,
    parts = []
  function stain(x, y, r, len, a, c, height = 0.027, tilt = 0) {
    // Keep the entire footprint of broad pools inside the exterior walls.
    if (!tilt) {
      const edge = Math.min(x - bounds.left, bounds.right - x, y - bounds.top, bounds.bottom - y)
      if (edge <= 0) return
      len = Math.min(edge, len)
      r = Math.min(edge, r)
    }
    const slot = markIndex++ % markLimit
    draw(marks, slot, x, height + (slot % 10) * 0.00043, y, len, 0.002, r, a, c, tilt)
    update(marks, Math.min(markIndex, markLimit))
  }
  function splash(p) {
    const { axis, normal, block, x, y, h } = p.splash
    p.splash = null
    if (block.kind !== 'wall') return
    // The hotel walls are visually cut away above the paneling.
    const side = axis === 'x'
    const u = side ? block.x + normal * (block.w / 2 + 0.003) : x
    const v = side ? y : block.y + normal * (block.h / 2 + 0.003)
    const height = Math.min(1.065, h)
    stain(u, v, p.r * 1.35, p.r, side ? Math.PI / 2 : 0, p.c, height, Math.PI / 2)
  }
  function fragment(batch, slot, p) {
    draw(batch, slot, p.x, p.h, p.y, p.r * 1.3, p.r * 0.56, p.r * 0.85, p.dir, p.c, p.tilt)
  }
  function settle(p) {
    const slot = rubbleIndex++ % rubbleLimit
    if (Number.isFinite(p.rest.hp)) resting.set(slot, p)
    else resting.delete(slot)
    p.tilt = p.spin * 0.04
    fragment(rubble, slot, p)
    update(rubble, Math.min(rubbleIndex, rubbleLimit))
  }
  function scar(e) {
    // The simulation stops at a box. Probe the actual trim or faceted shaft
    // horizontally so a mark can never land on a horizontal cap.
    const pillar = e.kind === 'column'
    const top = pillar ? 1.69 : 1.28
    const aim = T.MathUtils.clamp(e.height ?? combatHeight, 0.08, top)
    // Bound the range before sampling so high shots don't bunch up along the trim.
    const height = rnd(Math.max(0.08, aim - 0.22), Math.min(top, aim + 0.22))
    const { origin, direction } = probe.ray
    direction.set(Math.cos(e.dir), 0, Math.sin(e.dir))
    origin.set(e.x, height, e.y).addScaledVector(direction, -0.4)
    let hit = probe.intersectObject(surfaces)[0]
    if (!hit) {
      // A grazing shot can clip the square hitbox without crossing the mesh.
      const dx = e.centerX - e.x, dz = e.centerY - e.y
      direction.set(pillar || e.vertical ? dx : 0, 0, pillar || !e.vertical ? dz : 0).normalize()
      origin.set(e.x, height, e.y).addScaledVector(direction, -0.25)
      hit = probe.intersectObject(surfaces)[0]
    }
    if (!hit) return
    const normal = hit.face.normal
    const yaw = Math.atan2(normal.x, normal.z)
    const p = hit.point.addScaledVector(normal, 0.002)
    const i = (holeIndex++ % holeLimit) * 2
    const r = rnd(0.028, 0.039)
    dummy.rotation.set(0, yaw, rnd(0, Math.PI * 2), 'XYZ')
    function layer(index, size, tint) {
      dummy.position.copy(p)
      dummy.scale.set(size, size * 0.94, 1)
      dummy.updateMatrix()
      holes.setMatrixAt(index, dummy.matrix)
      holes.setColorAt(index, color.setHex(tint))
    }
    layer(i, r * 1.3, pillar ? 0x8a8078 : 0xa16d48)
    p.addScaledVector(normal, 0.001)
    dummy.rotation.z += 0.28
    layer(i + 1, r, 0x0c090d)
    update(holes, Math.min(holeIndex, holeLimit) * 2)
  }
  function pool(x, y, game) {
    for (let i = 0; i < 43; i++) {
      const a = rnd(-Math.PI, Math.PI),
        s = rnd(0, 0.72),
        r = rnd(0.085, 0.34)
      const end = { x: x + s * Math.cos(a), y: y + s * Math.sin(a) }
      if (!game.clear({ x, y }, end)) continue
      // The centre can be clear while a wide pool reaches through a thin partition.
      let edge = Infinity
      for (const block of game.cover) {
        const dx = Math.abs(end.x - block.x) - block.w / 2
        const dy = Math.abs(end.y - block.y) - block.h / 2
        edge = Math.min(edge, Math.max(dx, dy))
      }
      stain(
        end.x,
        end.y,
        Math.min(edge, r),
        Math.min(edge, r * rnd(0.9, 1.76)),
        a,
        pick([0x550811, 0x68040b, 0x75070e]),
      )
    }
  }
  function spawn(e, game) {
    const blood = e.type === 'blood',
      burst = e.type === 'smash',
      fire = e.type === 'fire'
    const angle = fire ? e.yaw : blood ? e.dir : (e.dir || 0) + Math.PI
    const masonry = e.kind === 'column' || e.kind === 'wall'
    if (masonry) scar(e)
    const power = e.impact ?? 1
    const debris = masonry ? stone : e.kind === 'planter' ? pottery : chips

    const n = blood ? Math.round(153 + 34 * (power - 1)) : burst ? 79 : fire ? 9 : masonry ? 42 : 34
    let offset = fire && e.height == null ? 0.69 : 0
    if (offset) {
      // Don't spawn a long gun's muzzle particles on the far side of a wall.
      const tip = { x: e.x + offset * Math.cos(angle), y: e.y + offset * Math.sin(angle) }
      for (const block of game.cover) offset = Math.min(offset, 0.69 * hitBox(e, tip, block))
    }
    const x = e.x + offset * Math.cos(angle),
      y = e.y + offset * Math.sin(angle)
    if (fire || !blood) {
      const lamp = flashes[flashIndex++ % 4]
      lamp.position.set(x, e.height ?? 1.49, y)
      lamp.intensity = fire ? 12 : 3.6
    }
    for (let i = 0; i < n; i++) {
      // A tight jet carries the impact direction, with a wider mist and a little backspray.
      const jet = blood && i % 3 === 0
      const back = blood && i % 7 === 1
      const spread = burst ? Math.PI : fire ? 0.48 : jet ? 0.38 : 1.25
      const dir = angle + (back ? Math.PI : 0) + rnd(-spread, spread)
      const v = jet ? rnd(3.2, 6.7 + power) : rnd(0.46, back ? 3.6 : blood ? 6.5 : 8.2)
      const vx = Math.cos(dir) * v, vy = Math.sin(dir) * v
      const spark = fire || (!blood && !burst && i % 2 === 0)
      parts.push({
        x,
        y,
        h: e.height ?? (burst ? 0.83 : 1.18),
        vx, vy,
        vh: rnd(-2.3, 4.3),
        dir,
        life: fire ? 0.082 : spark ? rnd(0.13, 0.41) : 3,
        spark,
        blood, jet, hops: 0, spin: rnd(-16, 16), tilt: 0,
        c: pick(blood ? reds : spark ? brass : debris),
        r: rnd(0.021, burst ? 0.118 : jet ? 0.081 : 0.059),
      })
    }
    if (parts.length > particleLimit) parts = parts.slice(-particleLimit)
  }
  function tick(game, dt) {
    for (const p of flashes) p.intensity *= Math.exp(-dt * 32)
    // Only breakable supports can disappear beneath resting debris.
    for (const [slot, p] of resting) {
      if (p.rest.hp !== 0) continue
      resting.delete(slot)
      draw(rubble, slot, 0, 0, 0, 0, 0, 0, 0, p.c)
      update(rubble, rubble.count)
      p.life = 3
      parts.push(p)
    }
    if (parts.length > particleLimit) parts = parts.slice(-particleLimit)
    let idx = 0, sprayIndex = 0
    parts = parts.filter((p) => {
      p.life -= dt
      if (p.life <= 0) return false
      const radius = p.r * (p.blood ? 0.36 : 0.55)
      advanceParticle(p, game, dt, radius, p.blood ? liquid : p.spark ? metal : ceramic)
      if (p.splash) splash(p)
      if (p.rest) {
        if (p.blood && !Number.isFinite(p.rest.hp)) {
          const height = p.rest === floor ? 0.027 : p.h - radius + 0.009
          const length = p.r * (p.jet ? rnd(2.2, 4.1) : rnd(1.1, 2.84))
          stain(p.x, p.y, p.r, length, p.dir, p.c, height)
        } else if (!p.blood && !p.spark) settle(p)
        return false
      }
      p.tilt += p.spin * dt
      p.dir = Math.atan2(p.vy, p.vx)
      if (!p.blood && !p.spark) {
        fragment(bits, idx++, p)
        return true
      }
      draw(
        spray,
        sprayIndex++,
        p.x,
        p.h,
        p.y,
        p.r * (p.spark ? 5 : p.jet ? 3.9 : 2.1),
        p.r,
        p.r,
        p.dir,
        p.c,
        p.spark ? 0 : p.tilt,
      )
      return true
    })
    update(bits, idx)
    update(spray, sprayIndex)
    let j = 0
    for (const s of game.shots) {
      if (j > 416) break
      const height = shotHeight(s)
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
      resting.clear()
      rubbleIndex = holeIndex = markIndex = 0
      rubble.count = holes.count = marks.count = bits.count = spray.count = streaks.count = 0
      for (const p of flashes) p.intensity = 0
    },
  }
}
