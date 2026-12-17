import * as T from 'three'
import { model, person } from './assets.js'
import { builder, canvasMap, plane, halo, sun } from './geometry.js'

export function street() {
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(36, 1, 0.1, 60)
  scene.background = new T.Color(0x081021)
  scene.fog = new T.FogExp2(0x0b1728, 0.089)
  scene.add(new T.HemisphereLight(0xffeee1, 0xb999a1, 1.06))
  const key = sun(scene, 3, 6, 4, 1.55, 7)
  const actor = person('Rook', false),
    car = model('Regent')
  actor.base.position.set(1.11, 0, 1.48)
  actor.base.rotation.y = -0.395
  scene.add(actor.base)
  car.position.set(-0.034, 0, -0.88)
  car.rotation.y = -2.21
  scene.add(car)
  const b = builder(),
    { box, tube } = b
  const brass = 0xb88a54,
    basalt = 0x1b2530
  const texture = canvasMap(1024, 1024, (c, w, h) => {
    c.fillStyle = '#131d2c'
    c.fillRect(0, 0, w, h)
    for (let i = 0; i < 17000; i++) {
      c.fillStyle = Math.random() < 0.5 ? '#77859922' : '#00061645'
      c.fillRect(Math.random() * w, Math.random() * h, Math.random() * 45, Math.random() * 3)
    }
    for (let j = 0; j < 8; j++)
      for (let i = 0; i < 5; i++) {
        c.strokeStyle = '#12141b'
        c.lineWidth = 3
        c.strokeRect(i * 256 - (j % 2) * 128, j * 128, 256, 128)
      }
  })
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.repeat.set(10, 10)
  const ground = plane(texture, 40, 40, 0, 0, 0)
  ground.material.transparent = false
  ground.material.depthWrite = true
  ground.material.roughness = 0.35
  ground.material.metalness = 0.24
  scene.add(ground)
  function light(x, z, y, c, p, r) {
    const o = new T.PointLight(c, p, r)
    o.position.set(x, y, z)
    scene.add(o)
  }
  light(2.9, 0, 2.34, 0xff9c43, 15, 5)
  light(-0.24, 2, 2.9, 0x94bdff, 6, 5)
  light(-2, 1, 1.6, 0x5db5ee, 11, 4)
  for (let i = -8; i < 9; i++) {
    const x = i * 2.56,
      z = -5.65
    box(x, z, 0.88, 2.53, 0.7, 6.5, 0x422e2c)
    box(x, z + 0.4, 3.28, 2.55, 0.32, 0.16, brass, 'gold')
    box(x, z + 0.47, 0.52, 2.55, 0.52, 0.83, basalt)
    box(x - 1.23, z + 0.62, 2, 0.25, 0.37, 4.35, basalt)
    box(x - 1.23, z + 0.69, 2, 0.067, 0.36, 4.35, brass)
    for (const y of [1.94, 4.53]) {
      box(x, z + 0.377, y, 1.84, 0.17, 2.05, basalt)
      for (let k = -2; k <= 2; k++)
        for (let j = -2; j <= 2; j++) {
          box(
            x + k * 0.326,
            z + 0.48,
            y + j * 0.375,
            0.289,
            0.079,
            0.347,
            Math.random() < 0.2 ? 0xbd652a : 0xf9a34b,
            'glow',
          )
        }
      halo(scene, x, z + 0.61, y, 3.94, 3.13, 0xe26e24, 0.59, false)
    }
    box(x, z + 0.63, 3.09, 2.56, 0.9, 0.15, basalt)
  }
  box(0, -4.23, 0.049, 38, 2.9, 0.122, 0x56505a)
  for (let i = -13; i < 14; i++) box(i * 1.18, -2.74, 0.05, 1.156, 0.23, 0.15, 0x675f62)
  const sign = canvasMap(1400, 174, (c) => {
    c.fillStyle = '#1b1620'
    c.fillRect(0, 0, 1400, 174)
    c.fillStyle = '#ffcd84'
    c.font = '80px Georgia,serif'
    c.textAlign = 'center'
    c.fillText('T H E   M A R L O W E', 700, 118)
    for (const y of [6, 17, 154, 166]) c.fillRect(0, y, 1400, 2)
  })
  scene.add(plane(sign, 4.8, 0.6, 2.12, -4.31, 2.97, false, false))
  for (const x of [-3.15, 3.43, 5.76]) {
    tube(x, -2.87, 1.24, 0.041, 2.6, basalt)
    tube(x, -2.87, 0.27, 0.109, 0.49, basalt)
    tube(x, -2.87, 2.42, 0.18, 0.1, brass, 'gold')
    b.piece('vase', x, -2.87, 2.65, 0.204, 0.204, 0.43, 0xffdc95, 'glow')
    b.piece('prism', x, -2.87, 2.976, 0.255, 0.255, 0.24, basalt)
    for (let i = 0; i < 4; i++)
      tube(
        x + 0.123 * Math.cos((i * Math.PI) / 2),
        -2.87 + 0.123 * Math.sin((i * Math.PI) / 2),
        2.66,
        0.012,
        0.48,
        brass,
      )
    halo(scene, x, -2.5, 2.65, 3.85, 4.7, 0xff902b, 0.85, false)
    light(x, -2.45, 2.66, 0xff942f, 12, 6)
    halo(scene, x, 0, 0.02, 2, 9, 0xf0923d, 0.43)
  }
  car.updateMatrixWorld()
  for (const k of [-1, 1]) {
    const p = car.localToWorld(new T.Vector3(2.17, 1.01, k * 0.64))
    halo(scene, p.x, p.z + 0.02, p.y, 1.59, 1.32, 0xffb849, 0.95, false)
    halo(scene, p.x, p.z + 0.018, p.y, 0.42, 0.437, 0xffefab, 1, false)
    halo(scene, p.x, p.z + 1.2, 0.019, 0.9, 4.33, 0xffb557, 0.45)
    light(p.x, p.z + 0.29, 1, 0xffb354, 2.35, 3)
  }
  for (let i = 0; i < 250; i++) {
    const x = Math.random() * 7 - 3.5
    box(
      x,
      Math.random() * 4.6 - 1,
      0.018,
      Math.random() * 0.131,
      0.004,
      0.002,
      i % 2 ? 0x766157 : 0x455970,
      'glow',
    )
  }
  scene.add(b.bake())
  halo(scene, 1.1, 1.45, 0.012, 1.83, 1.56, 0x060511, 0.91, true, false)
  halo(scene, 0, -0.9, 0.016, 6.21, 5.79, 0x080618, 1, true, false)
  const rain = new Float32Array(6 * 720)
  for (let i = 0; i < rain.length; i += 6) {
    rain[i] = Math.random() * 12 - 6
    rain[i + 1] = Math.random() * 6
    rain[i + 2] = Math.random() * 9 - 5.4
    rain[i + 3] = rain[i] + 0.022
    rain[i + 4] = rain[i + 1] + 0.11
    rain[i + 5] = rain[i + 2]
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(rain, 3))
  const lines = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({ color: 0xbddaf4, transparent: true, opacity: 0.21, depthWrite: false }),
  )
  scene.add(lines)
  let elapsed = 0
  function update(dt, aspect) {
    elapsed += dt
    actor.update(null, dt)
    cam.aspect = aspect
    cam.updateProjectionMatrix()
    const z = 5.39 + Math.max(0, 1.38 - aspect) * 1.6
    cam.position.set(0.12 * Math.sin(elapsed * 0.17), 0.86, z)
    cam.lookAt(aspect < 1 ? 0.65 : 0.042, 1.14, 0)
    for (let i = 0; i < rain.length; i += 6) {
      rain[i] -= dt * 1.2
      rain[i + 1] -= dt * 6
      if (rain[i + 1] < 0) {
        rain[i + 1] += 6
        rain[i] += 1.2
      }
      rain[i + 3] = rain[i] + 0.022
      rain[i + 4] = rain[i + 1] + 0.11
    }
    geo.attributes.position.needsUpdate = true
  }
  return { scene, cam, update }
}
