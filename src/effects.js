import * as T from 'three'
import { advanceParticle, ceramic, floor, liquid, metal, particleGrid } from './particles.js'
import { droplets, stainGeometry } from './blood.js'
import { longGunPose } from './arms.js'
import { gunlight } from './gunlight.js'
import { combatHeight, marlowe } from './level.js'
import { hitBox, shotHeight } from './sim.js'
const rnd = (a, b) => a + (b - a) * Math.random()
const brass = [0xffefd4, 0xffbf53, 0xd7731c, 0xffed9d]
const steel = [0x852729, 0xb93924, 0x493330, 0x283245, 0xffc155]
const flame = [0xff530b, 0xff8f19, 0xffce48, 0xffefae]
const chips = [0x642f1c, 0xca8952, 0xe2b783, 0x814b29]
const stone = [0xa49a93, 0xd3bca6, 0x56525a, 0x86756b]
const pottery = [0xb55832, 0x8d4023, 0xd48952, 0xe6b382, 0x436442]
const haze = { bounce: 0, friction: 0.3, gravity: 0 }
const puffLimit = 144
const particleLimit = 1400
const rubbleLimit = 1200
const markLimit = 4800
const holeLimit = 420
const reds = [0xb00618, 0xe81021, 0x8c0313, 0xff2630, 0xc70419]
const stains = [0x920616, 0xaa0b19, 0x780514, 0xb80913]
const pick = (list) => list[Math.floor(Math.random() * list.length)]
const dummy = new T.Object3D(),
  color = new T.Color()
