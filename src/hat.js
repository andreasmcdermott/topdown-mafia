import * as T from 'three'

// The costume GLBs use flat shading, so adjacent faces have separate vertices.
// Weld just the head by position and classify whole connected pieces in bind pose.
// This keeps the hair under the brim intact when the hat comes off.
export function separateHat(geometry, skeleton, material) {
  const index = skeleton.bones.findIndex((bone) => bone.name === 'Head')
  if (index < 0) return
  const inverse = skeleton.boneInverses[index]
  const { position, skinIndex, color, normal } = geometry.attributes
  const components = new Map()
  const head = new T.Vector3()
  const owner = []
  for (let i = 0; i < position.count; i += 3) {
    if (skinIndex.getX(i) !== index) continue
    let group = new Set()
    for (let j = i; j < i + 3; j++) {
      const key = head.fromBufferAttribute(position, j).toArray().join(',')
      let otherGroup = components.get(key)
      if (otherGroup && group !== otherGroup) {
        if (otherGroup.size > group.size) [group, otherGroup] = [otherGroup, group]
        for (const k of otherGroup) {
          components.set(k, group)
          group.add(k)
        }
      }
      components.set(key, group)
      group.add(key)
      owner[j] = key
    }
  }
  const heights = new Map()
  for (let i = 0; i < owner.length; i++) {
    if (!owner[i]) continue
    const part = components.get(owner[i])
    const y = head.fromBufferAttribute(position, i).applyMatrix4(inverse).y
    const range = heights.get(part) || { min: Infinity, max: -Infinity }
    range.min = Math.min(range.min, y)
    range.max = Math.max(range.max, y)
    heights.set(part, range)
  }
  const keep = [],
    hat = []
  for (let i = 0; i < position.count; i++) {
    const range = heights.get(components.get(owner[i]))
    // Above the brow, excluding Nell's low fringe. Units are metres from the neck.
    if (range && range.min > 0.17 && (range.max > 0.29 || range.min > 0.2)) hat.push(i)
    else keep.push(i)
  }
  if (!hat.length) return
  geometry.setIndex(keep)
  const piece = new T.BufferGeometry()
  for (const attr of [position, normal, color]) {
    const data = new Float32Array(hat.length * 3)
    for (let i = 0; i < hat.length; i++) head.fromBufferAttribute(attr, hat[i]).toArray(data, i * 3)
    piece.setAttribute(
      attr === position ? 'position' : attr === normal ? 'normal' : 'color',
      new T.BufferAttribute(data, 3),
    )
  }
  piece.applyMatrix4(inverse)
  piece.translate(0, -0.33, 0)
  const mesh = new T.Mesh(piece, material)
  mesh.name = 'LooseHat'
  mesh.position.y = 0.33
  mesh.castShadow = mesh.receiveShadow = true
  skeleton.bones[index].add(mesh)
}
