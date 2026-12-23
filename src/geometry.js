import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const shapes = {
  box: new T.BoxGeometry(),
  flat: new T.PlaneGeometry().rotateX(-Math.PI / 2),
  cylinder: new T.CylinderGeometry(1, 1, 1, 14),
  vase: new T.CylinderGeometry(1, 0.68, 1, 9),
  orb: new T.IcosahedronGeometry(1, 1),
  prism: new T.CylinderGeometry(0.12, 1, 1, 8),
}
const palette = {
  wood: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.64 }),
  gold: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.33, metalness: 0.52 }),
  glow: new T.MeshBasicMaterial({ vertexColors: true }),
}
export const group = () => new T.Group()
export function builder() {
  const parts = new Map()
  function piece(shape, x, z, y, w, d, h, color, mat = 'wood', rot = 0, tilt = 0, roll = 0) {
    const geo = shapes[shape].index ? shapes[shape].toNonIndexed() : shapes[shape].clone()
    geo.scale(w, h, d)
    if (roll) geo.rotateZ(roll)
    if (tilt) geo.rotateX(tilt)
    if (rot) geo.rotateY(rot)
    geo.translate(x, y, z)
    const c = new T.Color(color),
      n = geo.attributes.position.count,
      arr = new Float32Array(3 * n)
    for (let i = 0; i < n; i++) c.toArray(arr, i * 3)
    geo.setAttribute('color', new T.BufferAttribute(arr, 3))
    if (!parts.has(mat)) parts.set(mat, [])
    parts.get(mat).push(geo)
  }
  const box = (...args) => piece('box', ...args)
  const tube = (x, z, y, r, h, c, m, a = 0) => piece('cylinder', x, z, y, r, r, h, c, m, 0, a)
  const ball = (x, z, y, r, c, m) => piece('orb', x, z, y, r, r, r, c, m)
  function bake(shadows = true) {
    const g = group()
    for (const [type, geos] of parts) {
      const mesh = new T.Mesh(mergeGeometries(geos), palette[type])
      mesh.castShadow = shadows && type !== 'glow'
      mesh.receiveShadow = type !== 'glow'
      g.add(mesh)
    }
    return g
  }
  return { piece, box, tube, ball, bake }
}
export function canvasMap(w, h, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  paint(canvas.getContext('2d'), w, h)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}
export function plane(tex, w, h, x, z, y, flat = true, lit = true, blend = false) {
  const props = { map: tex, transparent: true, depthWrite: false, side: T.DoubleSide }
  if (blend) props.blending = T.AdditiveBlending
  const mesh = new T.Mesh(
    new T.PlaneGeometry(w, h),
    lit ? new T.MeshStandardMaterial(props) : new T.MeshBasicMaterial(props),
  )
  mesh.position.set(x, y, z)
  if (flat) mesh.rotation.x = -Math.PI / 2
  mesh.receiveShadow = lit
  return mesh
}
export const haloMap = canvasMap(128, 128, (c) => {
  const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [x, a] of [
    [0, 1],
    [0.11, 0.79],
    [0.36, 0.32],
    [0.75, 0.038],
    [1, 0],
  ])
    g.addColorStop(x, 'rgba(255,255,255,' + a + ')')
  c.fillStyle = g
  c.fillRect(0, 0, 128, 128)
})
export function halo(scene, x, z, y, w, d, color, intensity = 1, flat = true, add = true) {
  const o = plane(haloMap, w, d, x, z, y, flat, false, add)
  // Flat light pools are only viewed from above. Avoid a second transparent pass.
  if (flat) o.material.side = T.FrontSide
  o.material.color.set(color)
  o.material.opacity = intensity
  scene.add(o)
  return o
}
export function sun(scene, x, y, z, intensity, shadowSize = 24) {
  const key = new T.DirectionalLight(0xffe6c0, intensity)
  key.position.set(x, y, z)
  scene.add(key, key.target)
  key.castShadow = true
  const cam = key.shadow.camera
  Object.assign(cam, {
    left: -shadowSize,
    right: shadowSize,
    top: shadowSize,
    bottom: -shadowSize,
    near: 0.2,
    far: 90,
  })
  cam.updateProjectionMatrix()
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.normalBias = 0.019
  key.shadow.bias = -0.00022
  return key
}
