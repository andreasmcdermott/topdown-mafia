import { MathUtils, Vector3 } from 'three'
import { SLOW_RATE, STEP } from './sim.js'

export const deathSlowStart = 0.2
export const deathSlowEnd = 0.7
export const deathDuration = 1
const slowRate = 0.2

// Integrate both ramps above the 20% baseline, even when a frame straddles the hold.
export function deathMotion(age, inBulletTime = false) {
  const initialRate = inBulletTime ? SLOW_RATE : 1
  const down = Math.min(age, deathSlowStart)
  const up = MathUtils.clamp(age - deathSlowEnd, 0, deathDuration - deathSlowEnd)
  const entry = (initialRate - slowRate) * down * (1 - down / (2 * deathSlowStart))
  const exit = (1 - slowRate) * up * up / (2 * (deathDuration - deathSlowEnd))
  return slowRate * Math.min(age, deathDuration) + entry + exit + Math.max(0, age - deathDuration)
}

export function advanceDeath(game, from, to) {
  const start = deathMotion(from, game.slow)
  const end = deathMotion(to, game.slow)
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
  const push = MathUtils.smoothstep(age, 0, deathDuration)
  cam.worldToLocal(target.set(player.x, 0.8, player.y))
  cam.translateX(target.x * 0.15 * push)
  cam.translateY(target.y * 0.15 * push)
  cam.zoom = 1 + 0.08 * push
  cam.updateProjectionMatrix()
  cam.updateMatrixWorld()
}
