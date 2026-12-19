import test from 'node:test'
import assert from 'node:assert/strict'
import { OrthographicCamera, PerspectiveCamera, Vector3 } from 'three'
import { advanceDeath, deathMotion, focusDeath } from '../src/death.js'
import { STEP } from '../src/sim.js'

test('death slows over 200 ms, holds 20% for 500 ms and returns to full speed over 300 ms', () => {
  const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-8)
  close(deathMotion(0.1), 0.08)
  close(deathMotion(0.2), 0.12)
  close(deathMotion(0.7), 0.22)
  close(deathMotion(0.85), 0.28)
  close(deathMotion(1), 0.4)
  close(deathMotion(1.1), 0.5)
  // A death during bullet time starts at 27% instead of jumping back to full speed.
  close(deathMotion(0.2, true), 0.047)
  close(deathMotion(0.7, true), 0.147)
  for (const fps of [24, 60, 144]) {
    let time = 0
    const game = { shots: [], afterDeath(dt) { time += dt } }
    for (let i = 0; i < fps; i++) advanceDeath(game, i / fps, (i + 1) / fps)
    close(time, Math.floor(0.4 / STEP) * STEP)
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
