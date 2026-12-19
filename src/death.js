import { MathUtils, Vector3 } from 'three'
import { STEP } from './sim.js'

export const deathDuration = 1

// Integrate the speed curve so a frame crossing either boundary stays accurate.
// Hold 20% speed for 0.4 s, ramp to full speed by 0.8 s, then play out normally.
export function deathMotion(age) {
  const ramp = MathUtils.clamp(age - 0.4, 0, 0.4)
  return 0.2 * age + ramp * ramp + 0.8 * Math.max(0, age - 0.8)
}

export function advanceDeath(game, from, to) {
  const start = deathMotion(from)
  const end = deathMotion(to)
  for (let i = Math.floor(start / STEP); i < Math.floor(end / STEP); i++) game.afterDeath(STEP)
  // Resolve any unusually long shots before scoring, without delaying Retry.
  // Indoor shots expire at three seconds. Road shots leave the play area sooner.
  if (to >= deathDuration) {
    for (let i = 0; game.shots.length && i < 3 / STEP; i++) game.afterDeath(STEP)
  }
  return end - start
}

const target = new Vector3()
export function focusDeath(cam, player, age) {
  // The render camera starts each frame as a fresh copy of the gameplay camera.
  const push = MathUtils.smoothstep(age, 0, 0.8)
  cam.worldToLocal(target.set(player.x, 0.8, player.y))
  cam.translateX(target.x * 0.15 * push)
  cam.translateY(target.y * 0.15 * push)
  cam.zoom = 1 + 0.08 * push
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
}
