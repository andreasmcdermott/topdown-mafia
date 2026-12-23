import * as T from 'three'
import { builder, halo } from './geometry.js'
import { banks, bridges, channel, river } from './city.js'

const iron = 0x253341
const mid = (river.left + river.right) / 2
const span = river.right - river.left

function bridge(scene, y) {
  const b = builder()
  const steel = y < 0 ? 0x398c91 : 0xb84b34
  b.box(0, 0, -0.31, span, 12, 0.62, 0x404659)
  for (let i = -3; i <= 3; i++) {
    b.box(i * 4, 0, 0.008, 1.94, 0.14, 0.012, 0xecc879)
    b.box(i * 4 - 1, 0, 0.004, 0.07, 11.5, 0.006, iron)
  }
  for (const s of [-1, 1]) {
    const z = s * 5.94
    b.box(0, s * 5.46, 0.01, span, 0.12, 0.015, 0xf5d098)
    b.box(0, z, 0.38, span, 0.42, 0.76, iron)
    b.box(0, z, 0.88, span, 0.46, 0.24, steel)
    for (let i = -4; i <= 4; i++) {
      const x = i * 3.5
      const h = 4.8 - Math.abs(i) * 0.68
      b.box(x, z, h / 2, 0.28, 0.37, h, steel)
      b.box(x, z, 0.75, 0.52, 0.55, 1.5, iron)
      if (i < 4) {
        const next = 4.8 - Math.abs(i + 1) * 0.68
        const rise = i < 0 ? next - 1 : 1 - h
        b.box(x + 1.75, z, (h + next) / 2, 3.68, 0.46, 0.28, steel, 'wood', 0, 0, Math.atan2(next - h, 3.5))
        b.box(
          x + 1.75,
          z,
          1 + Math.abs(rise) / 2,
          Math.hypot(3.5, rise),
          0.23,
          0.21,
          steel,
          'wood',
          0,
          0,
          Math.atan2(rise, 3.5),
        )
      }
      if (i % 2 === 0) {
        b.tube(x, z, h + 0.21, 0.19, 0.37, 0xffde96, 'glow')
        halo(scene, x + mid, y + z, h + 0.45, 3, 3, 0xff9b40, 0.89)
      }
      if (Math.abs(i) === 3) b.tube(x, z, -1.2, 0.88, 2.6, 0x675953)
    }
    for (const end of [-1, 1]) {
      b.box(end * 13.6, 0, 0.01, 0.28, 11.4, 0.018, iron)
      b.box(end * 13.6, z, 1, 0.96, 0.9, 2, 0x938073)
      b.box(end * 13.6, z, 2.01, 1.11, 1.04, 0.18, 0xd5b981)
    }
  }
  const group = b.bake()
  group.position.set(mid, 0, y)
  scene.add(group)
}

