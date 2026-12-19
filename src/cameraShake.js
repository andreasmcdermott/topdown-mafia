const gain = { Off: 0, Low: 0.4, Normal: 1.25, Intense: 3.25 }
export const shakeLevels = Object.keys(gain)

// Travel in metres, settle time in seconds, and variation either side of the barrel.
const recoil = {
  Twins: { travel: 0.065, duration: 0.14, spread: 0.14 },
  Revolver: { travel: 0.125, duration: 0.2, spread: 0.11 },
  Orchestra: { travel: 0.075, duration: 0.115, spread: 0.32 },
  Duet: { travel: 0.2, duration: 0.28, spread: 0.15 },
}

export function cameraShake(steady, settings) {
  // Only the rendered camera moves. Mouse rays and the pad reticle use the steady camera.
  const cam = steady.clone()
  let travel = 0, duration = 1, age = 0, angle = 0

  function reset() {
    travel = 0
  }
  function kick(distance, time, yaw) {
    // Replace the previous impulse, never add to it. A distant shot shouldn't
    // interrupt a bigger kick from the player or a crash.
    if (distance < travel * (1 - age / duration) ** 2) return
    travel = distance
    duration = time
    age = 0
    angle = yaw
  }
  function fire(gun, yaw) {
    const shot = recoil[gun]
    if (shot) kick(shot.travel, shot.duration, yaw + (Math.random() * 2 - 1) * shot.spread)
  }
  function impact(distance) {
    kick(distance, 0.19, Math.random() * Math.PI * 2)
  }
  function update(elapsed, slow) {
    steady.updateMatrixWorld()
    cam.copy(steady, false)
    const scale = gain[settings.shake] ?? gain.Normal
    if (!scale || !travel) return reset()

    // One damped rebound. Stretch it in bullet time without slowing the controls.
    const t = age / duration
    const offset = scale * travel * (1 - t) ** 2 * Math.cos(2 * Math.PI * t)
    cam.translateX(-Math.cos(angle) * offset)
    cam.translateY(Math.sin(angle) * offset)
    cam.updateMatrixWorld()
    age += elapsed * (slow ? 0.5 : 1)
    if (age >= duration) reset()
  }
  return { cam, fire, impact, reset, update }
}
