import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Long guns in metres, after scaling the GLBs. The trigger and
// fore-end centres are relative to the gun, with +Z along the barrel.
const longGuns = {
  Orchestra: { x: -0.085, z: 0.33, twist: -0.76, trigger: [0, -0.027, -0.023], support: [0.018, 0.018, 0.362], bore: 0.106 },
  Duet: { x: -0.085, z: 0.38, twist: -0.76, trigger: [0, -0.01, -0.025], support: [0.018, -0.022, 0.29], bore: 0.06 },
}

// Bruno has a longer reach. Nell holds the wood closer to the receiver.
const brunoHold = { ...longGuns.Orchestra, x: -0.14, z: 0.42, twist: -0.61 }
const nellHold = { ...longGuns.Duet, z: 0.31, twist: -0.22, support: [0.018, -0.022, 0.22] }
export function longGunPose(gun, player) {
  if (!player && gun === 'Orchestra') return brunoHold
  if (!player && gun === 'Duet') return nellHold
  return longGuns[gun]
}

// Local +Z points down the barrel. Both models pivot about the grip.
const finish = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.46, flatShading: true })
function kit() {
  const parts = []
  function add(geo, color, x, y, z) {
    const shade = new T.Color(color)
    const colors = new Float32Array(geo.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) shade.toArray(colors, i)
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(geo.translate(x, y, z))
  }
  function tube(color, start, end, r, tip = r, y = 0, x = 0) {
    const geo = new T.CylinderGeometry(tip, r, end - start, 12)
    add(geo.rotateX(Math.PI / 2), color, x, y, (start + end) / 2)
  }
  function box(color, x, y, z, w, h, d, tilt = 0) {
    add(new T.BoxGeometry(w, h, d).rotateX(tilt), color, x, y, z)
  }
  function bake() {
    const mesh = new T.Mesh(mergeGeometries(parts), finish)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }
  return { tube, box, bake }
}

function revolver() {
  const { tube, box, bake } = kit()
  const steel = 0xb6c5ca, dark = 0x323744, nickel = 0xf4eee4, brass = 0xd8a450
  box(dark, 0, -0.036, -0.028, 0.061, 0.176, 0.078, 0.35)
  for (const side of [-1, 1]) {
    box(0x883d1f, side * 0.032, -0.052, -0.034, 0.017, 0.13, 0.073, 0.35)
    box(brass, side * 0.041, -0.063, -0.037, 0.005, 0.018, 0.018)
  }
  box(steel, 0, 0.038, 0.005, 0.073, 0.088, 0.089)
  box(dark, 0, 0.081, -0.041, 0.024, 0.034, 0.057, 0.55)
  // Top strap, six-fluted cylinder, underlug and front sight.
  box(nickel, 0, 0.091, 0.085, 0.049, 0.018, 0.147)
  tube(steel, 0.033, 0.139, 0.061, 0.061, 0.028)
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3
    tube(dark, 0.065, 0.14, 0.013, 0.013, 0.028 + 0.052 * Math.sin(a), 0.052 * Math.cos(a))
  }
  tube(nickel, 0.14, 0.32, 0.028, 0.024, 0.059)
  tube(dark, 0.32, 0.322, 0.015, 0.015, 0.059)
  box(steel, 0, 0.028, 0.225, 0.043, 0.034, 0.162)
  box(brass, 0, 0.092, 0.3, 0.014, 0.026, 0.023, 0.3)
  box(steel, 0, -0.061, 0.049, 0.019, 0.012, 0.08)
  box(steel, 0, -0.04, 0.086, 0.019, 0.05, 0.013)
  box(brass, 0, -0.033, 0.045, 0.013, 0.034, 0.014, 0.35)
  return bake()
}

function bat() {
  const { tube, bake } = kit()
  const ash = 0xeab578, stripe = 0x972d1e
  tube(ash, -0.125, -0.098, 0.046, 0.043)
  tube(0x47241e, -0.098, 0.147, 0.027, 0.024)
  for (let i = 0; i < 6; i++) tube(0x87543b, i * 0.04 - 0.09, i * 0.04 - 0.082, 0.028)
  tube(ash, 0.147, 0.53, 0.025, 0.058)
  tube(ash, 0.53, 0.8, 0.058, 0.061)
  tube(stripe, 0.55, 0.58, 0.059)
  tube(stripe, 0.594, 0.606, 0.06)
  tube(ash, 0.8, 0.835, 0.061, 0.047)
  return bake()
}

const models = { Revolver: revolver(), Bat: bat() }
export function handWeapon(name) {
  return models[name].clone()
}
