import * as T from 'three'

// Pool the same lights for the whole run. Changing the number of lights would
// recompile the scene's materials in the middle of a firefight.
export function gunlight(scene) {
  const lamps = [5.2, 5.2, 3.3].map((range) => {
    const light = new T.PointLight(0xffb856, 0, range)
    scene.add(light)
    return light
  })
  // One additive draw for the soft spill, sharp flare and hot centre. The
  // plane follows the gun in world space and stays behind nearer geometry.
  const geometry = new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      varying vec2 coord;
      varying vec3 tint;
      void main() {
        coord = 2.0 * uv - 1.0;
        tint = instanceColor;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 coord;
      varying vec3 tint;
      void main() {
        vec2 p = abs(coord);
        float glow = max(0.0, 1.0 - length(p));
        float star = min(p.x + 6.0*p.y, 9.0*p.x + 1.65*p.y);
        float core = 1.0 - smoothstep(0.28, 0.34, star);
        vec3 rgb = tint * (glow*glow*glow + 1.8*core);
        gl_FragColor = vec4(rgb, 1.0);
      }`,
  })
  const flares = new T.InstancedMesh(geometry, material, 32)
  flares.name = 'Gun flares'
  flares.setColorAt(0, new T.Color())
  flares.count = 0
  flares.frustumCulled = false
  flares.renderOrder = 3
  scene.add(flares)
  const pose = new T.Object3D()
  const tint = new T.Color()
  const pulses = []
  let muzzle = 0

  function flash(x, y, h, angle, power, impact = false) {
    const lamp = lamps[impact ? 2 : muzzle++ % 2]
    lamp.position.set(x, h, y)
    lamp.intensity = (impact ? 9 : 27) * power
    lamp.userData.fresh = true
    if (pulses.length === flares.instanceMatrix.count) pulses.shift()
    pulses.push({ x, y, h, angle, size: (impact ? 1.8 : 3.1) * power, age: 0, impact })
  }
  function tick(dt) {
    for (const lamp of lamps) {
      // Even on a slow frame every shot gets one frame at peak brightness.
      if (!lamp.userData.fresh) lamp.intensity *= Math.exp(-dt * 23)
      lamp.userData.fresh = false
    }
    let n = 0
    for (const p of pulses) {
      const f = 1 - p.age / (p.impact ? 0.09 : 0.115)
      if (f <= 0) continue
      pose.position.set(p.x, p.h, p.y)
      pose.rotation.y = -p.angle
      pose.scale.setScalar(p.size * (0.5 + 0.5 * f))
      pose.updateMatrix()
      flares.setMatrixAt(n, pose.matrix)
      flares.setColorAt(n, tint.setRGB(1.35, 0.78, 0.29).multiplyScalar(f * f))
      p.age += dt
      pulses[n++] = p
    }
    pulses.length = flares.count = n
    if (n) flares.instanceMatrix.needsUpdate = flares.instanceColor.needsUpdate = true
  }
  function reset() {
    for (const lamp of lamps) lamp.intensity = 0
    pulses.length = flares.count = muzzle = 0
  }
  return { flash, tick, reset }
}
