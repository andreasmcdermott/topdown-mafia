import * as T from 'three'
import { cityScenery } from './cityScenery.js'
import { blocks, route, jobs, pavementHeight } from './city.js'
import { rider, vehicle } from './bridge.js'
import { person } from './assets.js'
import { cameraShake } from './cameraShake.js'
import { motor, sound } from './audio.js'
import { halo } from './geometry.js'

const $ = (id) => document.getElementById(id)
const gold = '#ffd381',
  green = '#8fead7',
  ink = '#101725'
const hud = $('marks').getContext('2d')
const tau = 2 * Math.PI
const v = new T.Vector3()
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
function circle(x, y, r, fill, stroke) {
  hud.beginPath()
  hud.arc(x, y, r, 0, tau)
  if (fill) {
    hud.fillStyle = fill
    hud.fill()
  }
  if (stroke) {
    hud.strokeStyle = stroke
    hud.stroke()
  }
}
function label(x, y, text, color = gold, local = false) {
  hud.font = '600 16px "Barlow Condensed"'
  hud.textAlign = 'center'
  const width = Math.ceil(hud.measureText(text).width / 2) + 14
  if (!local) x = T.MathUtils.clamp(x, width + 5, innerWidth - width - 5)
  hud.fillStyle = '#09101dee'
  hud.fillRect(x - width, y - 17, width * 2, 32)
  hud.fillStyle = color
  hud.fillRect(x - width, y + 14, width * 2, 1)
  hud.fillText(text, x, y + 4)
}
function minimap(game, points, wide) {
  const size = wide
    ? Math.min(innerWidth * 0.85, innerHeight * 0.69)
    : Math.min(innerWidth * 0.32, Math.max(150, Math.min(240, innerHeight * 0.25)))
  const s = size / 196
  hud.save()
  if (wide) {
    hud.fillStyle = '#070b16a8'
    hud.fillRect(0, 0, innerWidth, innerHeight)
  }
  hud.translate(
    wide ? innerWidth / 2 : innerWidth * 0.97 - size / 2,
    wide ? innerHeight / 2 : innerHeight * 0.96 - size * 0.46,
  )
  hud.fillStyle = '#0c1929f2'
  hud.fillRect(-size / 2, -90 * s, size, 180 * s)
  hud.strokeStyle = '#e8c188bc'
  hud.lineWidth = 1
  hud.strokeRect(-size / 2, -90 * s, size, 180 * s)
  if (wide) {
    hud.strokeRect(-size / 2 - 4, -90 * s - 4, size + 8, 180 * s + 8)
    hud.fillStyle = gold
    hud.textAlign = 'center'
    hud.font = '600 17px "Barlow Condensed"'
    hud.fillText('P O R T   M E R C Y    ·    1 9 2 9', 0, -90 * s - 18)
    hud.fillStyle = '#ff7967'
    hud.fillText(game.rival.wrecked ? 'Streets clear' : '●  Rival', 0, 90 * s + 26)
  }
  hud.fillStyle = '#495667'
  hud.fillRect(-86 * s, -78 * s, 172 * s, 156 * s)
  for (const b of blocks) {
    hud.fillStyle = b.park ? '#294d45' : '#18202c'
    hud.fillRect((b.x - 15) * s, (b.y - 13) * s, 30 * s, 26 * s)
  }
  hud.lineJoin = 'round'
  hud.beginPath()
  for (const p of points) hud.lineTo(p.x * s, p.y * s)
  hud.strokeStyle = gold
  hud.lineWidth = Math.max(2, 2.3 * s)
  hud.stroke()
  const r = T.MathUtils.clamp(10 * s, 7.5, 15)
  hud.lineWidth = 1.5
  for (const job of game.known) {
    const x = job.x * s,
      y = job.y * s
    const done = game.cleared.has(job.id)
    const color = done ? green : gold
    if (game.target === job) circle(x, y, r + 3, ink, color)
    circle(x, y, r, color, ink)
    hud.fillStyle = ink
    hud.font = '600 ' + r * 1.48 + 'px "Barlow Condensed"'
    hud.textAlign = 'center'
    hud.fillText(done ? '✓' : job.letter, x, y + r * 0.53)
    if (wide) {
      const limit = size / 2 - 80
      label(T.MathUtils.clamp(x, -limit, limit), y - r - 19, job.name.toUpperCase(), color, true)
    }
  }
  if (!game.rival.wrecked) circle(game.rival.x * s, game.rival.y * s, 5, '#ff6450', ink)
  const p = game.player
  hud.translate(p.x * s, p.y * s)
  hud.rotate(p.yaw)
  hud.beginPath()
  hud.moveTo(10, 0)
  hud.lineTo(-7, 6.6)
  hud.lineTo(-4, 0)
  hud.lineTo(-7, -6.6)
  hud.closePath()
  hud.fillStyle = '#fff'
  hud.fill()
  hud.strokeStyle = ink
  hud.stroke()
  hud.restore()
}

