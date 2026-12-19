import test from 'node:test'
import assert from 'node:assert/strict'
import { BoxGeometry, CylinderGeometry, Matrix4, Mesh, Scene, Vector3 } from 'three'
import { effects } from '../src/effects.js'
import { Game } from '../src/sim.js'

test('blood scales with impact, stops at cover and clears on restart', () => {
  const game = new Game(), scene = new Scene(), fx = effects(scene)
  const marks = scene.getObjectByName('Floor stains')
  game.blocks = game.cover = [{ x: 12, y: 13.2, w: 0.32, h: 20, kind: 'wall' }]
  const matrix = new Matrix4()
  let last = 0
  for (const impact of [1, 1.45, 2.4]) {
    fx.spawn({ type: 'blood', x: 11.4, y: 13.2, dir: 0, impact }, game)
    for (let i = 0; i < 80; i++) fx.tick(game, 1 / 60)
    assert.ok(marks.count > last)
    last = marks.count
    for (let i = 0; i < marks.count; i++) {
      marks.getMatrixAt(i, matrix)
      assert.ok(matrix.elements[12] <= 11.841)
      if (matrix.elements[13] > 0.04) {
        const normal = new Vector3(0, 1, 0).transformDirection(matrix)
        assert.ok(Math.abs(normal.x) > 0.999, 'wall splashes lie flat against the panel')
      }
    }
    fx.reset()
    assert.equal(marks.count, 0)
  }
})

test('the full footprint of a blood pool stays on the near side of a partition', () => {
  const game = new Game(), scene = new Scene(), fx = effects(scene)
  const marks = scene.getObjectByName('Floor stains')
  const matrix = new Matrix4()
  fx.pool(11.82, 12, game)
  assert.ok(marks.count > 0)
  for (let i = 0; i < marks.count; i++) {
    marks.getMatrixAt(i, matrix)
    const m = matrix.elements
    assert.ok(m[12] + Math.hypot(m[0], m[8]) <= 11.84001)
  }
})

test('wall holes follow the struck side of the trim near projectile height', () => {
  const scene = new Scene(), surfaces = new Scene()
  surfaces.add(new Mesh(new BoxGeometry(6, 1.34, 0.418)))
  surfaces.add(new Mesh(new BoxGeometry(0.418, 1.34, 6)))
  surfaces.position.y = 0.67
  surfaces.updateMatrixWorld()
  const fx = effects(scene, surfaces)
  const holes = scene.getObjectByName('Bullet holes')
  const matrix = new Matrix4()
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const height = nx ? 1.27 : 0.95
    fx.spawn({
      type: 'impact', kind: 'wall', dir: Math.atan2(-nz, -nx), height,
      x: nx ? nx * 0.16 : 2, y: nz ? nz * 0.16 : 2,
    })
    for (let i = holes.count - 2; i < holes.count; i++) {
      holes.getMatrixAt(i, matrix)
      const normal = new Vector3(0, 0, 1).transformDirection(matrix)
      const center = new Vector3().setFromMatrixPosition(matrix)
      assert.ok(normal.distanceTo(new Vector3(nx, 0, nz)) < 1e-6)
      assert.ok(Math.abs(center.dot(normal) - 0.209) < 0.004)
      assert.ok(Math.abs(center.y - height) <= 0.220001 && center.y <= 1.28)
    }
  }
  assert.equal(holes.count, 8)
})

test('equal-height shots scatter vertically and keep each hole and its rim together', (t) => {
  const scene = new Scene()
  const wall = new Mesh(new BoxGeometry(6, 1.34, 0.32).translate(0, 0.67, 0))
  const fx = effects(scene, wall)
  const holes = scene.getObjectByName('Bullet holes')
  const matrix = new Matrix4()
  const random = t.mock.method(Math, 'random')
  const heights = []
  for (const roll of [0.1, 0.6, 0.9]) {
    random.mock.mockImplementation(() => roll)
    fx.spawn({ type: 'impact', kind: 'wall', x: 0, y: 0.16, dir: -Math.PI / 2, height: 1.27 })
    holes.getMatrixAt(holes.count - 2, matrix)
    const height = matrix.elements[13]
    holes.getMatrixAt(holes.count - 1, matrix)
    assert.equal(matrix.elements[13], height)
    heights.push(height)
  }
  assert.ok(heights[0] < heights[1] && heights[1] < heights[2])
  assert.ok(heights[2] - heights[0] > 0.1 && heights[2] <= 1.28)
})

test('a grazing hit on a square pillar collider places both layers on the faceted shaft', () => {
  const scene = new Scene()
  const shaft = new Mesh(new CylinderGeometry(0.36, 0.36, 1.72, 14).translate(0, 0.93, 0))
  const fx = effects(scene, shaft)
  fx.spawn({ type: 'impact', kind: 'column', x: 0.39, y: 0.4, centerX: 0, centerY: 0, dir: -Math.PI / 2 })
  const holes = scene.getObjectByName('Bullet holes')
  assert.equal(holes.count, 2)
  for (let i = 0; i < holes.count; i++) {
    const matrix = new Matrix4()
    holes.getMatrixAt(i, matrix)
    const center = new Vector3().setFromMatrixPosition(matrix)
    const normal = new Vector3(0, 0, 1).transformDirection(matrix)
    assert.ok(normal.x > 0 && normal.z > 0 && Math.abs(normal.y) < 1e-6)
    assert.ok(Math.abs(center.dot(normal) - 0.36 * Math.cos(Math.PI / 14)) < 0.004)
    assert.ok(Math.abs(center.y - 1.27) <= 0.220001)
  }
})

