import * as T from 'three'
import { ensemble, costume } from './ensemble.js'
import { person, equipment } from './assets.js'
import { Ragdolls } from './ragdolls.js'
import { lampView } from './lampview.js'
import { propView } from './propview.js'
import { hotel } from './hotel.js'
import { effects } from './effects.js'
import { casings } from './casings.js'
import { ammoDisplay } from './ammo.js'
import { cameraShake } from './cameraShake.js'
import { focusDeath } from './death.js'
import { sound } from './audio.js'
import { dist, padAimDistance, usable, weapons, STUN_SECONDS, THROW_SECONDS, DODGE_COOLDOWN } from './sim.js'
import { combatHeight } from './level.js'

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
const lines = ['There he is!', 'Get him!', 'Light him up!', 'I see him!']
export function makeView(game, settings) {
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-10, 10, 7, -7, 0.1, 88)
  const shake = cameraShake(cam, settings)
  const { bounds, roomAt, rooms, walls } = game.map
  const partitions = walls()
  let ragdolls, looseView, lamps
  let mapOpacity = 1
  const cast = game.map.civilians && ensemble(scene, game)
  const express = game.map.id === 'express'
  const level = hotel(scene, game),
    fx = effects(scene, level.surfaces, bounds),
    brass = casings(scene)
  let callout,
    quiet = 0,
    line = 0
  const spoke = new Set()
  let w,
    h,
    zoom,
    step = 0,
    stamp = '',
    slow = false
  const updateAmmo = ammoDisplay($('ammo'))
  const focus = new T.Vector2(),
    actors = [],
    drops = [],
    notes = [],
    alerts = []
  const localLight = new T.PointLight(0xffda9f, 5.4, 5.8)
  const candleLight = new T.PointLight(0xff9e42, 0, 4.5)
  scene.add(localLight, candleLight)
  let candle
  function lightCandles(p, dt) {
    let nearest,
      best = 9
    for (const item of ragdolls.loose.candles) {
      if (!item.lit) continue
      const range = Math.hypot(p.x - item.position.x, p.y - item.position.z)
      const score = range - (item === candle ? 0.7 : 0)
      if (score < best) {
        best = score
        nearest = item
      }
    }
    // Dim before changing fixtures so the pool doesn't jump between tables.
    if (nearest !== candle && candleLight.intensity < 0.1) candle = nearest
    const flicker = 1 + 0.07 * Math.sin(game.time * 13) + 0.04 * Math.sin(game.time * 23)
    const power = candle && nearest === candle ? 4.8 * flicker : 0
    if (candle) candleLight.position.copy(candle.position).y += 0.45
    candleLight.intensity = dt ? T.MathUtils.damp(candleLight.intensity, power, 14, dt) : power
  }
  function reset(g) {
    game = g
    candle = null
    candleLight.intensity = 0
    ragdolls?.dispose()
    ragdolls = new Ragdolls(scene, g)
    lamps ??= lampView(scene, ragdolls.loose.lamps, g.map)
    looseView ??= propView(scene, ragdolls.loose.items)
    looseView(ragdolls.loose, true)
    fx.reset()
    brass.reset()
    callout = null
    quiet = 0
    spoke.clear()
    shake.reset()
    mapOpacity = 1
    step = 0
    slow = false
    stamp = ''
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
      if (express && a === g.enemies.at(-1)) costume(entry, a.model, 0xffdf9f)
      scene.add(entry.base)
      actors.push(entry)
      entry.update(a, 0)
    }
    notes.length = alerts.length = 0
    for (const item of drops) if (item) item.visible = false
    // Each original weapon keeps its ID as it changes hands or flies through the air.
    for (const e of g.actors)
      if (!drops[e.id]) {
        const m = equipment(e.gun)
        if (e.gun === 'Twins') {
          for (const child of m.children) child.position.x *= 0.5
        }
        if (e.gun === 'Bat') m.children[0].position.z = -0.355
        if (e.gun === 'Revolver') m.children[0].position.z = -0.125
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
    const p = game.player
    const bias = Math.min(1, zoom * 0.065)
    focus.x = T.MathUtils.damp(focus.x, p.x + Math.cos(p.yaw) * bias, 4, dt)
    focus.y = T.MathUtils.damp(focus.y, p.y + Math.sin(p.yaw) * bias, 4, dt)
    const x = T.MathUtils.clamp(
      focus.x,
      bounds.left + Math.min(8.35, cam.right * 0.848),
      bounds.right - Math.min(8.35, cam.right * 0.848),
    )
    const y = T.MathUtils.clamp(
      focus.y,
      bounds.top + Math.min(6.1, zoom * 0.46, (bounds.bottom - bounds.top) / 2),
      bounds.bottom - Math.min(6.1, zoom * 0.46, (bounds.bottom - bounds.top) / 2),
    )
    cam.position.set(x, Math.sin(tilt) * 34 + 0.35, y + Math.cos(tilt) * 34)
    cam.lookAt(x, 0.35, y)
    level.focusShadows(cam, x, y)
    shake.update(dt, slow)
  }
  function pixel(p, height = 0.01, camera = shake.cam) {
    p3.set(p.x, height, p.y).project(camera)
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
      if (game.trainCut) {
        labels.fillStyle = '#0b101e'
        labels.fillRect(bounds.left, bounds.top, game.trainCut - bounds.left, height)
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
  function speak(id) {
    const guard = game.actors[id]
    if (!settings.callouts || quiet > 0 || spoke.has(id) || !guard.alive || guard.reload) return
    const [x, y] = pixel(guard, 2.22)
    if (x < 60 || x > w - 60 || y < 52 || y > h) return
    spoke.add(id)
    const text = guard.gun === 'Bat' ? 'Batter up!' : lines[line++ % lines.length]
    callout = { guard, text, remaining: 1.05 }
    quiet = 3
  }
  function drawCallout(x, y) {
    labels.save()
    labels.globalAlpha = Math.min(1, callout.remaining * 5)
    labels.font = '600 16px "Barlow Condensed"'
    const width = Math.ceil(labels.measureText(callout.text).width / 2) + 10
    labels.translate(x, y - 34)
    labels.fillStyle = '#ffedc9'
    labels.beginPath()
    labels.roundRect(-width, -12, width * 2, 24, 5)
    labels.moveTo(-5, 11)
    labels.lineTo(0, 16)
    labels.lineTo(5, 11)
    labels.fill()
    labels.shadowBlur = 0
    labels.fillStyle = '#241711'
    labels.fillText(callout.text, 0, 5)
    labels.restore()
  }
  function drawMarks(dt, pointer) {
    quiet -= dt
    if (callout && ((callout.remaining -= dt) <= 0 || !callout.guard.seen || !settings.callouts))
      callout = null
    labels.clearRect(0, 0, w, h)
    labels.shadowBlur = 4
    labels.shadowColor = '#090308'
    const p = game.player
    if (!p.alive) return
    minimap(p, dt)
    for (const e of game.enemies) {
      if (!e.alive) continue
      const [ux, uy] = pixel(e, 2.22)
      const x = T.MathUtils.clamp(ux, 17, w - 17),
        y = T.MathUtils.clamp(uy, 25, h - 18)
      if ((x !== ux || y !== uy) && e.state !== 'attack') continue
      if (express && e === game.enemies.at(-1) && x === ux && y === uy) {
        labels.textAlign = 'center'
        labels.fillStyle = '#ffe797'
        labels.font = '600 16px "Barlow Condensed"'
        labels.fillText('THE DON', x, y - 23)
      }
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
      if (e.swing?.time < 0) {
        const { yaw, time, windup } = e.swing
        const { reach, halfArc } = weapons.Bat
        const [sx, sy] = pixel(e)
        const radius = (reach * h) / zoom
        labels.save()
        labels.translate(sx, sy)
        labels.scale(1, Math.sin(tilt))
        labels.beginPath()
        labels.moveTo(0, 0)
        labels.arc(0, 0, radius, yaw - halfArc, yaw + halfArc)
        labels.closePath()
        labels.fillStyle = 'rgba(255,55,30,' + (0.32 + (0.22 * time) / windup) + ')'
        labels.fill()
        arc(0, 0, radius, yaw - halfArc, yaw + halfArc, c, 2)
        labels.restore()
      } else if (alert && e.aim > 0.16) {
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
        if (alert && callout?.guard === e && p.alive && x > 60 && x < w - 60 && y > 52 && y === uy)
          drawCallout(x, y)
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
      if (!usable(d) && p.gun) continue
      const [x, y] = pixel(d, 0.12)
      const near = game.near === d
      const radius = Math.max(13, (0.59 * h) / zoom)
      if (near) arc(x, y, radius, 0, tau, '#fff1cf', 1.6)
      else {
        // Leave gaps around distant drops so the weapon itself stays legible.
        for (let i = 0; i < 4; i++) {
          const angle = (i * tau) / 4
          arc(x, y, radius, angle - 0.42, angle + 0.42, '#ffc85d', 1.5)
        }
      }
    }
    if (notes.length) {
      labels.save()
      labels.font = 'bold 21px serif'
      labels.textAlign = 'center'
      labels.fillStyle = '#ffe69e'
      for (const note of notes) {
        note.age += dt
        const [x, y] = pixel(note, 1.72)
        labels.globalAlpha = Math.max(0, 1 - note.age / 0.78)
        labels.fillText('♪', x + 8 * Math.sin(note.age * 8), y - 58 * note.age)
      }
      labels.restore()
      while (notes[0]?.age >= 0.78) notes.shift()
    }
    for (const a of alerts) {
      a.age += dt
      if (a.age < 0.42) {
        const [x, y] = pixel(a)
        arc(x, y, ((a.age * h) / zoom) * 6, 0, tau, 'rgba(255,200,100,' + (0.47 - a.age) + ')', 2)
      }
    }
    while (alerts[0]?.age >= 0.42) alerts.shift()
    const [x, y] = pointer.pad
      ? pixel(
          { x: p.x + Math.cos(p.yaw) * padAimDistance, y: p.y + Math.sin(p.yaw) * padAimDistance },
          combatHeight,
          cam,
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
    const recovery = $('recovery')
    const ready = 1 - p.dodgeCool / DODGE_COOLDOWN
    if (recovery.value !== ready) recovery.value = ready
    const charge = $('charge')
    const fraction = game.slowRemaining / game.difficulty.bulletTime
    if (charge.value !== fraction) charge.value = fraction
    const id = [
      n,
      roomAt(p),
      p.gun,
      p.ammo,
      p.side,
      pointer.pad,
      !!p.dodgeCool,
      !!p.dodge,
      d?.id,
      d?.gun,
      d?.ammo,
      !!d?.stun,
      game.slowExhausted,
    ].join('/')
    if (id === stamp) return
    stamp = id
    $('room').textContent = rooms[roomAt(p)].name
    $('tally').textContent = n + ' / ' + game.enemies.length
    $('tally').setAttribute('aria-label', n + ' of ' + game.enemies.length + ' guards down')
    $('gun').textContent = p.gun ? weapons[p.gun].name : 'Unarmed'
    updateAmmo(p)
    $('dodge').classList.toggle('recovering', !!p.dodgeCool)
    $('dodge').classList.toggle('active', !!p.dodge)
    $('release').hidden = !game.slowExhausted
    $('release').textContent = pointer.pad ? 'Release LT' : 'Release Shift'
    const take = $('take')
    take.hidden = !d
    if (!take.hidden) {
      take.querySelector('kbd').textContent = pointer.pad ? 'X' : 'E'
      const action = d.stun ? 'Steal ' : ''
      const rounds = d.gun === 'Bat' ? '' : ' · ' + d.ammo
      take.querySelector('span').textContent = action + weapons[d.gun].name + rounds
    }
  }
  function update(dt, elapsed, pointer, deathAge = 0) {
    const p = game.player
    if (slow !== game.slow) {
      slow = game.slow
      sound(slow ? 'slow' : 'normal')
      document.body.classList.toggle('slow', slow)
    }
    for (const e of game.events) {
      const vol = 1 / (1 + dist(e, p) * 0.115)
      let cue = e.type
      if (e.type === 'alert') speak(e.id)
      if (e.type === 'piano' && (!notes.length || notes.at(-1).age > 0.07)) notes.push({ ...e, age: 0 })
      if (e.type === 'blood' && e.id === 0) cue = 'playerHit'
      if (e.type === 'impact' && ['shelf', 'crate', 'door', 'piano'].includes(e.kind)) cue = 'wood'
      if (e.type === 'impact' && e.kind === 'barrel') cue = 'metal'
      if (e.type === 'smash' && e.kind === 'planter') cue = 'shatter'
      if (e.pane) {
        ragdolls.loose.glass.shatter({ position: new T.Vector3(e.x, e.height, e.y), variant: 3 }, e.dir, 1)
        ragdolls.loose.active = true
      }
      if (e.type === 'explosion') shake.impact(0.42 * vol)
      if (e.type === 'uncouple') shake.impact(0.08 * vol)
      if (e.type === 'fire' || e.type === 'reload' || e.type === 'eject') {
        brass.eject(e)
        if (e.type === 'fire') cue = e.gun
        else if (e.type === 'eject') cue = 'clatter'
        else if (e.gun === 'Duet') cue = 'shells'
      }
      // Breaking the bulb already emits the glass sound.
      if (e.type !== 'lamp' && !(e.type === 'smash' && ['mirror', 'barrel'].includes(e.kind)))
        sound(cue, slow, (e.x - p.x) / 11, vol, e)
      if (e.pane || ['blood', 'fire', 'smash', 'impact', 'lamp', 'explosion'].includes(e.type))
        fx.spawn(e, game)
      if (e.type === 'fire') {
        if (e.id === 0) shake.fire(e.gun, e.yaw)
        else {
          shake.impact(0.022 * vol)
          alerts.push({ ...e, age: 0 })
        }
      }
      if (e.type === 'blood') {
        shake.impact(e.id === 0 ? 0.15 : 0.095 * vol)
        ragdolls.add(actors[e.id], game.actors[e.id], e)
      }
      if (e.type === 'smash') {
        level.props.get(e.x + ':' + e.y).visible = false
      }
    }
    game.events.length = 0
    ragdolls.tick(
      dt,
      (x, y) => sound('land', slow, (x - p.x) / 11, 1 / (1 + Math.hypot(x - p.x, y - p.y) * 0.15)),
      (x, y) => fx.pool(x, y, game),
    )
    looseView(ragdolls.loose)
    if (!p.dodge && p.speed > 1 && (step -= dt) < 0) {
      step = 0.22
      sound('step', slow)
    }
    localLight.position.set(p.x, 2.7, p.y)
    lightCandles(p, dt)
    lamps(ragdolls.loose.lamps, p, dt)
    level.update(game.doors, game, dt)
    cast?.(game, dt)
    camera(elapsed)
    if (deathAge && settings.shake !== 'Off') focusDeath(shake.cam, p, deathAge)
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
    brass.tick(game, dt, (r) => {
      sound('casing', slow, (r.x - p.x) / 11, (r.shell ? 0.65 : 1) / (1 + dist(r, p) * 0.22))
    })
    fx.tick(game, dt)
    drawMarks(elapsed, pointer)
    hud(pointer)
  }
  reset(game)
  resize()
  const render = level.render && ((renderer) => level.render(renderer, shake.cam))
  return { scene, cam: shake.cam, update, aim, reset, resize, render }
}
