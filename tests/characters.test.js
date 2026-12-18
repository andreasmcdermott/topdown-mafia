import { before, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Vector3 } from 'three'
import { loadModels, person } from '../src/assets.js'
import { DODGE_SECONDS } from '../src/sim.js'

before(async () => {
  const sources = {}
  for (const name of ['Rook', 'Nell', 'Pearl', 'Onyx']) {
    const data = await readFile(new URL('../models/' + name + '.glb', import.meta.url))
    sources[name] = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
  }
  await loadModels(sources)
})

const actor = { x: 1, y: 4, yaw: 0, alive: true, speed: 0, flash: 0 }
const position = (o) => o.getWorldPosition(new Vector3())

test('both grips follow the play weapons during aim, alternating recoil and a side dodge', () => {
  const rig = person('Rook')
  for (let i = 0; i < 48; i++) {
    rig.update({
      ...actor, gun: 'Twins', yaw: i / 10, side: i % 2 ? 1 : -1, flash: i % 3 ? 0.05 : 0,
      speed: i < 12 ? 0 : 4, vx: 4, dodge: Math.max(0, DODGE_SECONDS - i / 60), dodgeDir: Math.PI / 2,
    }, 1 / 60)
    const guns = rig.hands.children[0].children
    for (const [index, hand] of [rig.bones.HandR, rig.bones.HandL].entries()) {
      const socket = hand.children[0]
      assert.ok(position(socket).distanceTo(position(guns[index])) < 0.001)
      assert.ok(socket.getWorldDirection(new Vector3()).dot(guns[index].getWorldDirection(new Vector3())) > 0.999)
    }
  }
})

test('coat trails a dash, holds when paused and settles after braking at different frame rates', () => {
  for (const name of ['Rook', 'Nell', 'Slug']) {
    const rig = person(name)
    const hem = rig.bones.CoatHem
    const dash = { ...actor, speed: 12, vx: 10, vy: 6 }
    rig.update(dash, 1 / 30)
    const first = hem.rotation.x
    for (let i = 0; i < 10; i++) rig.update(dash, 1 / 60)
    assert.ok(first > 0 && hem.rotation.x > first && hem.rotation.x < 0.65)
    assert.ok(hem.rotation.z < -0.1)
    const held = hem.quaternion.clone()
    rig.update(actor, 0)
    assert.ok(held.angleTo(hem.quaternion) < 1e-6)
    for (let i = 0; i < 30; i++) rig.update(actor, 1 / 24)
    assert.ok(Math.hypot(hem.rotation.x, hem.rotation.z) < 0.001)
  }
})
