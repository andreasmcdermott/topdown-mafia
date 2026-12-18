import * as T from 'three'
import { advanceParticle, metal } from './particles.js'
import { combatHeight } from './level.js'

const limit = 192
const random = T.MathUtils.randFloat

// A sleeve and a bright rim per round. Settled brass stays in the ring until reused.
export function casings(scene) {
  const mesh = new T.InstancedMesh(
    new T.CylinderGeometry(1, 1, 1, 8),
    new T.MeshBasicMaterial(),
    limit * 2,
  )
  mesh.frustumCulled = false
  mesh.count = 0
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)
  const pose = new T.Object3D(), tint = new T.Color()
  const rounds = []
  let next = 0

  function eject(e) {
    const shell = e.gun === 'Duet'
    const cylinder = e.gun === 'Revolver'
    // The revolver and shotgun hold their spent cases until the action opens.
    if (shell || cylinder ? e.type === 'fire' : e.type !== 'fire') return
    const twin = e.gun === 'Twins'
    const offset = twin ? -0.15 : 0.36
    const sides = cylinder ? [-1, 1, -1, 1, -1, 1] : shell ? [-1, 1] : [twin ? -e.side : 1]
    for (const side of sides) {
      const angle = e.yaw + side * random(1.5, 2.25)
      const speed = cylinder ? random(0.45, 1.6) : random(1.75, 3.45)
      const i = next++ % limit
      rounds[i] = {
        x: e.x + offset * Math.cos(e.yaw),
        y: e.y + offset * Math.sin(e.yaw),
        h: e.height ?? combatHeight,
        vx: speed * Math.cos(angle),
        vy: speed * Math.sin(angle),
        vh: cylinder ? random(-1, 0.55) : random(1.45, 3.25),
        spin: random(14, 28) * side,
        angle, tilt: 0, shell, hops: 0,
      }
      mesh.setColorAt(2 * i, tint.setHex(shell ? 0xe43921 : 0xf2ac39))
      mesh.setColorAt(2 * i + 1, tint.setHex(shell ? 0xffc04e : 0xffefab))
      mesh.instanceColor.needsUpdate = true
    }
    mesh.count = rounds.length * 2
  }

  function tick(game, dt, onBounce) {
    for (const [i, r] of rounds.entries()) {
      if (r.rest && r.rest.hp !== 0) continue
      const radius = r.shell ? 0.041 : 0.028
      const length = r.shell ? 0.19 : 0.125
      const hops = r.hops
      advanceParticle(r, game, dt, radius, metal)
      r.angle += r.spin * 0.4 * dt
      r.tilt = r.rest ? Math.PI / 2 : r.tilt + r.spin * dt
      if (!hops && r.hops) onBounce(r)
      pose.position.set(r.x, r.h, r.y)
      pose.rotation.set(r.tilt, r.angle, 0, 'YXZ')
      pose.scale.set(radius, length, radius)
      pose.updateMatrix()
      mesh.setMatrixAt(i * 2, pose.matrix)
      pose.translateY(-length * 0.42)
      pose.scale.set(radius * 1.15, length * 0.24, radius * 1.15)
      pose.updateMatrix()
      mesh.setMatrixAt(i * 2 + 1, pose.matrix)
      mesh.instanceMatrix.needsUpdate = true
    }
  }
  function reset() {
    next = rounds.length = mesh.count = 0
  }
  return { eject, tick, reset }
}