function dashboard(game, cam, pointer) {
  const p = game.player,
    job = game.target,
    near = !game.bigMap && game.nearby
  const points = route(p, job)
  let remaining = 0
  hud.clearRect(0, 0, innerWidth, innerHeight)
  hud.save()
  const pixel = (x, y, h = 0.1) => {
    v.set(x, h, y).project(cam)
    return [((v.x + 1) * innerWidth) / 2, ((1 - v.y) * innerHeight) / 2]
  }
  const px = innerHeight / (2 * cam.top)
  if (!game.bigMap) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i],
        d = dist(a, b)
      remaining += d
      const yaw = Math.atan2(b.y - a.y, b.x - a.x)
      const gap = 3.8
      for (let at = (game.time * 2) % gap; at < d; at += gap) {
        const x = a.x + Math.cos(yaw) * at,
          y = a.y + Math.sin(yaw) * at
        if (Math.hypot(p.x - x, p.y - y) < 3.3 || Math.hypot(job.x - x, job.y - y) < 3.6) continue
        const [u, w] = pixel(x, y)
        hud.save()
        hud.translate(u, w)
        hud.rotate(yaw)
        hud.strokeStyle = '#ffda85b3'
        hud.lineWidth = Math.max(2, px * 0.105)
        hud.beginPath()
        hud.moveTo(-px * 0.25, -px * 0.38)
        hud.lineTo(px * 0.15, 0)
        hud.lineTo(-px * 0.25, px * 0.38)
        hud.stroke()
        hud.restore()
      }
    }
    for (const marker of game.known) {
      const [x, y] = pixel(marker.x, marker.y)
      const color = game.cleared.has(marker.id) ? green : gold
      if (x < -px * 3 || x > innerWidth + px * 3 || y < -px * 3 || y > innerHeight + px * 3) continue
      hud.strokeStyle = color
      hud.lineWidth = 2
      hud.setLineDash([px, px * 0.26])
      hud.beginPath()
      hud.ellipse(x, y, 3 * px, 2.8 * px, 0, 0, tau)
      hud.stroke()
      hud.setLineDash([])
      if (marker !== near && y > px * 3 + 26 && y < innerHeight)
        label(x, y - 3 * px - 13, marker.name.toUpperCase(), color)
    }
    if (!game.rival.wrecked) {
      const [x, y] = pixel(game.rival.x, game.rival.y, 2)
      if (x > 0 && x < innerWidth && y > 0 && y < innerHeight) label(x, y - px * 2.4, 'TAIL', '#ff7967')
    }
    if (game.time < game.until) label(innerWidth / 2, innerHeight * 0.14, game.message.toUpperCase())
    else if (game.time < 4)
      label(
        innerWidth / 2,
        innerHeight * 0.14,
        pointer.pad ? 'RT / LT  ·  DRIVE     LEFT STICK  ·  STEER' : 'W / S  ·  DRIVE     A / D  ·  STEER',
      )
    if (!pointer.pad && performance.now() - pointer.moved < 1400)
      circle(pointer.x, pointer.y, 4, 'white', ink)
  }
  minimap(game, points, game.bigMap)
  hud.restore()
  $('room').textContent = 'Port Mercy'
  $('tally').textContent = game.cleared.size + ' / ' + jobs.length + ' jobs'
  $('gun').textContent = 'Lark  ·  ' + Math.round(game.speed * 2.237) + ' mph'
  const take = $('take')
  take.hidden = false
  take.querySelector('kbd').textContent = near ? (pointer.pad ? 'X' : 'E') : pointer.pad ? 'RB' : 'Tab'
  take.querySelector('span').textContent = near
    ? (game.cleared.has(near.id) ? 'Replay ' : 'Enter ') + near.name
    : job.name + (game.bigMap ? '' : '  ·  ' + Math.round(remaining) + ' m') + '  ·  Change job'
  $('city-hint').textContent = pointer.pad
    ? 'View  ·  Hold for map     A  ·  Handbrake'
    : 'M  ·  Hold for map     Space  ·  Handbrake'
}

