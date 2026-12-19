import * as T from 'three'
import { droplets } from './blood.js'
import { gunlight } from './gunlight.js'
import { bridge, rider, vehicle, barrier, tollBooth } from './bridge.js'
import { duckCooldown, getaway, passengerSeat, reloadSeconds, roadCenter } from './road.js'
import { sound, motor } from './audio.js'
import { ammoDisplay } from './ammo.js'
import { cameraShake } from './cameraShake.js'
import { focusDeath } from './death.js'

const $ = (id) => document.getElementById(id)
const hud = $('marks').getContext('2d')
const golden = '#ffce78'
const clamp = T.MathUtils.clamp

function debris(scene) {
  const lighting = gunlight(scene)
  const parts = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 512)
  const fumes = new T.InstancedMesh(
    new T.IcosahedronGeometry(0.78, 0),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.48, depthWrite: false }),
    512,
  )
  parts.frustumCulled = fumes.frustumCulled = false
  const spray = droplets(512)
  scene.add(parts, fumes, spray)
  const transform = new T.Object3D(),
    tint = new T.Color()
  let bits = []
  function burst(e) {
    if (e.type === 'splash') {
      for (let i = 0; i < 146; i++) {
        const a = Math.random() * Math.PI * 2
        const r = 1 + Math.random() * 4
        bits.push({
          x: e.x + Math.cos(a),
          y: e.y + Math.sin(a),
          h: -1.27,
          a,
          color: i % 2 ? 0xbbe6ff : 0x6994b5,
          vx: Math.cos(a) * r - e.speed,
          vy: Math.sin(a) * r,
          up: 2 + Math.random() * 6.5,
          width: 0.05 + Math.random() * 0.083,
          life: 0.91,
          spray: true,
        })
      }
      return
    }
    const blood = ['blood', 'playerHit'].includes(e.type)
    const firing = ['Twins', 'Revolver', 'Orchestra'].includes(e.type)
    if (firing) lighting.flash(e.x, e.y, 1.66, e.dir, e.type === 'Orchestra' ? 1 : 0.82)
    if (e.type === 'metal' || e.type === 'glass' || e.type === 'crash')
      lighting.flash(e.x, e.y, 1.35, e.dir, e.type === 'crash' ? 1.6 : 0.75, true)
    if (e.type === 'Twins' || e.type === 'Orchestra')
      bits.push({
        x: e.x,
        y: e.y,
        h: 1.53,
        a: e.dir,
        color: 0xffd278,
        vx: Math.sin(e.dir) * 2,
        vy: -Math.cos(e.dir) * 2,
        up: 3.1,
        width: 0.037,
        life: 1.1,
      })
    const crash = e.type === 'crash'
    const glass = e.type === 'glass'
    if (!blood && !firing && !crash && !glass && !['smash', 'metal', 'impact'].includes(e.type)) return
    const count = crash ? 145 : firing ? 14 : glass ? 60 : blood ? 68 : 35
    for (let j = 0; j < count; j++) {
      const a = e.dir + (Math.random() - 0.5) * (blood ? 2 : firing ? 1 : 5.5)
      const speed = 2 + Math.random() * (crash ? 11 : 6)
      const shard = (glass || crash) && j % 2 === 0
      const chunk = crash && j % 5 === 0
      const color = blood
        ? j % 2
          ? 0xd40b14
          : 0x820a16
        : chunk
          ? j % 2
            ? 0x185349
            : 0x434654
          : shard
            ? j % 4
              ? 0x8ecfeb
              : 0xe5feff
            : j % 3
              ? 0xffb33e
              : 0xfffac3
      bits.push({
        x: e.x,
        y: e.y,
        h: crash || e.type === 'smash' ? 0.82 : 1.53,
        a,
        color,
        vx: Math.cos(a) * speed - (crash ? 5 : 0),
        vy: Math.sin(a) * speed,
        up: Math.random() * (crash ? 9 : 4) - 1,
        width: chunk ? 0.15 : shard ? 0.074 : blood ? 0.024 + Math.random() * 0.079 : 0.036,
        life: firing ? 0.07 : 0.32 + Math.random() * (crash ? 0.75 : 0.41),
        shard,
        chunk,
        blood,
      })
    }
  }
  function smoke(car, dt) {
    if (!car.wrecked && car.holes.length < 3) return
    const stream = car.wrecked ? 64 : 18
    // Sample in simulation time, so density is independent of display refresh.
    for (let n = dt * stream; n > Math.random(); n--) {
      bits.push({
        x: car.x + Math.cos(car.heading) * 1.21,
        y: car.y + Math.sin(car.heading) * 1.21,
        h: 1.18 + car.height,
        a: Math.random() * Math.PI,
        color: Math.random() < 0.5 ? 0x36323b : 0x55515b,
        vx: -4,
        vy: Math.random() * 1.25 - 0.625,
        up: 1.56,
        width: 0.09,
        life: 0.46,
        smoke: true,
      })
    }
  }
  function tick(dt, speed) {
    lighting.tick(dt)
    bits = bits.filter((p) => (p.life -= dt) > 0).slice(-512)
    parts.count = fumes.count = spray.count = 0
    bits.forEach((p) => {
      p.x += dt * p.vx
      p.vx -= dt * (p.vx + speed) * 2.4
      p.y += dt * p.vy
      if (!p.smoke) p.up -= 18 * dt
      p.h += dt * p.up
      if (!p.spray && p.h < 0.05) {
        p.h = 0.05
        p.up *= -0.43
        p.vx = -speed
      }
      transform.position.set(p.x, p.h, p.y)
      transform.rotation.set(p.shard || p.chunk ? p.life * 13 : 0, -p.a, p.up * 0.14, 'XYZ')
      transform.scale.set(p.width * (p.shard ? 1.6 : 3), p.shard ? 0.014 : p.width, p.width)
      if (p.spray) transform.scale.set(p.width, 0.24, p.width)
      if (p.blood) {
        const speed = Math.sqrt(p.vx ** 2 + p.vy ** 2)
        transform.rotation.set(0, -Math.atan2(p.vy, p.vx), Math.atan2(p.up, speed), 'YXZ')
        transform.scale.set(p.width * Math.min(5, 1 + speed * 0.48), p.width, p.width)
      }
      if (p.smoke) {
        const size = Math.sin((p.life * Math.PI) / 0.46) * 0.245
        transform.scale.setScalar(size)
        transform.rotation.x = p.life * 4
      }
      transform.updateMatrix()
      const batch = p.smoke ? fumes : p.blood ? spray : parts
      batch.setMatrixAt(batch.count, transform.matrix)
      batch.setColorAt(batch.count++, tint.setHex(p.color))
    })
    for (const batch of [parts, fumes, spray]) {
      if (!batch.count) continue
      batch.instanceMatrix.needsUpdate = true
      if (batch.instanceColor) batch.instanceColor.needsUpdate = true
    }
  }
  return {
    burst,
    smoke,
    tick,
    reset() {
      lighting.reset()
      parts.count = fumes.count = spray.count = 0
      bits = []
    },
  }
}

