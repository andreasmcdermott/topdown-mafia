import * as T from 'three'
import { cityCar, batchGlows } from './cityBatch.js'
import { cityScenery } from './cityScenery.js'
import {
  banks,
  blocks,
  bridges,
  carPose,
  district,
  east,
  jobs,
  pavementHeight,
  river,
  route,
  west,
} from './city.js'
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
    ? Math.min(innerWidth * 0.91, innerHeight * 1.08, 1180)
    : Math.min(innerWidth * 0.33, Math.max(196, Math.min(344, innerHeight * 0.37)))
  const s = size / (east - west + 36)
  const cx = (west + east) / 2
  const bottom = 90 * s
  const caption = wide ? Math.min(42, innerHeight * 0.08) : 25
  const left = -size / 2
  const r = wide ? T.MathUtils.clamp(4.7 * s, 8, 15) : Math.min(8, 7.3 * s)
  hud.save()
  if (wide) {
    hud.fillStyle = '#070b16c7'
    hud.fillRect(0, 0, innerWidth, innerHeight)
  }
  hud.translate(
    wide ? innerWidth / 2 : innerWidth * 0.97 + left,
    wide ? innerHeight / 2 : innerHeight * 0.96 - bottom,
  )
  hud.fillStyle = '#0c1827f7'
  hud.fillRect(left, -bottom - caption, size, 2 * bottom + caption)
  hud.strokeStyle = '#d7ae72'
  hud.lineWidth = 1
  hud.strokeRect(left, -bottom - caption, size, 2 * bottom + caption)
  hud.font = '600 ' + (wide ? 21 : 13) + 'px "Barlow Condensed"'
  hud.textAlign = 'left'
  hud.fillStyle = gold
  hud.fillText(
    wide ? 'P O R T   M E R C Y    /    1 9 2 9' : district(game.player).toUpperCase(),
    left + caption / 2,
    -bottom - caption * 0.35,
    size * 0.51,
  )
  hud.textAlign = 'right'
  hud.fillStyle = '#f9ead2'
  hud.fillText(
    ['AFTERNOON', 'SUNSET', 'DUSK', 'NIGHT'][Math.min(3, game.cleared.size)],
    -left - caption / 2,
    -bottom - caption * 0.35,
    size * 0.34,
  )
  hud.textAlign = 'center'
  if (wide) {
    hud.strokeRect(left - 5, -bottom - caption - 5, size + 10, 2 * bottom + caption + 10)
    hud.font = '600 15px "Barlow Condensed"'
    hud.fillStyle = game.rival.wrecked ? green : '#ff907a'
    hud.fillText(game.rival.wrecked ? 'STREETS CLEAR' : '●   RIVAL CAR', 0, bottom + 29)
  }

  hud.translate(-cx * s, 0)
  hud.fillStyle = '#15394a'
  hud.fillRect((west - 17) * s, -89 * s, size - 2 * s, 178 * s)
  if (wide) {
    hud.fillStyle = '#367083'
    for (let i = -86; i < 86; i += 3)
      hud.fillRect((river.left + 2 + ((i + 86) % 17)) * s, i * s, (3 + ((i + 86) % 6)) * s, 1)
  }
  hud.fillStyle = '#66737b'
  for (const [lo, hi] of banks) hud.fillRect(lo * s, -78 * s, (hi - lo) * s, 156 * s)
  for (const y of bridges) {
    hud.fillStyle = '#ac9978'
    hud.fillRect(river.left * s, (y - 6) * s, (river.right - river.left) * s, 12 * s)
    hud.fillStyle = '#66737b'
    hud.fillRect(river.left * s, (y - 4) * s, (river.right - river.left) * s, 8 * s)
  }
  for (const b of blocks) {
    hud.fillStyle = b.park ? '#255a4a' : '#182333'
    hud.fillRect((b.x - 15) * s, (b.y - 13) * s, 30 * s, 26 * s)
    if (wide) {
      hud.strokeStyle = '#3b4758'
      hud.strokeRect((b.x - 13.5) * s, (b.y - 11.5) * s, 27 * s, 23 * s)
    }
    if (b.alley) {
      hud.fillStyle = '#495765'
      hud.fillRect((b.x - 1.9) * s, (b.y - 13) * s, 3.8 * s, 26 * s)
    }
  }
  if (wide && s > 2.45) {
    hud.font = '600 ' + Math.round(Math.min(15, 5 * s)) + 'px "Barlow Condensed"'
    hud.fillStyle = '#b3c6d5'
    for (const id of [5, 3, 10, 13, 20, 18]) {
      const b = blocks[id]
      hud.fillText(district(b).toUpperCase(), b.x * s, (b.y + 1.6) * s, 26 * s)
    }
    hud.fillStyle = '#fdedbc'
    for (const y of bridges)
      hud.fillText(district({ x: 100, y }).toUpperCase(), 100 * s, (y - 10) * s, 27 * s)
  }

  hud.lineJoin = 'round'
  hud.beginPath()
  for (const p of points) hud.lineTo(p.x * s, p.y * s)
  hud.strokeStyle = ink
  hud.lineWidth = wide ? 7 : 3.6
  hud.stroke()
  hud.strokeStyle = gold
  hud.lineWidth = wide ? 4 : 2
  hud.stroke()
  hud.fillStyle = '#68e8cd'
  hud.fillRect((game.tram.x - 1.25) * s, (game.tram.y - 4) * s, 2.5 * s, 8 * s)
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
    if (wide && (s > 2.35 || job === game.target)) {
      const limit = size / 2 - 80
      const name = job.entrance && job.entrance !== 'front' ? job.entrance : job.name
      const offset = job.entrance === 'front' && s > 2.1 ? r + 18 : -r - 19
      label(
        cx * s + T.MathUtils.clamp(x - cx * s, -limit, limit),
        y + offset,
        name.toUpperCase(),
        color,
        true,
      )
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

function setText(el, text) {
  if (el.textContent !== text) el.textContent = text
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
    for (let i = 1; i < points.length; i++) remaining += dist(points[i - 1], points[i])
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
      if (marker !== near && y > px * 3 + 36 + innerHeight * 0.08 && y < innerHeight)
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
  setText($('room'), 'Port Mercy')
  setText($('tally'), game.cleared.size + ' / ' + jobs.length + ' jobs')
  setText($('gun'), 'Lark  ·  ' + Math.round(game.speed * 2.237) + ' mph')
  const take = $('take')
  if (take.hidden) take.hidden = false
  setText(take.querySelector('kbd'), near ? (pointer.pad ? 'X' : 'E') : pointer.pad ? 'RB' : 'Tab')
  setText(
    take.querySelector('span'),
    near
      ? (game.cleared.has(near.id) ? 'Replay ' : 'Enter ') + near.name
      : job.name + (game.bigMap ? '' : '  ·  ' + Math.round(remaining) + ' m') + '  ·  Change job',
  )
  setText(
    $('city-hint'),
    pointer.pad ? 'View  ·  Hold for map     A  ·  Handbrake' : 'M  ·  Hold for map     Space  ·  Handbrake',
  )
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
  const sedan = cityCar('Regent')
  const vehicles = game.cars.map((a, i) => {
    const car = i
      ? vehicle('Regent', false, i === 1, sedan.clone())
      : vehicle('Lark', false, false, cityCar('Lark'))
    batchGlows(car.group)
    scene.add(car.group)
    if (i > 1) {
      const paint = new T.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.46 })
      car.group.traverse((m) => {
        if (m.material?.name === 'Billiard green') m.material = paint
      })
    }
    car.pose = {}
    return car
  })
  const driver = rider(vehicles[0].group, 'Rook')
  const lamp = new T.PointLight(0xffc87f, 8, 6)
  scene.add(lamp)
  const brakes = [-1, 1].map((side) =>
    halo(vehicles[0].group, -2.15, side * 0.68, 0.96, 2.2, 1.8, 0xff260c, 1),
  )
  // Reuse the rig when another walker of the same type enters the view.
  // Keep an on-screen walker's own animation phase across frames.
  const walkers = new Map()
  const cast = ['Nell', 'Vince', 'Rook', 'Bruno']
  const spare = cast.map(() => [])
  function pedestrian(type) {
    if (spare[type].length) return spare[type].pop()
    const rig = person(cast[type])
    halo(rig.base, 0, 0, 0.02, 1.44, 1.13, 0x020714, 0.87, true, false)
    return rig
  }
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
    span = 35
  function reset(g) {
    game = g
    bits = []
    last = null
    shake.reset()
    leadX = leadY = 0
    span = 35
  }
  function resize() {
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(3100000 / (innerWidth * innerHeight)))
    $('marks').width = innerWidth * ratio
    $('marks').height = innerHeight * ratio
    hud.setTransform(ratio, 0, 0, ratio, 0, 0)
  }
  function effects(dt) {
    const p = game.player
    for (const e of game.events) {
      const d = dist(e, p)
      if (d > 32) continue
      sound(e.type, false, (e.x - p.x) / 25, 1 / (1 + d * 0.14), e)
      if (e.type === 'horn' || e.type === 'bell') continue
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
  let alpha = 1
  function update(dt, elapsed, pointer, fraction = 1) {
    const p = game.player
    if (game.bigMap) dt = elapsed = 0
    else alpha = fraction
    const driverPose = carPose(p, alpha, vehicles[0].pose)
    motor(game.bigMap ? null : game.speed)
    for (const brake of brakes) brake.visible = p.braking
    effects(dt)
    const damp = (a, b) => T.MathUtils.damp(a, b, 5, elapsed)
    leadX = damp(leadX, p.vx * 0.34)
    leadY = damp(leadY, p.vy * 0.34)
    span = damp(span, 35 + game.speed * 0.53)
    const x = driverPose.x + leadX,
      y = driverPose.y + leadY
    cam.top = Math.max(span / 2, (14 * innerHeight) / innerWidth)
    cam.bottom = -cam.top
    cam.right = (cam.top * innerWidth) / innerHeight
    cam.left = -cam.right
    cam.updateProjectionMatrix()
    cam.position.set(x, 54, y + 24)
    cam.lookAt(x, 0, y)
    shake.update(elapsed, false)
    scenery(x, y, cam.right, cam.top, game)
    const visible = (a) => Math.abs(a.x - x) < cam.right + 5 && Math.abs(a.y - y) < cam.top * 1.1 + 5
    vehicles.forEach((car, i) => {
      const a = game.cars[i]
      car.group.visible = visible(a)
      if (!car.group.visible) return
      placeCar(car.group, i ? carPose(a, alpha, car.pose) : driverPose, i === 0)
      car.roll(dt * (a.vx * Math.cos(a.yaw) + a.vy * Math.sin(a.yaw)))
    })
    driver({ x: -0.32, y: -0.34, yaw: 0, speed: 0, gun: null, flash: 0 }, 0.28, dt)
    lamp.position.set(
      driverPose.x + 3 * Math.cos(driverPose.yaw),
      1.6,
      driverPose.y + 3 * Math.sin(driverPose.yaw),
    )
    game.walkers.forEach((a, i) => {
      let rig = walkers.get(i)
      const type = i % cast.length
      if (!visible(a)) {
        if (rig) {
          scene.remove(rig.base)
          spare[type].push(rig)
          walkers.delete(i)
        }
        return
      }
      if (!rig) {
        rig = pedestrian(type)
        walkers.set(i, rig)
        scene.add(rig.base)
      }
      rig.update(a, dt)
      rig.base.position.y = pavementHeight(a.x, a.y) + 0.01
    })
    dashboard(game, shake.cam, pointer)
  }
  return { scene, cam: shake.cam, resize, update, reset, aim: () => ({}) }
}
