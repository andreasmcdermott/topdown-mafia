import test from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Scene } from 'three'
import { Game } from '../src/sim.js'
import { effects } from '../src/effects.js'
import { advanceParticle, ceramic, liquid, metal, floor } from '../src/particles.js'
import { rect } from '../src/level.js'

function particle(props) {
  return { x: 0, y: 0, h: 1, vx: 0, vy: 0, vh: 0, hops: 0, ...props }
}

test('a fast chip bounces off the first wall face while retaining tangential velocity', () => {
  const game = { blocks: [rect(2, 0, 0.32, 6), rect(1, 0, 0.32, 6)] }
  const chip = particle({ vx: 45, vy: 3 })
  advanceParticle(chip, game, 0.083, 0.03, ceramic)
  assert.ok(chip.x < 0.81 && chip.vx < 0)
  assert.ok(chip.vy > 0 && chip.vy < 3)
  assert.ok(chip.vh < 0)
})

test('a low chip hits the side of a desk while a higher casing lands on top', () => {
  const desk = rect(1.5, 0, 2, 2, 'desk')
  const game = { blocks: [desk] }
  const chip = particle({ vx: 10 })
  advanceParticle(chip, game, 0.08, 0.03, ceramic)
  assert.ok(chip.x < 0.47 && chip.vx < 0)
  const brass = particle({ h: 1.65, vx: 2.9 })
  for (let i = 0; i < 100; i++) advanceParticle(brass, game, 1 / 60, 0.03, metal)
  assert.equal(brass.rest, desk)
  assert.ok(brass.h > 1.2 && brass.h < 1.22)
  assert.ok(brass.hops >= 2)
})

test('a casing resumes falling if the crate underneath it breaks', () => {
  const crate = rect(0, 0, 2, 2, 'crate', 1)
  const game = { blocks: [crate] }
  const brass = particle({ h: 1.8 })
  for (let i = 0; i < 90; i++) advanceParticle(brass, game, 1 / 60, 0.03, metal)
  assert.equal(brass.rest, crate)
  crate.hp = 0
  game.blocks.length = 0
  for (let i = 0; i < 100; i++) advanceParticle(brass, game, 1 / 60, 0.03, metal)
  assert.equal(brass.rest, floor)
})

test('a blood drop splashes on a closed door and passes through an open doorway', () => {
  const game = new Game()
  const door = game.doors.find((d) => d.x === 12 && d.y === 15)
  const fling = () => {
    const drop = particle({ x: 11.5, y: 15, vx: 13 })
    advanceParticle(drop, game, 0.08, 0.02, liquid)
    return drop
  }
  const stopped = fling()
  assert.equal(stopped.splash.block.kind, 'door')
  assert.ok(stopped.x < 12 && !stopped.vx && stopped.vh < 0)
  Object.assign(game.player, { x: door.x - 1, y: door.y })
  game.updateDoors(0.4)
  assert.ok(fling().x > 12)
})

test('breaking the northwest lobby planter keeps flying and settled fragments inside the hotel', (t) => {
  const game = new Game(), scene = new Scene(), fx = effects(scene)
  t.mock.method(Math, 'random', () => game.random())
  const partition = game.blocks.filter((b) => b.y === 10 && (b.kind === 'wall' || b.kind === 'door'))
  const planter = game.solid.find((b) => b.kind === 'planter' && b.x === 2.3 && b.y === 11.25)
  const s = { x: planter.x + 1, y: planter.y, speed: 31, dir: Math.PI, age: 0 }
  game.shot(s, 0.05)
  assert.equal(planter.hp, 0)
  for (const e of game.events) if (e.type === 'impact' || e.type === 'smash') fx.spawn(e, game)
  const bits = scene.getObjectByName('Flying fragments')
  const spray = scene.getObjectByName('Ricochet sparks')
  const dust = scene.getObjectByName('Smoke and dust')
  const rubble = scene.getObjectByName('Settled fragments')
  const matrix = new Matrix4()
  for (let frame = 0; frame < 80; frame++) {
    fx.tick(game, frame % 2 ? 0.083 : 1 / 120)
    for (const batch of [bits, spray, rubble, dust]) {
      for (let i = 0; i < batch.count; i++) {
        batch.getMatrixAt(i, matrix)
        const x = matrix.elements[12]
        assert.ok(x >= 0.16, 'crossed exterior wall')
        // The closed panels are thinner than the adjacent wall.
        const face = partition.find((b) => Math.abs(x - b.x) <= b.w / 2)
        assert.ok(matrix.elements[14] >= face.y + face.h / 2, 'crossed lounge partition')
        assert.ok(matrix.elements[13] > 0, 'fell through floor')
      }
    }
  }
  assert.equal(bits.count, 0)
  assert.equal(spray.count, 0)
  assert.equal(dust.count, 0)
  assert.ok(rubble.count >= 79)
  fx.reset()
  assert.equal(rubble.count, 0)
})

test('a casing rebounds from a swinging panel along its current normal', () => {
  const g=new Game(), door=g.doors[4]
  door.open=1/3
  g.updateDoors(0)
  const leaf=door.panels[0]
  const brass=particle({x:leaf.x-.5*leaf.sin,y:leaf.y+.5*leaf.cos,vx:10*leaf.sin,vy:-10*leaf.cos})
  advanceParticle(brass,g,.06,.02,metal)
  assert.ok(-brass.vx*leaf.sin+brass.vy*leaf.cos>4)
  assert.ok(Math.abs(brass.vx*leaf.cos+brass.vy*leaf.sin)<1e-6)
})