test('bullet holes outlast sparks, have a bounded pool and clear on restart', () => {
  const shaft = new Mesh(new CylinderGeometry(0.36, 0.36, 1.72, 14).translate(2.3, 0.93, 13.8))
  const game = new Game(), scene = new Scene(), fx = effects(scene, shaft)
  const holes = scene.getObjectByName('Bullet holes')
  const strike = { type: 'impact', kind: 'column', x: 2.3, y: 14.195, centerX: 2.3, centerY: 13.8, dir: -Math.PI / 2 }
  fx.spawn(strike, game)
  for (let i = 0; i < 90; i++) fx.tick(game, 1 / 60)
  assert.equal(holes.count, 2)
  for (let i = 0; i < 500; i++) fx.spawn(strike, game)
  assert.equal(holes.count, holes.instanceMatrix.count)
  fx.reset()
  assert.equal(holes.count, 0)
})

test('gunfire lights the muzzle for a full frame, then smoke outlasts the flash', () => {
  const scene = new Scene(), game = new Game(), fx = effects(scene)
  const lamps = scene.children.filter((o) => o.isPointLight)
  const flares = scene.getObjectByName('Gun flares')
  const smoke = scene.getObjectByName('Smoke and dust')
  const sparks = scene.getObjectByName('Ricochet sparks')
  const shot = { type: 'fire', gun: 'Twins', x: 6, y: 14, height: 1.32, yaw: 0 }
  fx.spawn(shot, game)
  const muzzle = lamps.find((o) => o.intensity > 0)
  assert.deepEqual(muzzle.position.toArray(), [6, 1.32, 14])
  const peak = muzzle.intensity
  fx.tick(game, 0.08)
  assert.equal(muzzle.intensity, peak)
  assert.equal(flares.count, 1)
  fx.tick(game, 0.08)
  fx.tick(game, 0.08)
  assert.ok(muzzle.intensity < peak / 10)
  assert.equal(flares.count, 0)
  assert.equal(sparks.count, 0)
  assert.ok(smoke.count > 0)
  for (let i = 0; i < 60; i++) fx.tick(game, 1 / 60)
  assert.equal(smoke.count, 0)
  for (let i = 0; i < 100; i++) fx.spawn(shot, game)
  fx.tick(game, 1 / 120)
  assert.equal(scene.children.filter((o) => o.isPointLight).length, lamps.length)
  assert.ok(lamps.every((o) => !o.castShadow))
  for (const batch of [smoke, flares]) assert.equal(batch.count, batch.instanceMatrix.count)
  assert.ok(sparks.count > 0)
  fx.reset()
  fx.tick(game, 1 / 60)
  for (const batch of [smoke, flares, sparks]) assert.equal(batch.count, 0)
  assert.ok(lamps.every((o) => !o.intensity))
})

test('long gun light reaches the barrel but stops at intervening cover', () => {
  const scene = new Scene(), fx = effects(scene)
  const shot = { type: 'fire', gun: 'Duet', x: 6, y: 14, yaw: 0 }
  const muzzleX = (cover) => {
    fx.reset()
    fx.spawn(shot, { cover })
    return scene.children.find((o) => o.isPointLight && o.intensity > 0).position.x
  }
  const nell = muzzleX([])
  assert.ok(nell > 7)
  shot.id = 0
  const duet = muzzleX([])
  shot.gun = 'Orchestra'
  const orchestra = muzzleX([])
  assert.ok(nell < duet)
  shot.id = 1
  const bruno = muzzleX([])
  assert.ok(bruno > duet && duet > orchestra && orchestra > 7)
  assert.ok(muzzleX([{ x: 6.85, y: 14, w: 0.3, h: 4 }]) <= 6.701)
})

test('blood follows the arc in 3D and its mist dissipates before the pool finishes spreading', () => {
  const game = new Game(), scene = new Scene(), fx = effects(scene)
  const drops = scene.getObjectByName('Droplets')
  const mist = scene.getObjectByName('Smoke and dust')
  const marks = scene.getObjectByName('Floor stains')
  const m = new Matrix4()
  fx.spawn({ type: 'blood', dir: 0, x: 6, y: 14 }, game)
  fx.tick(game, 1 / 60)
  assert.ok(drops.count > 0 && mist.count > 0)
  drops.getMatrixAt(0, m)
  assert.ok(m.elements[0] > 0, 'first jet points forward')
  assert.ok(drops.material.isMeshStandardMaterial)
  assert.ok(marks.receiveShadow)
  for (let i = 0; i < 80; i++) fx.tick(game, 1 / 60)
  assert.equal(drops.count, 0)
  assert.equal(mist.count, 0)
  assert.ok(marks.count > 0)
  const slot = marks.count
  fx.pool(6, 14, game)
  marks.getMatrixAt(slot, m)
  const initial = m.getMaxScaleOnAxis()
  fx.tick(game, 0.1)
  marks.getMatrixAt(slot, m)
  assert.ok(m.getMaxScaleOnAxis() > initial)
  fx.reset()
  fx.tick(game, 0.1)
  assert.equal(marks.count, 0)
})
