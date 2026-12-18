import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Matrix4 } from 'three'
import { casings } from '../src/casings.js'
import { Game, STEP } from '../src/sim.js'

test('fired brass leaves the active hand, bounces, settles and clears on reset', () => {
  const scene = new Scene(), game = new Game(), brass = casings(scene)
  const mesh = scene.children[0]
  const position = new Matrix4()
  game.fire(game.player, -Math.PI / 2)
  const shot = game.events.find((e) => e.type === 'fire')
  brass.eject(shot)
  assert.equal(mesh.count, 2)
  let hits = 0
  const step = () => {
    brass.tick(game, STEP, () => hits++)
    mesh.getMatrixAt(0, position)
  }
  step()
  assert.ok(Math.abs(position.elements[12] - (shot.x - 0.15 * Math.cos(shot.yaw))) < 0.04)
  for (let i = 0; i < 240; i++) step()
  assert.equal(hits, 1)
  assert.ok(position.elements[13] < 0.1)
  const rest = position.clone()
  step()
  assert.deepEqual(rest, position)
  brass.reset()
  assert.equal(mesh.count, 0)
})

test('Duet ejects a pair on reload, Orchestra ejects once per shot, and the pool is bounded', () => {
  const scene = new Scene(), brass = casings(scene)
  const mesh = scene.children[0]
  const event = { gun: 'Duet', x: 4, y: 4, yaw: 0, type: 'fire' }
  brass.eject(event)
  assert.equal(mesh.count, 0)
  brass.eject({ ...event, type: 'reload' })
  assert.equal(mesh.count, 4)
  const automatic = { ...event, gun: 'Orchestra' }
  brass.eject(automatic)
  assert.equal(mesh.count, 6)
  for (let i = 0; i < 300; i++) brass.eject(automatic)
  assert.equal(mesh.count, mesh.instanceMatrix.count)
})

test('Rook ejects both spent shells once when the Duet runs dry and gets no reload', () => {
  const game = new Game(), brass = casings(new Scene())
  Object.assign(game.player, { gun: 'Duet', ammo: 2 })
  for (let i = 0; i < 360; i++) game.tick({ fire: true, yaw: Math.PI / 2 })
  const fired = game.events.filter((e) => e.type === 'fire')
  const opened = game.events.filter((e) => e.type === 'eject')
  assert.equal(fired.length, 2)
  assert.equal(opened.length, 1)
  assert.equal(game.player.ammo, 0)
  let shells = 0
  for (const e of [...fired, ...opened]) brass.eject(e)
  for (let i = 0; i < 180; i++) brass.tick(game, STEP, () => shells++)
  assert.equal(shells, 2)
})

test('the revolver retains cases until the cylinder opens for reload', () => {
  const scene = new Scene(), brass = casings(scene)
  const shot = { gun: 'Revolver', x: 4, y: 4, yaw: 0, type: 'fire' }
  for (let i = 0; i < 6; i++) brass.eject(shot)
  assert.equal(scene.children[0].count, 0)
  brass.eject({ ...shot, type: 'reload' })
  assert.equal(scene.children[0].count, 12)
})
