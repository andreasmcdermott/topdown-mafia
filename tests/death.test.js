import test from 'node:test'
import assert from 'node:assert/strict'
import { OrthographicCamera, PerspectiveCamera, Vector3 } from 'three'
import { advanceDeath, deathMotion, focusDeath } from '../src/death.js'
import { STEP } from '../src/sim.js'

test('death holds 20% speed for 600 ms and reaches full speed after another 400 ms', () => {
  const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8)
  close(deathMotion(0.4), 0.08)
  close(deathMotion(0.6), 0.12)
  close(deathMotion(0.8), 0.20)
  close(deathMotion(1), 0.36)
  close(deathMotion(1.1), 0.46)
  for (const fps of [24, 60, 144]) {
    let time = 0
    const game = { shots: [], afterDeath(dt) { time += dt } }
    for (let i = 0; i < fps; i++) advanceDeath(game, i / fps, (i + 1) / fps)
    close(time, Math.floor(0.36 / STEP) * STEP)
  }
})

test('the camera push brings an off-center player closer to the center on foot and on the road', () => {
  for (const cam of [new OrthographicCamera(-10, 10, 6, -6), new PerspectiveCamera(54, 1.6)]) {
    cam.position.set(0, 22, 11)
    cam.lookAt(0, 0, 0)
    cam.updateMatrixWorld()
    const player = { x: 6, y: 4 }
    const distance = () => {
      const p = new Vector3(player.x, 0.8, player.y).project(cam)
      return Math.hypot(p.x, p.y)
    }
    const start = distance()
    focusDeath(cam, player, 1)
    assert.ok(distance() < start)
    assert.equal(cam.zoom, 1.08)
  }
})
