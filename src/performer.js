import * as T from 'three'
import { model } from './assets.js'

// Match the named Blender materials. A null swatch removes the accessory.
const outfits = {
  ruby: { Silk: 0xb01c58, Trim: 0xffce6a, Plume: 0xffeace, Waves: 0x251222 },
  ivory: { Silk: 0xf3ddba, Trim: 0x96233c, Felt: null, Ribbon: null, Complexion: 0x81412e },
  indigo: { Silk: 0x555588, Trim: 0xffcb78, Ribbon: 0xc78e54, Rose: null, Whiskers: null },
  honey: { Silk: 0xd98a37, Trim: 0x243457, Ribbon: 0xeda33e, Complexion: 0x83412c },
  jade: { Silk: 0x149993, Trim: 0xffdd96, Plume: 0x55ece2, Complexion: 0xe59669, Waves: 0x53202b },
  orchid: { Silk: 0x984caa, Trim: 0xfda6bb, Plume: null, Rose: 0xf871a2, Waves: 0xe5aa55 },
  lagoon: { Silk: 0x3689aa, Trim: 0xfb866a, Felt: null, Ribbon: null, Whiskers: null, Waves: 0x793523 },
  peach: { Silk: 0xea7051, Trim: 0xffd474, Plume: 0xffae76, Rose: null, Complexion: 0x763929 },
  claret: { Silk: 0x94294c, Trim: 0xffddac, Felt: null, Ribbon: null, Rose: null, Complexion: 0xeeaf85 },
  silver: { Silk: 0x869eae, Trim: 0x22243e, Ribbon: 0x88acbc, Whiskers: null, Complexion: 0x98462d },
  sapphire: { Silk: 0x4557ba, Trim: 0xcce4ff, Plume: null, Rose: null, Waves: 0xb8451e, Complexion: 0xfbb586 },
}

const wardrobe = new WeakMap()
function dress(source, palette) {
  if (!wardrobe.has(source)) wardrobe.set(source, new Map())
  const cache = wardrobe.get(source)
  if (cache.has(palette)) return cache.get(palette)

  // Share skinning, positions and normals across the crowd and on retries.
  const geo = new T.BufferGeometry()
  for (const [name, attr] of Object.entries(source.attributes)) geo.setAttribute(name, attr)
  const colors = source.attributes.color.clone()
  const indices = []
  let start = 0
  for (const { name, count } of source.userData.fabrics) {
    const tint = palette[name]
    if (tint !== null) {
      const color = tint === undefined ? null : new T.Color(tint)
      for (let i = start; i < start + count; i++) {
        indices.push(i)
        if (color) colors.setXYZ(i, color.r, color.g, color.b)
      }
    }
    start += count
  }
  geo.setIndex(indices)
  geo.setAttribute('color', colors)
  cache.set(palette, geo)
  return geo
}

export function performer({ model: name, routine, offset = 0, outfit }) {
  const base = model(name)
  base.traverse((o) => {
    if (o.isSkinnedMesh) o.geometry = dress(o.geometry, outfits[outfit])
  })
  const mixer = new T.AnimationMixer(base)
  const play = (clip) => mixer.clipAction(T.AnimationClip.findByName(base, name + '_' + clip)).play()
  const show = play(routine)
  const run = play('Run')
  show.paused = true
  run.weight = 0
  function update(a, dt, time) {
    base.position.set(a.x, 0, a.y)
    base.rotation.y = Math.PI / 2 - a.yaw
    // Sample the band's simulation clock so pauses and retries stay on beat.
    show.time = (time + offset) % show.getClip().duration
    const speed = a.speed ?? 0
    run.weight = speed ? T.MathUtils.damp(run.weight, 1, 19, dt) : 0
    run.timeScale = 0.58 + speed * 0.13
    show.weight = 1 - run.weight
    mixer.update(dt)
  }
  return { base, update }
}