// Boat-local metres, with the bow at -3.9. Move the foam back at the tug's
// speed so the crest follows the boat but individual flecks linger in the water.
function wake() {
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { travel: { value: 0 } },
    vertexShader: `
      varying vec2 water;
      void main() {
        water = vec2(position.x, 7.0 - position.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 water;
      uniform float travel;

      float fleck(vec2 p) {
        vec3 v = fract(vec3(p.xyx) * vec3(0.1031, 0.11369, 0.13787));
        v += dot(v, v.yzx + 19.19);
        return fract((v.x + v.y) * v.z);
      }

      void main() {
        float aft = water.y + 3.9;
        float stern = max(water.y - 3.7, 0.0);
        float flow = water.y - travel;
        float x = abs(water.x);
        float side = sign(water.x);
        // Two sizes of broken, angular foam on a skewed grid.
        vec2 p = vec2(water.x * 5.5, flow * 4.0 + x * 1.4);
        float grain = fleck(floor(p));
        float chop = fleck(floor(p * 0.47 + vec2(0.0, travel * 0.18)));
        float noise = grain * 0.45 + chop * 0.55;
        float edge = x - (1.68 + aft * 0.22 + 0.11 * sin(flow * 2.3 + side));
        float crest = abs(edge + (noise - 0.5) * 0.52);
        float flank = (1.0 - smoothstep(0.04, 0.46, crest))
          * smoothstep(0.0, 0.85, aft) * (1.0 - smoothstep(3.0, 21.0, aft));
        float wash = (1.0 - smoothstep(0.26, 1.32 + stern * 0.16, x))
          * smoothstep(3.55, 4.18, water.y) * (1.0 - smoothstep(0.0, 13.8, stern));
        float curl = 0.5 + 0.5 * sin(flow * 3.4 + x * 3.1 + side * 0.7);
        float swell = smoothstep(-1.9, -0.15, edge) * (1.0 - smoothstep(-0.18, 0.18, edge))
          * smoothstep(0.0, 1.5, aft) * (1.0 - smoothstep(2.0, 20.0, aft));
        float froth = max(flank, wash * (0.6 + curl * 0.52)) + swell * 0.21;
        float white = smoothstep(0.7, 1.35, froth + noise * 0.89);
        float alpha = clamp(froth * (0.28 + noise) + swell * 0.14 + white * 0.55, 0.0, 0.92);
        if (froth < 0.02) discard;
        gl_FragColor = vec4(mix(vec3(0.045, 0.31, 0.39), vec3(0.79, 0.97, 0.96), white), alpha);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(14, 22), material)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.set(0, 0.16, 7)
  return mesh
}

function tug(scene, x, direction) {
  const b = builder()
  b.box(0, 0, 0, 3.5, 7.8, 1.15, iron)
  b.box(0, 0, 0.54, 3.54, 7.85, 0.17, 0xd17b43)
  b.box(0, 0, 0.69, 3.3, 7.6, 0.15, 0x925936)
  b.box(0, -1.2, 1.29, 2.64, 2.56, 1.1, 0xffca80)
  b.box(0, -1.2, 1.65, 2.71, 2.63, 0.44, 0x304658)
  b.box(0, -1.2, 1.97, 2.94, 2.96, 0.19, 0xc43e29)
  b.tube(0, 1, 1.72, 0.54, 2.05, iron)
  b.tube(0, 1, 2.3, 0.56, 0.44, 0xe94b29)
  for (const s of [-1, 1]) {
    for (let i = -1; i <= 1; i++) b.tube(1.76 * s, 2.75 * i, 0.5, 0.39, 0.28, 0x192432)
  }
  const group = b.bake(false)
  const foam = wake()
  group.add(foam)
  group.rotation.y = direction > 0 ? Math.PI : 0
  scene.add(group)
  return (time) => {
    foam.material.uniforms.travel.value = time * 3.6 + x
    group.position.set(x, -2.86 + 0.05 * Math.sin(time * 2), direction * (((time * 3.6 + x * 9) % 240) - 120))
  }
}

export function waterfront(scene) {
  const coast = builder()
  coast.box(60, 0, -3, 540, 360, 0.2, 0x124353)
  for (const [lo, hi] of banks) {
    const w = hi - lo,
      x = (lo + hi) / 2
    coast.box(x, 0, -1.58, w, 156, 3.1, 0x4b4145)
    for (const s of [-1, 1]) {
      coast.box(x, s * 79, -1, w + 2, 2, 3.65, 0x655551)
      for (let i = lo + 3; i < hi; i += 4) {
        coast.box(i, s * 78.28, 0.99, 0.64, 0.5, 0.54, iron)
        if ((i - lo - 3) % 20 === 0) {
          coast.box(i, s * 86, -0.32, 3.3, 14, 0.46, 0x845336)
          for (let j = 0; j < 10; j++) coast.box(i, s * (80 + j * 1.37), -0.08, 3.3, 0.09, 0.04, 0x472c25)
          for (const dx of [-1.4, 1.4]) coast.tube(i + dx, s * 92, -1.35, 0.22, 3.6, iron)
        }
      }
    }
  }
  function quay(x, y, length) {
    coast.box(x, y, -1.12, 1.4, length, 3.8, 0x695a58)
    coast.box(x, y, 0.8, 1.49, length, 0.13, 0xbda684)
    for (let i = 1; i < length; i += 4) coast.box(x, y - length / 2 + i, 0.96, 0.51, 0.61, 0.57, iron)
  }
  quay(banks[0][0] - 0.7, 0, 158)
  quay(banks[1][1] + 0.7, 0, 158)
  for (const box of channel) {
    quay(river.left + 0.7, box.y, box.h * 2)
    quay(river.right - 0.7, box.y, box.h * 2)
  }
  scene.add(coast.bake(false))
  for (const y of bridges) bridge(scene, y)

  // A single batch of highlights drifts under both spans.
  const water = builder()
  for (let i = 0; i < 2400; i++) {
    const x = Math.random() * 400 - 140,
      y = Math.random() * 244 - 122
    if (Math.abs(y) < 74 && banks.some(([lo, hi]) => x > lo && x < hi)) continue
    water.piece(
      'flat',
      x,
      y,
      -2.86,
      0.4 + Math.random() * 2,
      0.07 + Math.random() * 0.14,
      0.025,
      i % 6 ? 0x245f71 : 0x519ba7,
    )
  }
  for (let i = 0; i < 240; i++) {
    const x = river.left + 2 + Math.random() * (span - 4)
    const z = Math.random() * 182 - 91
    water.piece(
      'flat',
      x,
      z,
      -2.82,
      0.28 + Math.random() * 1.26,
      0.084,
      0.019,
      i % 5 ? 0x26596b : 0x418b91,
      'glow',
    )
  }
  const ripples = water.bake(false)
  scene.add(ripples)
  const boats = [tug(scene, 94, 1), tug(scene, 106, -1)]
  return (time) => {
    ripples.position.z = Math.sin(time * 0.32) * 2
    for (const boat of boats) boat(time)
  }
}