function draw(buffer, index, x, y, z, w, h, d, a, tint, tilt = 0, roll = 0) {
  dummy.position.set(x, y, z)
  dummy.rotation.set(tilt, -a, roll, 'YXZ')
  dummy.scale.set(w, h, d)
  dummy.updateMatrix()
  buffer.setMatrixAt(index, dummy.matrix)
  if (tint != null) buffer.setColorAt(index, color.setHex(tint))
}
function update(buf, n) {
  buf.count = n
  if (!n) return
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
    if (!material.vertexColors) buf.setColorAt(0, color)
    buf.frustumCulled = false
    buf.instanceMatrix.setUsage(T.DynamicDrawUsage)
    buf.count = 0
    scene.add(buf)
    return buf
  }
  const marks = batch(stainGeometry(), markLimit, new T.MeshStandardMaterial({
    roughness: 0.35, vertexColors: true,
  }))
  marks.setColorAt(0, color)
  marks.receiveShadow = true
  const spreading = new Map()
  const holes = batch(chipGeometry(), holeLimit * 2)
  const probe = new T.Raycaster()
  probe.far = 0.85
  marks.name = 'Floor stains'
  holes.name = 'Bullet holes'
  const spray = droplets(particleLimit)
  scene.add(spray)
  const sparks = batch(
    new T.CylinderGeometry(0.55, 0.02, 1, 5).rotateZ(-Math.PI / 2),
    particleLimit,
    new T.MeshBasicMaterial({ transparent: true, blending: T.AdditiveBlending, depthWrite: false }),
  )
  sparks.name = 'Ricochet sparks'
  sparks.renderOrder = 2
  const fragments = new T.IcosahedronGeometry(1)
  const fog = fragments.clone()
  const rgba = new T.InstancedBufferAttribute(new Float32Array(puffLimit * 4), 4)
  fog.setAttribute('color', rgba.setUsage(T.DynamicDrawUsage))
  const smoke = batch(fog, puffLimit, new T.MeshBasicMaterial({
    transparent: true, depthWrite: false, vertexColors: true,
  }))
  smoke.name = 'Smoke and dust'
  smoke.renderOrder = 1
  const clouds = []
  const finish = new T.MeshStandardMaterial({ roughness: 0.85 })
  const bits = batch(fragments, particleLimit, finish)
  bits.name = 'Flying fragments'
  const rubble = batch(fragments, rubbleLimit, finish)
  rubble.name = 'Settled fragments'
  bits.castShadow = true
  bits.receiveShadow = rubble.receiveShadow = true
  const resting = new Map()
  const streaks = batch(new T.BoxGeometry(), 420)
  const lighting = gunlight(scene)
  const grid = particleGrid(bounds)
  let rubbleIndex = 0,
    holeIndex = 0,
    markIndex = 0,
    parts = []
  function stain(x, y, r, len, a, c, height = 0.027, tilt = 0, duration = 0) {
    // Keep the entire footprint of broad pools inside the exterior walls.
    if (!tilt) {
      const edge = Math.min(x - bounds.left, bounds.right - x, y - bounds.top, bounds.bottom - y)
      if (edge <= 0) return
      len = Math.min(edge, len)
      r = Math.min(edge, r)
    }
    if (r <= 0 || len <= 0) return
    const slot = markIndex++ % markLimit
    height += (slot % 10) * 0.00043
    spreading.delete(slot)
    if (duration) {
      spreading.set(slot, { x, y, r, len, a, c, height, duration, age: 0 })
      r *= 0.12
      len *= 0.12
    }
    draw(marks, slot, x, height, y, len, 0.002, r, a, c, tilt)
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
    const tilt = (side ? -normal : normal) * Math.PI / 2
    stain(u, v, p.r * rnd(1.3, 3.6), p.r, side ? Math.PI / 2 : 0, pick(stains), height, tilt)
  }
  function fragment(batch, slot, p) {
    draw(batch, slot, p.x, p.h, p.y, p.r * p.aspect, p.r * 0.56, p.r * 0.85, p.dir, p.c, 0, p.tilt)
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
        s = rnd(0, 0.65),
        r = (0.68 - s * 0.72) * rnd(0.56, 0.93)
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
        pick([0x650414, 0x740314, 0x7c0712]),
        0.027, 0, rnd(0.32, 0.69),
      )
    }
  }
  function spreadPools(dt) {
    if (!spreading.size) return
    for (const [slot, p] of spreading) {
      p.age += dt
      const growth = 1 - 0.88 * Math.max(0, 1 - p.age / p.duration) ** 2
      draw(marks, slot, p.x, p.height, p.y, p.len * growth, 0.002, p.r * growth, p.a, p.c)
      if (p.age >= p.duration) spreading.delete(slot)
    }
    update(marks, marks.count)
  }
  function puff(x, y, h, angle, type, slow) {
    const burst = type === 'smash', fire = type === 'fire', blood = type === 'blood'
    // Give normal-speed hits a few extra frames of visible mist. Choose
    // once at impact so switching bullet time never makes a cloud pop.
    const boost = blood && !slow
    const count = blood ? 16 : burst ? 10 : fire ? 3 : 5
    for (let i = 0; i < count; i++) {
      if (clouds.length === puffLimit) clouds.shift()
      const dir = angle + rnd(-1, 1) * (fire ? 0.42 : burst ? Math.PI : 1.3)
      const speed = blood ? rnd(1.8, 6.1) : rnd(0.65, fire ? 3.8 : 2.4)
      clouds.push({
        x, y, h, dir, vx: Math.cos(dir) * speed, vy: Math.sin(dir) * speed, vh: rnd(0.44, 1.55),
        age: 0,
        life: boost ? rnd(0.27, 0.47) : blood ? rnd(0.21, 0.41) : rnd(0.37, burst ? 1 : 0.74),
        r: rnd(0.22, burst ? 0.73 : 0.49) * (boost ? 1.12 : 1),
        tint: blood ? pick(reds) : fire ? 0xc2c7d3 : 0xf5d4a6,
        opacity: boost ? 0.55 : blood ? 0.45 : fire ? 0.22 : 0.33,
      })
    }
  }
  // Reuse the smoke and spark pools for barrel blasts. The fire cools to
  // soot as it rises, while the hot fragments bounce off nearby cover.
  function fireball(x, y) {
    lighting.flash(x, y, 1.5, Math.random() * Math.PI, 2.85)
    for (let i = 0; i < 30; i++) {
      if (clouds.length === puffLimit) clouds.shift()
      const dir = i * 2.4, speed = rnd(2, 9)
      clouds.push({
        x, y, h: rnd(0.45, 1.15), dir, vx: Math.cos(dir) * speed, vy: Math.sin(dir) * speed,
        vh: rnd(0.9, 2.9), age: 0, life: rnd(0.52, 1.18), r: rnd(0.57, 1.25),
        tint: pick(flame), opacity: 0.95, ember: true,
      })
    }
  }
  function drift(dt) {
    let n = 0
    const drag = Math.exp(-dt * 3.2)
    for (const p of clouds) {
      p.age += dt
      const t = p.age / p.life
      if (t >= 1) continue
      advanceParticle(p, grid.nearby(p, dt, 0.05), dt, 0.05, haze)
      p.vx *= drag
      p.vy *= drag
      const r = p.r * (0.28 + Math.sqrt(t))
      draw(smoke, n, p.x, p.h, p.y, r, 0.74 * r, r, p.dir + t, null)
      color.setHex(p.tint)
      if (p.ember) color.multiplyScalar(Math.max(0.026, 1.2 - t * 2.85))
      rgba.setXYZW(n, color.r, color.g, color.b, (1 - t) ** 2 * p.opacity)
      clouds[n++] = p
    }
    clouds.length = n
    if (n) rgba.needsUpdate = true
    update(smoke, n)
  }
  function spawn(e, game) {
    const blast = e.type === 'explosion'
    const lamp = e.type === 'lamp' || e.pane
    const metalDrum = blast || e.kind === 'barrel'
    // The explosion and mirror shatter already have dedicated effects.
    if (e.type === 'smash' && (metalDrum || e.kind === 'mirror')) return
    const blood = e.type === 'blood',
      burst = e.type === 'smash',
      fire = e.type === 'fire'
    const angle = fire ? e.yaw : blood || lamp ? e.dir : (e.dir || 0) + Math.PI
    const masonry = e.kind === 'column' || e.kind === 'wall'
    if (masonry) scar(e)
    const power = e.impact ?? 1
    const hard = metalDrum || masonry || e.kind === 'locker'
    const debris = metalDrum ? steel : hard ? stone : e.kind === 'planter' ? pottery : chips
    const n = blast ? 138 : blood ? Math.round(153 + 34 * (power - 1))
      : lamp ? 31 : burst ? 86 : fire ? 11 : hard ? 56 : 42
    let { x, y } = e
    let h = e.height ?? (burst ? 0.83 : combatHeight)
    if (fire && e.height == null) {
      // Long gun events start at the actor. Match the recoiling barrel tip,
      // stopping at cover so the flare can't spawn through a wall.
      const c = Math.cos(angle), s = Math.sin(angle)
      const hold = longGunPose(e.gun, e.id === 0)
      // Both scaled barrels extend 0.73 m with about 0.03 m of recoil.
      const forward = hold ? hold.z + 0.7 : 1.13
      const side = hold ? hold.x : -0.122
      const dx = forward * c + side * s, dy = forward * s - side * c
      const tip = { x: x + dx, y: y + dy }
      let reach = 1
      for (const block of game.cover) reach = Math.min(reach, hitBox(e, tip, block))
      x += reach * dx
      y += reach * dy
      h = hold ? 1.225 + hold.bore + 0.065 : 1.37
    }
    if (blast) fireball(x, y)
    else if (!lamp) puff(x, y, h, angle, e.type, game?.slow)
    if (!blood && !burst && !blast) {
      const muzzle = e.gun === 'Duet' ? 1.35 : e.gun === 'Twins' ? 0.83 : 1
      const impact = lamp ? 1.48 : hard ? 1 : 0.72
      lighting.flash(x, y, h, angle, fire ? muzzle : impact, !fire)
    }
    for (let i = 0; i < n; i++) {
      // A tight jet carries the impact direction, with a wider mist and a little backspray.
      const back = blood && i % 7 === 1
      const jet = blood && !back && i % 3 === 0
      const spread = blast || burst || e.chandelier ? Math.PI : fire ? 0.48 : jet ? 0.38 : 1.25
      const dir = angle + (back ? Math.PI : 0) + rnd(-spread, spread)
      const spark = lamp || fire || (!blood && !burst && i % (hard ? 3 : 2) !== 0)
      const v = spark ? rnd(2, hard ? 16 : 11) : jet ? rnd(3.2, 6.7 + power) : rnd(0.46, back ? 3.6 : blood ? 6.5 : 8.2)
      const vx = Math.cos(dir) * v, vy = Math.sin(dir) * v
      const splinter = !spark && !blood && !hard && e.kind !== 'planter'
      const life = fire ? rnd(0.05, 0.12) : spark ? rnd(0.16, 0.48) : 3
      parts.push({
        x,
        y,
        h,
        vx, vy,
        vh: blast ? rnd(-1, 7.8) : rnd(-2.3, 4.3),
        dir,
        life,
        duration: life,
        aspect: splinter ? rnd(1.9, 4.9) : rnd(1, 1.85),
        spark,
        blood, jet, hops: 0, spin: rnd(-16, 16), tilt: 0,
        c: lamp && i % 2 ? 0xffffe4 : pick(blood ? reds : spark ? brass : debris),
        r: blood
          ? 0.019 + Math.random() ** 1.55 * (jet ? 0.084 : 0.055)
          : spark ? rnd(0.026, 0.062) : rnd(0.021, blast ? 0.16 : burst ? 0.118 : 0.072),
      })
    }
    if (parts.length > particleLimit) parts = parts.slice(-particleLimit)
  }
  function tick(game, dt) {
    lighting.tick(dt)
    grid.begin(game)
    drift(dt)
    spreadPools(dt)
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
    let idx = 0, sprayIndex = 0, sparkIndex = 0
    parts = parts.filter((p) => {
      p.life -= dt
      if (p.life <= 0) return false
      const radius = p.r * (p.blood ? 0.36 : 0.55)
      advanceParticle(p, grid.nearby(p, dt, radius), dt, radius, p.blood ? liquid : p.spark ? metal : ceramic)
      if (p.splash) splash(p)
      if (p.rest) {
        if (p.blood && !Number.isFinite(p.rest.hp)) {
          const height = p.rest === floor ? 0.027 : p.h - radius + 0.009
          const length = p.r * (p.jet ? rnd(1.8, 4.2) : rnd(1, 1.8))
          const tint = pick(stains)
          stain(p.x, p.y, p.r * 1.16, length, p.dir, tint, height)
          // A fast splash sheds a smaller spot beside the main streak.
          if (p.jet && p.rest === floor && p.r > 0.04) {
            const a = p.dir + (p.spin > 0 ? 1 : -1) * rnd(0.6, 1.65)
            const d = rnd(2.4, 4.1) * p.r
            const end = { x: p.x + d * Math.cos(a), y: p.y + d * Math.sin(a) }
            if (game.clear(p, end)) stain(end.x, end.y, p.r * 0.42, p.r * 0.68, a, tint)
          }
        } else if (!p.blood && !p.spark) settle(p)
        return false
      }
      p.tilt += p.spin * dt
      p.dir = Math.atan2(p.vy, p.vx)
      if (p.spark) {
        const speed = Math.sqrt(p.vx ** 2 + p.vy ** 2)
        const fade = Math.sqrt(p.life / p.duration)
        const width = p.r * fade
        const len = Math.min(0.73, speed * 0.058, speed * (p.duration - p.life) * 2) * fade
        draw(sparks, sparkIndex++, p.x, p.h, p.y, len, width, width, p.dir, p.c, 0, Math.atan2(p.vh, speed))
        return true
      }
      if (!p.blood) {
        fragment(bits, idx++, p)
        return true
      }
      // Align the drop to the ballistic arc and let it round off as it slows.
      const planar = Math.sqrt(p.vx ** 2 + p.vy ** 2)
      const speed = Math.sqrt(planar ** 2 + p.vh ** 2)
      const stretch = 1 + speed * (p.jet ? 0.57 : 0.29)
      const width = p.r * 1.24
      draw(spray, sprayIndex++, p.x, p.h, p.y, p.r * stretch, width, width,
        p.dir, p.c, 0, Math.atan2(p.vh, planar))
      return true
    })
    update(sparks, sparkIndex)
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
      spreading.clear()
      rubbleIndex = holeIndex = markIndex = 0
      rubble.count = holes.count = marks.count = bits.count = spray.count = streaks.count = 0
      clouds.length = smoke.count = sparks.count = 0
      lighting.reset()
    },
  }
}
