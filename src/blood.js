import * as T from 'three'

// Local +X is the direction of travel. The full leading end catches light,
// with a narrow tail that stretches behind the drop.
export function droplets(capacity) {
  const profile = [
    new T.Vector2(0, -0.64),
    new T.Vector2(0.41, -0.05),
    new T.Vector2(0.52, 0.16),
    new T.Vector2(0.36, 0.36),
    new T.Vector2(0, 0.46),
  ]
  const shape = new T.LatheGeometry(profile, 6).rotateZ(-Math.PI / 2)
  const material = new T.MeshStandardMaterial({
    flatShading: true, roughness: 0.34, emissive: 0x420207,
  })
  const mesh = new T.InstancedMesh(shape, material, capacity)
  mesh.name = 'Droplets'
  mesh.count = 0
  mesh.setColorAt(0, new T.Color())
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  return mesh
}

// A shallow, uneven splash. Bound its footprint by the unit disc so a
// stretched mark still fits inside the clearance calculated at impact.
export function stainGeometry() {
  const radii = [1, 0.76, 0.96, 0.86, 0.65, 0.9, 0.79, 0.94, 0.69, 0.86, 1, 0.73, 0.93, 0.81]
  const points = [0.18, 1, 0], indices = [], colors = [1.25, 1, 1]
  // A darker rim keeps even the smallest spots readable on the red carpet.
  for (const [i, r] of radii.entries()) {
    const a = i * Math.PI * 2 / radii.length
    const x = r * Math.cos(a)
    points.push(x, 0, r * Math.sin(a) * (0.84 + 0.16 * x))
    colors.push(0.38, 0.34, 0.42)
    indices.push(0, (i + 1) % radii.length + 1, i + 1)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}