export function roadView(game, settings = {}) {
  const driving = game.map === getaway
  const scene = new T.Scene()
  const cam = driving
    ? new T.PerspectiveCamera(54, 1, 0.1, 100)
    : new T.OrthographicCamera(-10, 10, 6, -6, 0.1, 88)
  const road = bridge(scene, game.map, driving)
  const fx = debris(scene)
  const lark = vehicle('Lark', true)
  scene.add(lark.group)
  const driver = rider(lark.group, driving ? 'Rook' : 'Bruno')
  const passenger = driving ? null : rider(lark.group, 'Rook')
  const rivals = game.enemies.map((e) => {
    const car = vehicle('Regent', true)
    scene.add(car.group)
    return { ...car, gunner: rider(car.group, e.gun === 'Orchestra' ? 'Bruno' : 'Vince') }
  })
  const objects = game.obstacles.map((o) => {
    const car = o.car && vehicle('Regent', true, o.rival)
    const group = car ? car.group : driving ? barrier() : tollBooth()
    scene.add(group)
    if (car && !driving) {
      const paint = new T.MeshStandardMaterial({ color: 0xb89464, roughness: 0.48 })
      group.traverse((mesh) => {
        if (mesh.material?.name === 'Billiard green') mesh.material = paint
      })
    }
    return { group, car, gunner: o.rival && rider(group, 'Bruno') }
  })
  const updateAmmo = ammoDisplay($('ammo'))
  const vec = new T.Vector3(),
    ray = new T.Raycaster(),
    plane = new T.Plane(new T.Vector3(0, 1, 0), -1.6)
  const shake = cameraShake(cam, settings)
  let duck = 0,
    slow = false,
    ending = 0
  function reset(g) {
    game = g
    fx.reset()
    shake.reset()
    duck = ending = 0
    slow = false
  }
  function resize() {
    const r = Math.min(devicePixelRatio, 2)
    $('marks').width = innerWidth * r
    $('marks').height = innerHeight * r
    hud.setTransform(r, 0, 0, r, 0, 0)
    const aspect = innerWidth / innerHeight
    if (driving) {
      cam.aspect = aspect
      cam.fov = clamp(54 / aspect, 54, 84)
    } else {
      cam.top = Math.max(6.75, 8 / aspect)
      cam.bottom = -cam.top
      cam.right = cam.top * aspect
      cam.left = -cam.right
    }
    cam.updateProjectionMatrix()
    shake.update(0, slow)
  }
  function aim(x, y) {
    if (driving) return {}
    ray.setFromCamera({ x: (2 * x) / innerWidth - 1, y: 1 - (2 * y) / innerHeight }, cam)
    ray.ray.intersectPlane(plane, vec)
    return { yaw: Math.atan2(vec.z - game.player.y, vec.x - game.player.x), target: { x: vec.x, y: vec.z } }
  }
  function pixel({ x, y }, h = 1.6, camera = shake.cam) {
    vec.set(x, h, y).project(camera)
    return [((vec.x + 1) * innerWidth) / 2, ((1 - vec.y) * innerHeight) / 2]
  }
  function line(a, b, color, width) {
    hud.beginPath()
    hud.moveTo(...a)
    hud.lineTo(...b)
    hud.strokeStyle = color
    hud.lineWidth = width
    hud.stroke()
  }
  function bend(x) {
    return roadCenter(game.map, game.distance + x) - roadCenter(game.map, game.distance)
  }
  function targets() {
    for (const s of game.shots) {
      const tail = s.x - s.vx * 0.035
      line(
        pixel({ x: s.x, y: s.y + bend(s.x) }),
        pixel({ x: tail, y: s.y - s.vy * 0.035 + bend(tail) }),
        '#ffdf88',
        3,
      )
    }
    if (!game.player.alive) return
    for (const car of game.rivals) {
      if (!car.gunner.aim) continue
      const [x, y] = pixel({ x: car.x, y: car.y + bend(car.x) }, 2.24)
      const near = Math.abs(car.x) < 3.8 && game.speed > 7
      const color = near && car.gunner.aim < 1 ? golden : '#ff7251'
      const s = clamp(innerHeight / 46, 10, 22)
      hud.fillStyle = color
      hud.beginPath()
      hud.moveTo(x - s, y - s * 1.65)
      hud.lineTo(x, y - s * 1.23)
      hud.lineTo(x + s, y - s * 1.65)
      hud.lineTo(x, y - s * 0.58)
      hud.closePath()
      hud.fill()
      hud.font = '600 ' + Math.round(s * 1.04) + 'px "Barlow Condensed"'
      hud.textAlign = 'center'
      hud.fillStyle = '#0a0c17e0'
      hud.fillRect(x - 1.6 * s, y - 3.3 * s, 3.2 * s, 1.49 * s)
      hud.fillStyle = color
      hud.fillText(near ? 'RAM' : '!', x, y - 2.21 * s)
      hud.fillStyle = '#ff543b'
      hud.fillRect(x - 1.6 * s, y - 1.96 * s, 3.2 * s * car.gunner.aim, 0.16 * s)
    }
  }
  function marks(pointer) {
    const p = game.player
    hud.clearRect(0, 0, innerWidth, innerHeight)
    hud.save()
    hud.shadowColor = '#080b14'
    hud.shadowBlur = 5
    const remaining = Math.max(0, Math.ceil(game.map.length - game.distance))
    $('room').textContent = game.map.name
    $('tally').textContent = remaining + ' m'
    $('tally').setAttribute('aria-label', remaining + ' metres to go')
    const take = $('take')
    take.hidden = driving ? game.started : game.time > 3.6
    take.querySelector('kbd').textContent = driving ? (pointer.pad ? 'RT' : 'W') : pointer.pad ? 'A' : 'Space'
    take.querySelector('span').textContent = driving ? 'Accelerate' : 'Duck'
    if (driving) {
      targets()
      // The driving view has no gunsight. Show the cursor briefly for the pause button.
      if (p.alive && !pointer.pad && performance.now() - pointer.moved < 1500) {
        hud.beginPath()
        hud.arc(pointer.x, pointer.y, 4, 0, Math.PI * 2)
        hud.fillStyle = '#fff6d9'
        hud.fill()
      }
      const integrity = $('integrity')
      integrity.querySelector('progress').value = game.integrity / game.map.integrity
      integrity.classList.toggle('urgent', game.integrity <= game.map.integrity * 0.35)
      const goal = $('ram-goal')
      goal.textContent = 'Rivals out  ' + game.rivalScore
      goal.classList.toggle('met', game.takedowns >= game.required)
      $('gun').textContent = 'Lark  ·  ' + Math.round(game.speed * 2.237) + ' mph'
      const left = Math.max(0, game.limit - game.time)
      $('timer').textContent = left.toFixed(1) + ' s'
      $('timer').classList.toggle('urgent', left < 7)
    } else {
      $('gun').textContent = p.reload ? 'Reloading · ' + p.reload.toFixed(1) + ' s' : 'Pearl & Onyx'
      updateAmmo(p)
      $('charge').value = game.slowRemaining / game.difficulty.bulletTime
      $('recovery').value = 1 - p.dodgeCool / duckCooldown
      $('dodge').classList.toggle('active', !!p.duck)
      $('dodge').classList.toggle('recovering', !!p.dodgeCool)
      $('release').hidden = !game.slowExhausted
      $('release').textContent = pointer.pad ? 'Release LT' : 'Release Shift'
      for (const e of game.enemies) {
        if (!p.alive || !e.active || !e.alive || Math.abs(e.x) > 8) continue
        const [x, y] = pixel(e)
        const radius = clamp(innerHeight * 0.043, 15, 48)
        const color = e.aim > 0.69 ? '#ff4d39' : golden
        if (e.aim) {
          hud.setLineDash([6, 5])
          line([x, y], pixel(p), color, 1.5 + e.aim)
          hud.setLineDash([])
        }
        hud.beginPath()
        hud.arc(x, y, radius, 0, Math.PI * 2)
        if (e.gun === 'Orchestra') {
          hud.fillStyle = color
          for (const i of [-1, 0, 1])
            hud.fillRect(x + (i * 0.24 - 0.065) * radius, y - radius * 1.45, radius * 0.13, radius * 0.26)
        }
        hud.strokeStyle = '#fff1bf88'
        hud.lineWidth = 1.5
        hud.stroke()
        hud.beginPath()
        hud.arc(x, y, radius, -Math.PI / 2, Math.PI * (2 * e.aim - 0.5))
        hud.strokeStyle = color
        hud.lineWidth = 4
        hud.stroke()
      }
      for (const s of game.shots)
        line(pixel(s), pixel({ x: s.x - s.vx * 0.029, y: s.y - s.vy * 0.029 }), '#ffdf88', 4)
      if (!p.alive) {
        hud.restore()
        return
      }
      const [x, y] = pointer.pad
        ? pixel({ x: p.x + Math.cos(p.yaw) * 3.1, y: p.y + Math.sin(p.yaw) * 3.1 }, 1.6, cam)
        : [pointer.x, pointer.y]
      if (p.reload) {
        hud.beginPath()
        hud.arc(x, y, 19, -Math.PI / 2, Math.PI * (1.5 - (2 * p.reload) / reloadSeconds))
        hud.strokeStyle = golden
        hud.lineWidth = 3
        hud.stroke()
      }
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        line([x + dx * 5, y + dy * 5], [x + dx * 13, y + dy * 13], p.duck ? '#999' : '#fff8ed', 2)
    }
    hud.restore()
  }
  function update(dt, elapsed, pointer, deathAge = 0) {
    const p = game.player
    if (slow !== game.slow) {
      slow = game.slow
      sound(slow ? 'slow' : 'normal')
      document.body.classList.toggle('slow', slow)
    }
    if (game.status === 'playing') motor(game.speed, slow)
    for (const e of game.events) {
      sound(e.type, slow, (driving ? e.y : e.x) / 9)
      fx.burst(driving ? { ...e, y: e.y + bend(e.x), speed: game.speed } : e)
      if (e.player) shake.fire(e.type, e.dir)
      if (e.type === 'crash') shake.impact(0.18)
      if (driving && e.type === 'metal') shake.impact(0.07)
      if (e.type === 'glass' || e.type === 'smash' || e.type === 'playerHit')
        shake.impact(driving ? 0.14 : 0.05)
    }
    game.events.length = 0
    if (game.status !== 'playing') ending += dt
    fx.smoke(p.car, dt)
    if (driving) {
      for (const o of game.obstacles)
        if (o.car && o.active && o.wrecked && !o.sunk)
          fx.smoke({ ...o, y: o.y + bend(o.x), heading: o.yaw }, dt)
    } else {
      for (const e of game.enemies) if (e.active) fx.smoke(e.car, dt)
    }
    fx.tick(dt, game.speed)
    road(game.distance, game.breaches)
    if (driving) {
      cam.position.set(-11, 15, p.y * 0.49)
      cam.lookAt(9, 0, p.y * 0.31 + bend(14) * 0.52)
    } else {
      const follow = p.car.y * 0.24
      cam.position.set(0, 27, 15 + follow)
      cam.lookAt(0, 0.85, follow)
      duck = T.MathUtils.damp(duck, p.duck || !p.alive ? 1 : 0, 31, dt)
      const reloading = Math.sin((Math.PI * p.reload) / reloadSeconds)
      passenger(
        { ...p, ...passengerSeat, yaw: p.yaw - p.car.heading },
        0.42 - duck * 0.44,
        dt,
        duck * 0.53 + reloading * 0.27,
      )
      game.enemies.forEach((e, i) => {
        const car = rivals[i]
        car.group.visible = e.active
        if (!e.active) return
        const body = e.car
        car.group.position.set(body.x, body.height, body.y)
        car.group.rotation.set(body.roll, -body.heading, body.pitch, 'YZX')
        car.damage(body)
        car.roll(dt * (game.speed + e.vx))
        // The hips stay on the inside of the door as the gunman folds
        // back into the cabin. The whole pose travels with the wreck.
        const fall = e.alive ? 0 : T.MathUtils.smoothstep(game.time + ending - e.down, 0, 0.37)
        car.gunner(
          {
            ...e,
            x: -0.15,
            y: -e.lane * (0.69 - 0.38 * fall),
            gun: e.alive ? e.gun : null,
          },
          0.57 - 0.37 * fall,
          dt,
          0,
          -e.lane * (0.63 - 1.55 * fall),
        )
      })
    }
    shake.update(elapsed, slow)
    if (deathAge && settings.shake !== 'Off') focusDeath(shake.cam, p, deathAge)
    lark.group.position.z = p.car.y
    lark.group.rotation.set(driving ? -game.lateral * 0.007 : p.car.roll, -p.car.heading, 0, 'YZX')
    lark.damage(p.car)
    lark.roll(dt * game.speed)
    driver({ x: -0.32, y: -0.34, yaw: 0, speed: 0, gun: null, flash: 0 }, 0.28, dt)
    game.obstacles.forEach((o, i) => {
      const { group, car, gunner } = objects[i]
      group.visible = o.active !== false && o.x > -13 && o.x < 76
      if (!group.visible) return
      const y = o.y + bend(o.x)
      if (car) {
        const angle = Math.atan2(bend(o.x + 1) - bend(o.x - 1), 2)
        group.position.set(o.x, o.height, y)
        group.rotation.set(o.roll, -o.yaw - angle, o.pitch, 'YZX')
        car.damage(o)
        car.roll(dt * o.speed)
        if (gunner) {
          const firing = o.gunner.aim > 0
          gunner(
            {
              ...o.gunner,
              x: -0.15,
              y: -o.side * (firing ? 0.69 : 0.31),
              gun: firing ? 'Orchestra' : null,
              yaw: o.gunner.yaw - o.yaw - angle,
            },
            firing ? 0.57 : 0.22,
            dt,
            0,
            o.side * (firing ? -0.63 : 0.92),
          )
        }
      } else {
        // Knock barriers flat, leaving the boards behind on the asphalt.
        const fall = o.hit ? Math.min(1, (game.time - o.hitTime) * 3) : 0
        group.position.set(o.x + fall * 1.7, fall * 0.12, y)
        group.rotation.set(0, (o.push || 0) * fall * 0.3, (-fall * Math.PI) / 2)
      }
    })
    marks(pointer)
  }
  return { scene, cam: shake.cam, reset, resize, aim, update }
}
