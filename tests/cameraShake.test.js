import test from 'node:test'
import assert from 'node:assert/strict'
import { OrthographicCamera, PerspectiveCamera } from 'three'
import { cameraShake, shakeLevels } from '../src/cameraShake.js'

test('weapon kicks oppose the shot, with the strongest response from the shotgun', () => {
  const steady = new OrthographicCamera()
  const shake = cameraShake(steady, { shake: 'Normal' })
  const distances = ['Twins', 'Orchestra', 'Revolver', 'Duet'].map((gun) => {
    shake.fire(gun, 0)
    shake.update(1 / 60, false)
    assert.ok(shake.cam.position.x < 0)
    assert.equal(steady.position.length(), 0)
    return shake.cam.position.length()
  })
  assert.ok(distances.every((d, i) => !i || d > distances[i - 1]))
  shake.reset()
  shake.fire('Twins', Math.PI / 2)
  shake.update(0, false)
  assert.ok(shake.cam.position.y > 0)
})

test('all shake levels apply to firing and impacts, including car crashes', () => {
  for (const steady of [new OrthographicCamera(), new PerspectiveCamera()]) {
    const settings = {}
    const shake = cameraShake(steady, settings)
    for (const hit of [() => shake.fire('Duet', 0), () => shake.impact(0.18)]) {
      let previous = 0
      for (settings.shake of shakeLevels) {
        shake.reset()
        hit()
        shake.update(0, false)
        const distance = shake.cam.position.length()
        if (settings.shake === 'Off') assert.equal(distance, 0)
        else assert.ok(distance > previous)
        previous = distance
      }
      settings.shake = 'Off'
      shake.update(0, false)
      settings.shake = 'Intense'
      shake.update(0, false)
      assert.equal(shake.cam.position.length(), 0)
    }
  }
})

test('sustained fire stays bounded, follows a moving camera and leaves no drift', () => {
  const steady = new OrthographicCamera()
  const shake = cameraShake(steady, { shake: 'Intense' })
  for (let frame = 0; frame < 240; frame++) {
    steady.position.x += 0.1
    if (frame % 6 === 0) shake.fire('Orchestra', 0)
    shake.impact(0.01)
    shake.update(1 / 60, false)
    const distance = shake.cam.position.distanceTo(steady.position)
    assert.ok(distance < 0.25)
    if (frame % 6 === 0) assert.ok(distance > 0.2)
  }
  shake.reset()
  shake.update(0, false)
  assert.deepEqual(shake.cam.matrixWorld, steady.matrixWorld)
})

test('bullet time stretches the rebound and the camera settles at the same time across frame rates', () => {
  function sample(fps, slow, seconds) {
    const shake = cameraShake(new OrthographicCamera(), { shake: 'Normal' })
    shake.fire('Duet', 0)
    for (let i = 0; i <= Math.round(fps * seconds); i++) shake.update(1 / fps, slow)
    return shake.cam.position.length()
  }
  assert.equal(sample(60, false, 0.3), 0)
  assert.ok(sample(60, true, 0.3) > 0.03)
  assert.ok(Math.abs(sample(30, true, 0.3) - sample(120, true, 0.3)) < 1e-8)
  assert.equal(sample(60, true, 0.6), 0)
})
