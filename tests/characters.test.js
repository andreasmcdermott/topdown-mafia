import { before, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Vector3 } from 'three'
import { loadModels, person } from '../src/assets.js'
import { DODGE_SECONDS, weapons } from '../src/sim.js'

before(async () => {
  const sources = {}
  for (const name of ['Rook', 'Nell', 'Bruno', 'Slug', 'Vince', 'Pearl', 'Onyx', 'Orchestra', 'Duet']) {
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

test('Rook keeps both gloves on the handles through pickups, recoil, vaults and bat swings', () => {
  const rig = person('Rook')
  const grips = {
    Orchestra: [[0, -0.027, -0.023], [0.018, 0.018, 0.362]],
    Duet: [[0, -0.01, -0.025], [0.018, -0.022, 0.29]],
    Revolver: [[0, -0.035, -0.03], [0.065, -0.062, -0.025]],
    Bat: [[0, 0, 0.068], [0, 0, -0.041]],
  }
  for (const [gun, targets] of Object.entries(grips)) {
    for (let i = 0; i < 60; i++) {
      const yaw = i / 10
      const swinging = gun === 'Bat' && i >= 12
      rig.update({
        ...actor, gun, yaw, speed: i < 12 ? 0 : 4,
        flash: gun !== 'Bat' && i % 3 === 1 ? 0.061 : 0,
        swing: swinging ? { yaw, windup: 0.36, time: (i - 36) / 66 } : null,
        dodge: i >= 20 && i < 40 ? DODGE_SECONDS * (40 - i) / 20 : 0, dodgeDir: 0,
        vault: i >= 20 && i < 40 ? { height: 1, distance: 3.6, entry: 1, exit: 2.5 } : null,
      }, 1 / 60)
      const weapon = rig.hands.children[0]
      for (const [j, hand] of [rig.bones.HandR, rig.bones.HandL].entries()) {
        // Centre of the curled fingers in the original pistol's coordinate frame.
        const centre = hand.children[0].localToWorld(new Vector3(-0.033, -0.03, 0))
        const error = weapon.worldToLocal(centre).distanceTo(new Vector3(...targets[j]))
        assert.ok(error < 0.001, `${gun} ${hand.name} missed by ${error} at frame ${i}`)
      }
    }
  }
})

test('a paused long gun pose stays steady and releases the shoulders on swapping back to pistols', () => {
  const rig = person('Rook')
  const twins = { ...actor, gun: 'Twins' }
  rig.update(twins, 1 / 60)
  const shoulder = position(rig.bones.ArmL)
  rig.update({ ...actor, gun: 'Orchestra' }, 0)
  const turned = position(rig.bones.ArmL)
  assert.ok(shoulder.distanceTo(turned) > 0.1)
  rig.update({ ...actor, gun: 'Orchestra' }, 0)
  assert.ok(position(rig.bones.ArmL).distanceTo(turned) < 0.001)
  rig.update(twins, 0)
  assert.ok(position(rig.bones.ArmL).distanceTo(shoulder) < 0.001)
})

test('Vince has narrower shoulders than Bruno and a detachable boater', () => {
  const vince = person('Vince'), bruno = person('Bruno')
  const width = ({ bones }) => position(bones.ArmR).distanceTo(position(bones.ArmL))
  assert.ok(width(vince) < width(bruno))
  const hat = vince.bones.Head.getObjectByName('LooseHat')
  assert.ok(hat?.isMesh)
  assert.notEqual(hat.geometry, bruno.bones.Head.getObjectByName('LooseHat').geometry)
})

test('guards keep both fists on the weapon through a run, recoil, reload, swing and stun', () => {
  for (const [name, gun, right, left] of [
    ['Nell', 'Duet', [0, -0.01, -0.025], [0.018, -0.022, 0.22]],
    ['Bruno', 'Orchestra', [0, -0.027, -0.023], [0.018, 0.018, 0.362]],
    ['Vince', 'Revolver', [0, -0.035, -0.03], [0.065, -0.062, -0.025]],
    ['Slug', 'Bat', [0, 0, 0.086], [0, 0, -0.041]],
  ]) {
    const rig = person(name)
    const rest = rig.bones.HandL.quaternion.clone()
    for (let i = 0; i < 70; i++) {
      const yaw = i / 10
      rig.update({
        ...actor, gun, yaw, speed: i < 15 ? 4 : 0, stun: i >= 60 ? 0.7 : 0,
        flash: gun !== 'Bat' && i === 15 ? 0.061 : 0,
        reload: i >= 16 && i < 60 ? (weapons[gun].reload || 0) * (60 - i) / 44 : 0,
        swing: gun === 'Bat' && i >= 16 && i < 60 ? { yaw, windup: 0.36, time: (i - 38) / 60 } : null,
      }, 1 / 60)
      const weapon = rig.hands.children[0]
      for (const [hand, target] of [[rig.bones.HandR, right], [rig.bones.HandL, left]]) {
        const centre = hand.localToWorld(new Vector3(0, 0.085, 0))
        const error = weapon.worldToLocal(centre).distanceTo(new Vector3(...target))
        assert.ok(error < 0.001, `${name} ${hand.name} missed by ${error} at frame ${i}`)
      }
    }
    rig.update({ ...actor, gun: null }, 1 / 60)
    assert.equal(rig.hands.children.length, 0)
    assert.ok(rig.bones.HandL.quaternion.angleTo(rest) < 0.001)
  }
})

test('coat trails a dash, holds when paused and settles after braking at different frame rates', () => {
  for (const name of ['Rook', 'Nell']) {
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
