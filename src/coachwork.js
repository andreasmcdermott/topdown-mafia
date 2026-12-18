import * as T from 'three'

// The GLBs batch all of a car's panes into one mesh per material. Keep the
// original vertex buffers shared and give each breakable section its own index.
function panes(mesh, sedan) {
  const { geometry, material } = mesh
  if (!['Smoke glass', 'Sky reflection', 'Honey glass'].includes(material.name)) return
  const pos = geometry.attributes.position
  const indices = geometry.index?.array ?? Array.from({ length: pos.count }, (_, i) => i)
  const groups = new Map()
  for (let i = 0; i < indices.length; i += 3) {
    const tri = [indices[i], indices[i + 1], indices[i + 2]]
    const x = tri.reduce((sum, j) => sum + pos.getX(j), 0) / 3
    const z = tri.reduce((sum, j) => sum + pos.getZ(j), 0) / 3
    let pane = 'front'
    if (material.name === 'Honey glass') pane = 'lamp' + Math.sign(z)
    else if (sedan) {
      if (Math.abs(z) > 0.62) pane = 'side' + Math.sign(z)
      else if (x < -0.8) pane = 'rear'
    }
    if (!groups.has(pane)) groups.set(pane, [])
    groups.get(pane).push(...tri)
  }
  return Array.from(groups, ([key, faces]) => {
    const part = mesh.clone(false)
    const geo = new T.BufferGeometry()
    for (const [attr, values] of Object.entries(geometry.attributes)) geo.setAttribute(attr, values)
    geo.setIndex(faces)
    part.geometry = geo
    part.name = 'Glass ' + key
    return { key, part }
  })
}

const scar = new T.CircleGeometry(1, 12)
const edge = scar.attributes.position
for (let i = 1; i < edge.count; i++) {
  const r = 1 + 0.21 * Math.sin((i % 12) * 4.31)
  edge.setXY(i, edge.getX(i) * r, edge.getY(i) * r)
}
const rim = new T.MeshBasicMaterial({ color: 0xb5a593 })
const core = new T.MeshBasicMaterial({ color: 0x100e12 })
const ray = new T.Raycaster()
const up = new T.Vector3(0, 0, 1)

// Cast onto the real metal skin in model space. A wheel, window or occupant
// should never collect a floating mark. The same pool is reused on retry.
export function coachwork(model, sedan, lamps) {
  const windows = [],
    panels = [],
    marks = []
  const originals = []
  model.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.parent.name.startsWith('Coachwork')) return
    const pieces = panes(mesh, sedan)
    if (pieces) {
      windows.push(...pieces)
      originals.push(mesh)
    } else panels.push(mesh)
  })
  for (const mesh of originals) mesh.removeFromParent()
  for (const { part } of windows) model.add(part)
  // The same GLB is also used by the street scene and The Getaway.
  // Only allocate private bodywork buffers once the hood starts to buckle.
  const pristine = panels.map((mesh) => mesh.geometry)
  const bent = []
  let count = 0,
    damage = 0
  function dent(level) {
    panels.forEach((mesh, i) => {
      if (!level) {
        mesh.geometry = pristine[i]
        return
      }
      const src = pristine[i].attributes.position
      const geo = (bent[i] ??= pristine[i].clone())
      const dst = geo.attributes.position
      for (let j = 0; j < src.count; j++) {
        const x = src.getX(j),
          y = src.getY(j),
          z = src.getZ(j)
        if (x < 0.45) continue
        const crush = level * T.MathUtils.smoothstep(x, 0.45, 2.2)
        const buckle = 0.15 * Math.sin(x * 9 + z * 2.3) - 0.09 * x
        dst.setXYZ(j, x - crush * 0.38, y + crush * buckle, z * (1 + crush * 0.11))
      }
      dst.needsUpdate = true
      geo.computeVertexNormals()
      geo.computeBoundingSphere()
      mesh.geometry = geo
    })
  }
  const targets = panels.map((mesh) => new T.Mesh(mesh.geometry, mesh.material))
  function mark(point, i) {
    const slot = i % 24
    if (!marks[slot]) {
      const metal = new T.Mesh(scar, rim)
      const hole = new T.Mesh(scar, core)
      hole.scale.setScalar(0.69)
      hole.position.z = 0.04
      metal.add(hole)
      model.add(metal)
      marks.push(metal)
    }
    const chip = marks[slot]
    chip.visible = false
    // Coachwork nodes have identity transforms inside the vehicle.
    ray.ray.origin.set(point.x, 3, point.y)
    ray.ray.direction.set(0, -1, 0)
    const [hit] = ray.intersectObjects(targets, false)
    if (!hit) return
    chip.visible = true
    const normal = hit.face.normal
    chip.position.copy(hit.point).addScaledVector(normal, 0.008)
    chip.quaternion.setFromUnitVectors(up, normal)
    chip.scale.setScalar(0.064 + (i % 3) * 0.008)
  }
  return (state) => {
    const { broken, holes, wrecked } = state
    for (const { part, key } of windows) part.visible = !wrecked && !broken.has(key)
    for (const [side, lights] of lamps)
      for (const light of lights) light.visible = !wrecked && !broken.has('lamp' + side)
    const level = wrecked ? 1 : Math.min(0.48, Math.floor(holes.length / 3) * 0.16)
    if (level !== damage) {
      dent(level)
      damage = level
      count = 0
      for (const chip of marks) chip.visible = false
    }
    if (holes.length < count) {
      count = 0
      for (const chip of marks) chip.visible = false
    }
    if (count === holes.length) return
    // Use unparented targets so the raycast stays in panel space.
    targets.forEach((mesh, i) => (mesh.geometry = panels[i].geometry))
    while (count < holes.length) {
      mark(holes[count], count)
      count++
    }
  }
}
