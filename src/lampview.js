import * as T from 'three'
import { builder, haloMap } from './geometry.js'

const brass = 0xb57b39, iron = 0x282931

// Only the glass vanishes. Leave a pedestal, stem or protective cage behind.
function mount(b, lamp, freight) {
  const { x, y: z, height: h, kind } = lamp
  if (kind === 'desk') {
    b.tube(x, z, 1.21, 0.171, 0.05, iron)
    b.tube(x, z, 1.247, 0.132, 0.035, brass, 'gold')
    b.tube(x, z, 1.4, 0.036, 0.32, brass, 'gold')
    b.box(x, z, 1.49, 0.53, 0.048, 0.042, brass, 'gold')
    for (const s of [-1, 1]) {
      b.box(x + s * 0.255, z, 1.57, 0.035, 0.052, 0.19, brass, 'gold')
      b.ball(x + s * 0.255, z, h, 0.05, brass, 'gold')
    }
    return
  }
  const wall = kind === 'wall'
  const bottom = wall ? 1.36 : 0.86
  b.tube(x, z, (bottom + h - 0.12) / 2, 0.116, h - bottom - 0.12, iron)
  b.box(x, z, bottom + 0.034, 0.41, 0.41, 0.068, freight ? iron : brass, 'gold')
  b.tube(x, z, h - 0.145, 0.18, 0.079, iron)
  b.tube(x, z, h - 0.1, 0.155, 0.036, brass, 'gold')
  if (freight) {
    b.tube(x, z, h + 0.154, 0.16, 0.038, iron)
    b.tube(x, z, h + 0.18, 0.09, 0.027, 0xf0ad43)
    for (const i of [-1, 1]) for (const j of [-1, 1])
      b.box(x + 0.108 * i, z + 0.108 * j, h, 0.023, 0.023, 0.31, iron)
  }
}