function placeCar(group, a, player) {
  // Fit the body to the four tyre heights so each axle climbs the curb in turn.
  const c = Math.cos(a.yaw),
    s = Math.sin(a.yaw)
  const tyre = (x, z) => pavementHeight(a.x + c * x - s * z, a.y + s * x + c * z)
  const front = player ? 1.49 : 1.62,
    rear = player ? -1.39 : -1.58
  const fl = tyre(front, -0.818),
    fr = tyre(front, 0.818)
  const rl = tyre(rear, -0.818),
    rr = tyre(rear, 0.818)
  const pitch = (fl + fr - rl - rr) / (2 * (front - rear))
  const roll = (fl + rl - fr - rr) / (4 * 0.818)
  group.position.set(a.x, (fl + fr + rl + rr) / 4, a.y)
  group.rotation.set(roll - a.turn * 0.017, -a.yaw, pitch + (a.wrecked ? 0.14 : 0), 'YZX')
}

export function cityView(game, settings) {
  const scene = new T.Scene()
  const cam = new T.OrthographicCamera(-20, 20, 16, -16, 0.1, 120)
  const shake = cameraShake(cam, settings)
  const scenery = cityScenery(scene)
  const colors = [0x6f9069, 0x324563, 0xb59058, 0x78524a, 0x456969, 0x61455d]
  const vehicles = game.cars.map((a, i) => {
    const car = vehicle(i ? 'Regent' : 'Lark', false, i === 1)
    scene.add(car.group)
    if (i > 1) {
      const paint = new T.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.46 })
      car.group.traverse((m) => {
        if (m.material?.name === 'Billiard green') m.material = paint
      })
    }
    return car
  })
  const driver = rider(vehicles[0].group, 'Rook')
  const lamp = new T.PointLight(0xffc87f, 8, 6)
  scene.add(lamp)
  const brakes = [-1, 1].map((side) =>
    halo(vehicles[0].group, -2.15, side * 0.68, 0.96, 2.2, 1.8, 0xff260c, 1),
  )
  const people = game.walkers.map((_, i) => {
    const rig = person(['Nell', 'Vince', 'Rook', 'Bruno'][i % 4])
    scene.add(rig.base)
    halo(rig.base, 0, 0, 0.02, 1.44, 1.13, 0x020714, 0.87, true, false)
    return rig
  })
  const tracks = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({ color: 0x1c202f }),
    240,
  )
  const sparks = new T.InstancedMesh(
    new T.BoxGeometry(1, 1, 1),
    new T.MeshBasicMaterial({ color: 0xffc264 }),
    128,
  )
  tracks.frustumCulled = sparks.frustumCulled = false
  tracks.count = sparks.count = 0
  scene.add(tracks, sparks)
  const stamp = new T.Object3D()
  let bits = [],
    slot = 0,
    last,
    leadX = 0,
    leadY = 0,
    span = 30
  function reset(g) {
    game = g
    bits = []
    last = null
    shake.reset()
    leadX = leadY = 0
    span = 30
  }
  function resize() {
    const ratio = Math.min(devicePixelRatio, 2)
    $('marks').width = innerWidth * ratio
    $('marks').height = innerHeight * ratio
    hud.setTransform(ratio, 0, 0, ratio, 0, 0)
  }
  function effects(dt) {
    const p = game.player
    for (const e of game.events) {
      const d = dist(e, p)
      if (d > 32) continue
      sound(e.type, false, (e.x - p.x) / 25, 1 / (1 + d * 0.14))
      if (e.type === 'horn') continue
      if (d < 8) shake.impact(Math.min(0.22, e.power * 0.012))
      for (let k = 0; k < Math.min(34, e.power * 2); k++) {
        const yaw = Math.random() * tau,
          speed = Math.random() * 8
        bits.push({
          x: e.x,
          y: e.y,
          h: 0.8,
          vx: speed * Math.cos(yaw),
          vy: speed * Math.sin(yaw),
          vh: Math.random() * 4,
        })
      }
    }
    game.events.length = 0
    if (game.rival.wrecked && Math.random() < dt * 12)
      bits.push({
        x: game.rival.x,
        y: game.rival.y,
        h: 1.8,
        vx: 0.55,
        vy: Math.random() - 0.5,
        vh: 1.8,
        smoke: true,
      })
    bits = bits.filter((b) => b.h > 0 && b.h < 5.4).slice(-128)
    sparks.count = bits.length
    bits.forEach((b, i) => {
      b.x += b.vx * dt
      b.y += b.vy * dt
      b.h += b.vh * dt
      if (!b.smoke) b.vh -= 14 * dt
      stamp.position.set(b.x, b.h, b.y)
      stamp.scale.setScalar(b.smoke ? 0.18 * b.h : 0.083)
      stamp.rotation.set(b.h * 2, b.x, b.y)
      stamp.updateMatrix()
      sparks.setMatrixAt(i, stamp.matrix)
      sparks.setColorAt(i, new T.Color(b.smoke ? 0x393f4b : 0xffffbb))
    })
    sparks.instanceMatrix.needsUpdate = true
    if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true
    if (!p.skid) last = null
    else {
      const x = p.x - 1.4 * Math.cos(p.yaw),
        y = p.y - 1.4 * Math.sin(p.yaw)
      if (last && dist(last, { x, y }) > 0.18) {
        const dx = x - last.x,
          dy = y - last.y
        for (const side of [-0.74, 0.74]) {
          const u = x - dx / 2 - side * Math.sin(p.yaw)
          const v = y - dy / 2 + side * Math.cos(p.yaw)
          stamp.position.set(u, pavementHeight(u, v) + 0.013, v)
          stamp.rotation.set(0, -Math.atan2(dy, dx), 0)
          stamp.scale.set(Math.hypot(dx, dy) + 0.055, 0.01, 0.17)
          stamp.updateMatrix()
          tracks.setMatrixAt(slot++ % 240, stamp.matrix)
          tracks.count = Math.min(240, tracks.count + 1)
        }
        tracks.instanceMatrix.needsUpdate = true
        last = null
      }
      last ??= { x, y }
    }
  }
  function update(dt, elapsed, pointer) {
    const p = game.player
    if (game.bigMap) dt = elapsed = 0
    motor(game.bigMap ? null : game.speed)
    for (const brake of brakes) brake.visible = p.braking
    effects(dt)
    const damp = (a, b) => T.MathUtils.damp(a, b, 5, elapsed)
    leadX = damp(leadX, p.vx * 0.34)
    leadY = damp(leadY, p.vy * 0.34)
    span = damp(span, 30 + game.speed * 0.49)
    const x = p.x + leadX,
      y = p.y + leadY
    cam.top = Math.max(span / 2, (14 * innerHeight) / innerWidth)
    cam.bottom = -cam.top
    cam.right = (cam.top * innerWidth) / innerHeight
    cam.left = -cam.right
    cam.updateProjectionMatrix()
    cam.position.set(x, 54, y + 17)
    cam.lookAt(x, 0, y)
    shake.update(elapsed, false)
    scenery(x, y, cam.right, cam.top)
    const visible = (a) => Math.abs(a.x - x) < cam.right + 5 && Math.abs(a.y - y) < cam.top * 1.06 + 5
    vehicles.forEach((car, i) => {
      const a = game.cars[i]
      car.group.visible = visible(a)
      if (!car.group.visible) return
      placeCar(car.group, a, i === 0)
      car.roll(dt * (a.vx * Math.cos(a.yaw) + a.vy * Math.sin(a.yaw)))
    })
    driver({ x: -0.32, y: -0.34, yaw: 0, speed: 0, gun: null, flash: 0 }, 0.28, dt)
    lamp.position.set(p.x + 3 * Math.cos(p.yaw), 1.6, p.y + 3 * Math.sin(p.yaw))
    people.forEach((rig, i) => {
      const a = game.walkers[i]
      rig.base.visible = visible(a)
      if (!rig.base.visible) return
      rig.update(a, dt)
      rig.base.position.y = 0.18
    })
    dashboard(game, shake.cam, pointer)
  }
  return { scene, cam: shake.cam, resize, update, reset, aim: () => ({}) }
}
