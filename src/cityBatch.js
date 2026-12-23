import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { haloMap } from './geometry.js'
import { model } from './assets.js'

// In town the cars are intact. Combine the material sections of each rigid
// part once, leaving the wheels free to turn and the body paint replaceable.
// The bridge missions still use the original individually breakable meshes.
export function cityCar(name) {
  const root = model(name)
  const groups = new Map()
  root.traverse((m) => {
    if (!m.isMesh || m.material.name === 'Billiard green') return
    if (!groups.has(m.parent)) groups.set(m.parent, [])
    groups.get(m.parent).push(m)
  })
  for (const [group, parts] of groups) {
    if (parts.length < 2) continue
    // One texel per finish preserves the gloss of chrome, paint and rubber.
    const pixels = new Uint8Array(parts.length * 4)
    const pieces = parts.map((m, i) => {
      const { color, roughness, metalness } = m.material
      pixels[4 * i + 1] = Math.round(roughness * 255)
      pixels[4 * i + 2] = Math.round(metalness * 255)
      m.updateMatrix()
      const geo = m.geometry.clone().applyMatrix4(m.matrix)
      const n = geo.attributes.position.count
      const colors = new T.BufferAttribute(new Float32Array(n * 3), 3)
      const uv = new T.BufferAttribute(new Float32Array(n * 2), 2)
      for (let k = 0; k < n; k++) {
        colors.setXYZ(k, color.r, color.g, color.b)
        uv.setXY(k, (i + 0.5) / parts.length, 0.5)
      }
      return geo.setAttribute('color', colors).setAttribute('uv', uv)
    })
    const finish = new T.DataTexture(pixels, parts.length, 1)
    finish.needsUpdate = true
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 1,
      metalnessMap: finish,
      roughnessMap: finish,
      side: parts[0].material.side,
    })
    const mesh = new T.Mesh(mergeGeometries(pieces), material)
    mesh.castShadow = mesh.receiveShadow = true
    group.remove(...parts)
    group.add(mesh)
  }
  return root
}

// Lamp glows are flat additive quads sharing one texture. Keep one draw per
// block or vehicle, so the renderer can still cull them independently.
export function batchGlows(group) {
  const lights = group.children.filter(
    (m) => m.material?.map === haloMap && m.material.blending === T.AdditiveBlending,
  )
  if (lights.length < 2) return
  const pieces = lights.map((m) => {
    m.updateMatrix()
    const geo = m.geometry.clone().applyMatrix4(m.matrix)
    const { color, opacity } = m.material
    const tint = new T.BufferAttribute(new Float32Array(geo.attributes.position.count * 4), 4)
    for (let i = 0; i < tint.count; i++) tint.setXYZW(i, color.r, color.g, color.b, opacity)
    return geo.setAttribute('color', tint)
  })
  const mat = new T.MeshBasicMaterial({
    map: haloMap,
    vertexColors: true,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  group.remove(...lights)
  group.add(new T.Mesh(mergeGeometries(pieces), mat))
}