export function lampView(scene, layout, map) {
  const freight = map.id === 'freight'
  const fixed = builder()
  for (const lamp of layout.items) mount(fixed, lamp, freight)
  scene.add(fixed.bake())

  const count = layout.items.length
  function batch(name, geometry, material, capacity) {
    const mesh = new T.InstancedMesh(geometry, material, capacity)
    mesh.name = name
    mesh.frustumCulled = false
    scene.add(mesh)
    return mesh
  }
  const glass = batch('Lamp glass',
    freight ? new T.CylinderGeometry(0.136, 0.136, 0.27, 8) : new T.IcosahedronGeometry(0.178, 1),
    new T.MeshBasicMaterial({ color: freight ? 0xffcc69 : 0xfff5c4 }), count)
  const shade = builder()
  shade.box(0, 0, -0.052, 0.46, 0.27, 0.067, 0xfff2be, 'glow')
  shade.box(0, 0, 0, 0.48, 0.29, 0.09, 0x12644b, 'glow')
  shade.box(0, 0, 0.061, 0.46, 0.22, 0.066, 0x22ab76, 'glow')
  shade.box(0, -0.029, 0.097, 0.42, 0.056, 0.009, 0x8ff0aa, 'glow')
  const green = shade.bake().children[0]
  const desks = batch('Banker shades', green.geometry, green.material, layout.tables.length)
  // Clip ground light to the floor plan. The little bloom over the
  // bulb itself can still extend beyond the silhouette of the building.
  const { left, top, right, bottom } = map.bounds
  const glowMaterial = new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: {
      halo: { value: haloMap },
      bounds: { value: new T.Vector4(left, top, right, bottom) },
    },
    vertexShader: `
      uniform vec4 bounds;
      varying vec2 coord;
      varying vec3 tint;
      void main() {
        vec4 p = instanceMatrix * vec4(position, 1.0);
        coord = uv;
        if (p.y < 0.1) {
          vec2 edge = clamp(p.xz, bounds.xy, bounds.zw);
          coord += (edge - p.xz) * vec2(1., -1.) / instanceMatrix[0].x;
          p.xz = edge;
        }
        tint = instanceColor;
        gl_Position = projectionMatrix * modelViewMatrix * p;
      }`,
    fragmentShader: `
      uniform sampler2D halo;
      varying vec2 coord;
      varying vec3 tint;
      void main() {
        gl_FragColor = vec4(tint, texture2D(halo, coord).a);
        #include <colorspace_fragment>
      }`,
  })
  const pools = batch('Lamp glow', new T.PlaneGeometry().rotateX(-Math.PI / 2), glowMaterial, count * 3)
  const matrix = new T.Matrix4(), tint = new T.Color()
  function glow(x, y, h, diameter, color, power) {
    matrix.makeScale(diameter, 1, diameter).setPosition(x, h, y)
    pools.setMatrixAt(pools.count, matrix)
    pools.setColorAt(pools.count++, tint.setHex(color).multiplyScalar(power))
  }
  function refresh(lamps) {
    glass.count = desks.count = pools.count = 0
    for (const lamp of lamps.items) {
      if (lamp.broken) continue
      const { x, y, height, kind } = lamp
      const desk = kind === 'desk'
      const mesh = desk ? desks : glass
      mesh.setMatrixAt(mesh.count++, matrix.makeTranslation(x, height, y))
      glow(x, y, height + 0.21, desk ? 1.3 : 1.9, desk ? 0x74ff94 : 0xffae41, desk ? 0.21 : 0.56)
      glow(x, y, 0.018, 6.3, 0xff9e39, 0.36)
      if (kind !== 'wall') glow(x, y, desk ? 1.212 : 0.88, 2.5, 0xffb854, 0.33)
    }
    for (const mesh of [glass, desks, pools]) mesh.instanceMatrix.needsUpdate = true
    if (pools.instanceColor) pools.instanceColor.needsUpdate = true
  }

  // Every lit fitting has a pool. Only nearby lamps need point lights
  // on moving characters and debris. Keep slots stable as the player moves.
  const slots = Array.from({ length: 3 }, () => {
    const light = new T.PointLight(0xffbb69, 0, 5)
    light.name = 'Fixture light'
    scene.add(light)
    return { light, lamp: null }
  })
  let previous, broken
  const nearby = []
  return function update(lamps, player, dt) {
    if (lamps !== previous || lamps.broken !== broken) {
      refresh(lamps)
      if (lamps !== previous) {
        for (const slot of slots) {
          slot.light.intensity = 0
          slot.lamp = null
        }
      }
      previous = lamps
      broken = lamps.broken
    }
    nearby.length = 0
    for (const lamp of lamps.items) {
      if (lamp.broken) continue
      const range = (lamp.x - player.x) ** 2 + (lamp.y - player.y) ** 2
      if (range > 56.25) continue
      lamp.distanceSq = range
      lamp.score = range - (slots.some((s) => s.lamp === lamp) ? 5 : 0)
      nearby.push(lamp)
    }
    nearby.sort((a, b) => a.score - b.score)
    nearby.length = Math.min(nearby.length, slots.length)
    for (const slot of slots) {
      const { lamp, light } = slot
      slot.active = nearby.includes(lamp)
      if (slot.active) nearby.splice(nearby.indexOf(lamp), 1)
      else {
        light.intensity = lamp?.broken || !dt ? 0 : light.intensity * Math.exp(-dt * 17)
        if (light.intensity < 0.1) {
          light.intensity = 0
          slot.lamp = null
        }
      }
    }
    for (const slot of slots) {
      const { light } = slot
      if (!slot.lamp && nearby.length) {
        const lamp = nearby.shift()
        slot.lamp = lamp
        slot.active = true
        light.color.setHex(lamp.kind === 'desk' ? 0xffe197 : 0xffb352)
        light.position.set(lamp.x, lamp.height + 0.36, lamp.y)
      }
      if (!slot.active) continue
      // Ease distant fittings down to their constant glow before reassignment.
      const falloff = 1 - T.MathUtils.smoothstep(slot.lamp.distanceSq, 12.25, 56.25)
      const power = (slot.lamp.kind === 'wall' ? 6.8 : 3.2) * falloff
      light.intensity = dt ? T.MathUtils.damp(light.intensity, power, 13, dt) : power
    }
  }
}
