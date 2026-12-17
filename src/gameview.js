import * as T from 'three'
import { person, equipment } from './assets.js'
import { Ragdolls } from './ragdolls.js'
import { propView } from './propview.js'
import { hotel } from './hotel.js'
import { effects } from './effects.js'
import { sound } from './audio.js'
import { dist, padAimDistance, weapons, STUN_SECONDS, THROW_SECONDS, DODGE_COOLDOWN } from './sim.js'
import { bounds, roomAt, rooms, walls, combatHeight } from './level.js'

const $ = (s) => document.getElementById(s)
const labels = $('marks').getContext('2d')
const p3 = new T.Vector3(),
  ray = new T.Raycaster(),
  plane = new T.Plane(new T.Vector3(0, 1, 0), -combatHeight)
const tau = Math.PI * 2,
  tilt = 1.18

function arc(x, y, r, start, end, color, width = 2) {
  labels.beginPath()
  labels.arc(x, y, r, start, end)
  labels.strokeStyle = color
  labels.lineWidth = width
  labels.stroke()
}
export function makeView(game) {
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-10, 10, 7, -7, 0.1, 88)
  const partitions = walls()
  let ragdolls, looseView
  let mapOpacity = 1
  const level = hotel(scene, game),
    fx = effects(scene)
  let w,
    h,
    zoom,
    shake = 0,
    step = 0,
    stamp = '',
    slow = false,
    startTime = 0
  const focus = new T.Vector2(),
    actors = [],
    drops = [],
    alerts = []
  const localLight = new T.PointLight(0xffd294, 3.5, 5)
  scene.add(localLight)
  function reset(g) {
    game = g
    ragdolls?.dispose()
    ragdolls = new Ragdolls(scene, g)
    looseView ??= propView(scene, ragdolls.loose.items)
    looseView(ragdolls.loose, true)
    fx.reset()
    shake = 0
    mapOpacity = 1
    step = 0
    slow = false
    stamp = ''
    startTime = 0
    focus.set(g.player.x, g.player.y)
    for (const o of level.props.values()) o.visible = true
    while (actors.length) {
      const entry = actors.pop()
      scene.remove(entry.base)
      entry.base.traverse((o) => {
        if (o.isSkinnedMesh) o.skeleton.dispose()
      })
    }
    for (const a of g.actors) {
      const entry = person(a.model)
      scene.add(entry.base)
      actors.push(entry)
      entry.update(a, 0)
    }
    alerts.length = 0
    for (const item of drops) if (item) item.visible = false
    // Each original weapon keeps its ID as it changes hands or flies through the air.
    for (const e of g.actors)
      if (!drops[e.id]) {
        const m = equipment(e.gun)
        if (e.gun === 'Twins') {
          for (const child of m.children) child.position.x *= 0.5
        }
        scene.add(m)
        drops[e.id] = m
        m.visible = false
      }
  }
  function resize() {
    w = innerWidth
    h = innerHeight
    const r = Math.min(devicePixelRatio, 2)
    $('marks').width = w * r
    $('marks').height = h * r
    labels.setTransform(r, 0, 0, r, 0, 0)
    zoom = Math.max(12.25, (15.5 * h) / w)
    cam.left = (-zoom * w) / h / 2
    cam.right = -cam.left
    cam.top = zoom / 2
    cam.bottom = -cam.top
    cam.updateProjectionMatrix()
    camera(0)
  }
  function camera(dt) {
    const p = game.player,
      s = shake
    const bias = Math.min(1, zoom * 0.065)
    focus.x = T.MathUtils.damp(focus.x, p.x + Math.cos(p.yaw) * bias, 4, dt)
    focus.y = T.MathUtils.damp(focus.y, p.y + Math.sin(p.yaw) * bias, 4, dt)
    const x =
      T.MathUtils.clamp(
        focus.x,
        bounds.left + Math.min(8.35, cam.right * 0.848),
        bounds.right - Math.min(8.35, cam.right * 0.848),
      ) +
      (Math.random() - 0.5) * s
    const y =
      T.MathUtils.clamp(
        focus.y,
        bounds.top + Math.min(6.1, zoom * 0.46),
        bounds.bottom - Math.min(6.1, zoom * 0.46),
      ) +
      (Math.random() - 0.5) * s
    cam.position.set(x, Math.sin(tilt) * 34 + 0.35, y + Math.cos(tilt) * 34)
    cam.lookAt(x, 0.35, y)
    cam.updateMatrixWorld()
    shake *= Math.exp(-dt * 19)
  }
  function pixel(p, height = 0.01) {
    p3.set(p.x, height, p.y).project(cam)
    return [((p3.x + 1) * w) / 2, ((1 - p3.y) * h) / 2]
  }
  function aim(x, y) {
    ray.setFromCamera({ x: (x / w) * 2 - 1, y: 1 - (y / h) * 2 }, cam)
    ray.ray.intersectPlane(plane, p3)
    return { yaw: Math.atan2(p3.z - game.player.y, p3.x - game.player.x), target: { x: p3.x, y: p3.z } }
  }
  function minimap(p, dt) {
    // Draw the actual wall segments, including gaps at every door.
    if (p.alive && w > 680 && h > 460) {
      const width = bounds.right - bounds.left,
        height = bounds.bottom - bounds.top
      const scale = Math.min(4.1, (w * 0.215) / width, (h * 0.17) / height),
        left = w * 0.97 - width * scale - 58,
        top = h * 0.032
      const here = roomAt(p)
      const covered = game.enemies.some((e) => {
        if (!e.alive || (!e.seen && roomAt(e) !== here)) return false
        const [x, y] = pixel(e, 1.3)
        const padding = (h / zoom) * 0.67
        return (
          x > left - padding &&
          x < left + width * scale + padding &&
          y > top - padding &&
          y < top + height * scale + padding
        )
      })
      mapOpacity = T.MathUtils.damp(mapOpacity, covered ? 0.18 : 1, covered ? 24 : 6, dt)
      labels.save()
      labels.globalAlpha = mapOpacity
      labels.translate(left, top)
      labels.scale(scale, scale)
      labels.translate(-bounds.left, -bounds.top)
      labels.shadowBlur = 0
      labels.fillStyle = 'rgba(7,10,16,.81)'
      labels.fillRect(bounds.left - 0.6, bounds.top - 0.6, width + 1.2, height + 1.2)
      const current = rooms[here]
      labels.fillStyle = '#edbf704a'
      labels.fillRect(current.x, current.y, current.w, current.h)
      labels.fillStyle = '#e2b977d0'
      for (const wall of partitions) {
        const mw = Math.max(wall.w, 1 / scale),
          mh = Math.max(wall.h, 1 / scale)
        labels.fillRect(wall.x - mw / 2, wall.y - mh / 2, mw, mh)
      }
      for (const a of game.enemies)
        if (a.alive) {
          labels.fillStyle = a.seen ? '#ff371d' : '#f48a6d'
          labels.beginPath()
          labels.arc(a.x, a.y, Math.max(0.62, 1.7 / scale), 0, tau)
          labels.fill()
        }
      labels.translate(p.x, p.y)
      labels.rotate(p.yaw)
      labels.fillStyle = '#fff2bf'
      labels.beginPath()
      labels.moveTo(1.6, 0)
      labels.lineTo(-1, -1)
      labels.lineTo(-1, 1)
      labels.fill()
      labels.restore()
    }
  }
  function drawMarks(dt, pointer) {
    labels.clearRect(0, 0, w, h)
    labels.shadowBlur = 4
    labels.shadowColor = '#090308'
    const p = game.player
    minimap(p, dt)
    for (const e of game.enemies) {
      if (!e.alive) continue
      const [ux, uy] = pixel(e, 2.22)
      const x = T.MathUtils.clamp(ux, 17, w - 17),
        y = T.MathUtils.clamp(uy, 25, h - 18)
      if ((x !== ux || y !== uy) && e.state !== 'attack') continue
      if (e.stun) {
        labels.textAlign = 'center'
        labels.font = 'bold 17px sans-serif'
        labels.fillStyle = '#ffe599'
        for (let i = 0; i < 3; i++) {
          const t = e.stun * 4 + (i * tau) / 3
          labels.fillText('✦', x + Math.cos(t) * 19, y + Math.sin(t) * 7 + 1)
        }
        arc(x, y - 4, 10, -Math.PI / 2, -Math.PI / 2 + (tau * e.stun) / STUN_SECONDS, '#ffdb6e', 3)
        continue
      }
      if (e.reload) {
        const progress = 1 - e.reload / weapons[e.gun].reload
        labels.fillStyle = '#100f16'
        labels.beginPath()
        labels.arc(x, y - 4, 11, 0, tau)
        labels.fill()
        labels.textAlign = 'center'
        labels.fillStyle = '#8aefed'
        labels.font = 'bold 17px sans-serif'
        labels.fillText('↻', x, y + 2)
        arc(x, y - 4, 11, -Math.PI / 2, -Math.PI / 2 + progress * tau, '#8aefed', 2.6)
        continue
      }
      const alert = e.state === 'attack',
        hunt = e.state !== 'patrol'
      const c = alert ? '#ff513b' : hunt ? '#ffcc70' : '#ff9878'
      if (alert && e.aim > 0.16) {
        const [sx, sy] = pixel(e, combatHeight),
          [ex, ey] = pixel(
            { x: e.x + Math.cos(e.lock) * dist(e, p), y: e.y + Math.sin(e.lock) * dist(e, p) },
            combatHeight,
          )
        labels.strokeStyle = 'rgba(255,64,38,' + Math.min(0.94, e.aim) + ')'
        labels.lineWidth = 1.7
        labels.setLineDash([6, 6])
        labels.beginPath()
        labels.moveTo(sx, sy)
        labels.lineTo(ex, ey)
        labels.stroke()
        labels.setLineDash([])
      }
      labels.fillStyle = c
      labels.textAlign = 'center'
      if (hunt) {
        labels.fillStyle = '#1c0c0b'
        labels.beginPath()
        labels.arc(x, y - 4, 10, 0, tau)
        labels.fill()
        labels.fillStyle = c
        labels.font = '600 18px "Barlow Condensed"'
        labels.fillText(alert ? '!' : '?', x, y + 2)
        arc(x, y - 4, 11.2, -Math.PI / 2, -Math.PI / 2 + Math.min(e.aim, 1) * tau, c, 2.6)
      } else {
        labels.beginPath()
        labels.moveTo(x - 5, y - 5)
        labels.lineTo(x + 5, y - 5)
        labels.lineTo(x, y + 1)
        labels.fill()
      }
    }
    for (const d of game.drops) {
      if (!d.ammo && p.gun) continue
      const [x, y] = pixel(d, 0.12)
      const c = game.near === d ? '#fff1cf' : '#ffc85d'
      arc(x, y, Math.max(13, (0.69 * h) / zoom), 0, tau, c, 1.5)
      if (game.near === d) continue
      labels.fillStyle = c
      labels.font = '600 15px "Barlow Condensed"'
      labels.textAlign = 'center'
      labels.fillText(d.gun.toUpperCase() + '  ·  ' + d.ammo, x, y + (1.02 * h) / zoom)
    }
    for (const a of alerts) {
      a.age += dt
      if (a.age < 0.42) {
        const [x, y] = pixel(a)
        arc(x, y, ((a.age * h) / zoom) * 6, 0, tau, 'rgba(255,200,100,' + (0.47 - a.age) + ')', 2)
      }
    }
    while (alerts[0]?.age >= 0.42) alerts.shift()
    if (!p.alive) return
    const [x, y] = pointer.pad
      ? pixel(
          { x: p.x + Math.cos(p.yaw) * padAimDistance, y: p.y + Math.sin(p.yaw) * padAimDistance },
          combatHeight,
        )
      : [pointer.x, pointer.y]
    const c = game.slow ? '#8afdfb' : '#fff6d9'
    const r = 8 + p.cool * 11
    for (let i = 0; i < 4; i++) arc(x, y, r, (i * tau) / 4 + 0.2, ((i + 1) * tau) / 4 - 0.2, c, 2)
    arc(x, y, 1, 0, tau, c, 2)
  }
  function hud(pointer) {
    const p = game.player,
      n = game.enemies.filter((e) => !e.alive).length,
      d = game.near
    const id = [
      n,
      roomAt(p),
      p.gun,
      p.ammo,
      pointer.pad,
      !!p.dodgeCool,
      !!p.dodge,
      d?.id,
      !!d?.stun,
      game.slow,
      game.throws.length,
      startTime < 5,
    ].join('/')
    if (p.dodgeCool) $('dodge').style.setProperty('--ready', 100 * (1 - p.dodgeCool / DODGE_COOLDOWN) + '%')
    if (id === stamp) return
    stamp = id
    $('room').textContent = rooms[roomAt(p)].name
    $('tally').innerHTML =
      game.enemies.map((_, i) => '<i class="' + (i < n ? 'done' : '') + '"></i>').join('') +
      '<span>' +
      n +
      ' / ' +
      game.enemies.length +
      '</span>'
    $('gun').textContent = p.gun ? weapons[p.gun].name : 'Unarmed'
    $('ammo').hidden = !p.gun
    $('ammo').dataset.gun = p.gun || ''
    $('ammo').innerHTML = '<span>' + String(p.ammo).padStart(2, '0') + '</span>' + '<i></i>'.repeat(p.ammo)
    $('empty').hidden = p.ammo !== 0 || (!!d && (!p.gun || !!d.ammo))
    const key = pointer.pad ? 'X' : 'E'
    if (!p.gun) $('empty').textContent = game.throws.length ? 'Weapon in flight' : key + ' · Pick up or steal'
    else
      $('empty').textContent = game.drops.some((item) => item.ammo > 0)
        ? 'Empty · Find a drop'
        : 'Empty · ' + (pointer.pad ? 'RB' : 'Right click') + ' to stun'
    $('dodge').classList.toggle('recovering', !!p.dodgeCool)
    $('dodge').classList.toggle('active', !!p.dodge)
    $('dodgekey').textContent = pointer.pad ? 'A' : 'Space'
    $('slowkey').textContent = game.slow ? 'Active' : pointer.pad ? 'LT' : 'Shift'
    $('hint').hidden = startTime >= 5 || !!d || !p.gun
    $('hint').textContent = pointer.pad
      ? 'Left stick · Move　/　Right stick · Aim　/　RT · Fire　/　RB · Throw'
      : 'WASD · Move　/　Left click · Fire　/　Right click · Throw　/　E · Swap'
    $('take').hidden = !d
    if (d) {
      const action = d.stun ? 'Steal' : 'Take'
      $('take').textContent =
        d.ammo || !p.gun
          ? `${key} / ${action} ${weapons[d.gun].name} · ${d.ammo} ${d.ammo === 1 ? 'round' : 'rounds'}`
          : 'Empty weapon'
    }
  }
  function update(dt, elapsed, pointer) {
    startTime += elapsed
    const p = game.player
    if (slow !== game.slow) {
      slow = game.slow
      sound(slow ? 'slow' : 'normal')
      document.body.classList.toggle('slow', slow)
    }
    for (const e of game.events) {
      const vol = 1 / (1 + dist(e, p) * 0.115)
      sound(e.type === 'fire' && e.gun === 'Duet' ? 'Duet' : e.type, slow, (e.x - p.x) / 11, vol)
      if (['blood', 'fire', 'smash', 'impact'].includes(e.type)) fx.spawn(e)
      if (e.type === 'fire') {
        shake = Math.max(shake, e.id ? 0.032 : 0.115)
        if (e.id) alerts.push({ ...e, age: 0 })
      }
      if (e.type === 'blood') {
        shake = 0.22
        ragdolls.add(actors[e.id], game.actors[e.id], e)
      }
      if (e.type === 'smash') {
        ragdolls.environment.remove(e.x, e.y)
        level.props.get(e.x + ':' + e.y).visible = false
      }
    }
    game.events.length = 0
    ragdolls.tick(
      dt,
      (x, y) => sound('land', slow, (x - p.x) / 11, 1 / (1 + Math.hypot(x - p.x, y - p.y) * 0.15)),
      fx.pool,
    )
    looseView(ragdolls.loose)
    if (!p.dodge && p.speed > 1 && (step -= dt) < 0) {
      step = 0.22
      sound('step', slow)
    }
    localLight.position.set(p.x, 2.7, p.y)
    level.update(game.doors)
    camera(elapsed)
    // Offscreen patrols keep simulating. Skip rig updates and shadow draws beyond the camera.
    const centerY = cam.position.z - Math.cos(tilt) * 34
    for (const a of game.actors) {
      const entry = actors[a.id]
      const margin = a.alive ? 2.5 : 7
      entry.base.visible =
        Math.abs(a.x - cam.position.x) < cam.right + margin &&
        Math.abs(a.y - centerY) < cam.top / Math.sin(tilt) + margin
      if (entry.base.visible && a.alive) entry.update(a, dt)
    }
    for (const m of drops) if (m) m.visible = false
    for (const s of game.throws) {
      const m = drops[s.id],
        t = s.age / THROW_SECONDS
      m.visible = true
      m.position.set(s.x, combatHeight + 0.58 * Math.sin(t * Math.PI), s.y)
      m.rotation.set(0, Math.PI / 2 - s.dir + t * tau * 1.5, Math.PI / 2, 'YXZ')
    }
    for (const d of game.drops) {
      const m = drops[d.id]
      m.visible = true
      m.rotation.set(0, d.id * 2 + 0.6, d.gun === 'Twins' ? 0 : Math.PI / 2, 'YXZ')
      m.position.set(d.x, 0.194 + 0.032 * Math.sin(game.time * 4), d.y)
    }
    fx.tick(game, dt)
    drawMarks(elapsed, pointer)
    hud(pointer)
  }
  reset(game)
  resize()
  return { scene, cam, update, aim, reset, resize }
}
