import { before, test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Vector3 } from 'three'
import { loadModels } from '../src/assets.js'
import { performer } from '../src/performer.js'
import { speakeasy } from '../src/speakeasy.js'

const cast = speakeasy.civilians
before(async () => {
  const sources = {}
  for (const name of ['Iris', 'Leon']) {
    const bytes = await readFile(new URL('../models/' + name + '.glb', import.meta.url))
    sources[name] = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength)
  }
  await loadModels(sources)
})

const mesh = (rig) => rig.base.getObjectByProperty('isSkinnedMesh', true)
const position = (rig, name) => rig.base.getObjectByName(name).getWorldPosition(new Vector3())

test('Bluebird outfits vary colors and accessories while sharing the same base mesh', () => {
  for (const name of ['Iris', 'Leon']) {
    const people = cast.filter((a) => a.model === name)
    const variants = people.map((a) => mesh(performer(a)).geometry)
    assert.ok(new Set(variants.map((v) => v.index.count)).size > 1)
    assert.ok(variants.every((v) => v.attributes.position === variants[0].attributes.position))
    assert.notDeepEqual(variants[0].attributes.color.array, variants[1].attributes.color.array)
    assert.equal(mesh(performer(people[0])).geometry, variants[0])
  }
})

test('both routines move the arms and feet, keeping a foot planted through every step', () => {
  for (const name of ['Iris', 'Leon']) {
    for (const routine of ['Swing', 'Charleston']) {
      const a = cast.find((c) => c.model === name && c.routine === routine)
      const rig = performer(a)
      let last, hand, reach = 0, step = 0
      for (let frame = 0; frame <= 48; frame++) {
        rig.update(a, 1 / 24, frame / 24)
        const feet = ['FootL', 'FootR'].map((bone) => position(rig, bone))
        if (last) {
          const movement = feet.map((p, i) => p.distanceTo(last[i]))
          assert.ok(Math.min(...movement) < 0.001)
          step = Math.max(step, ...movement)
        }
        last = feet
        const current = position(rig, 'HandR')
        hand ??= current
        reach = Math.max(reach, current.distanceTo(hand))
      }
      assert.ok(reach > 0.25 && step > 0.02)
      assert.ok(position(rig, 'HandR').distanceTo(hand) < 0.001)
    }
  }
})

test('guests and musicians hold on pause, run on evacuation and resume on beat after restart', () => {
  for (const a of cast) {
    const rig = performer(a)
    rig.update(a, 0, 0)
    const start = position(rig, 'HandR')
    rig.update(a, 0.25, 0.25)
    const paused = position(rig, 'HandR')
    assert.ok(paused.distanceTo(start) > 0.001)
    rig.update(a, 0, 0.25)
    assert.ok(position(rig, 'HandR').distanceTo(paused) < 0.001)
    const fleeing = { ...a, speed: 4.35 }
    rig.update(fleeing, 0.5, 0.75)
    const foot = position(rig, 'FootL')
    rig.update(fleeing, 0.15, 0.9)
    assert.ok(position(rig, 'FootL').distanceTo(foot) > 0.05)
    rig.update(a, 0, 0)
    assert.ok(position(rig, 'HandR').distanceTo(start) < 0.001)
  }
})
