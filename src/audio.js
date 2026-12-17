let ctx, master, noise
let muted = false
export function enableAudio() {
  if (!window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = muted ? 0 : 0.48
    const compressor = ctx.createDynamicsCompressor()
    master.connect(compressor)
    compressor.connect(ctx.destination)
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
}
export function toggleSound() {
  muted = !muted
  if (master) master.gain.value = muted ? 0 : 0.48
  return muted
}
export function sound(type, slow = false, pan = 0, vol = 1) {
  if (!ctx || muted) return
  const rate = slow ? 0.59 : 1
  function layer(start, end, length, gain, form, lag = 0) {
    const now = ctx.currentTime + lag,
      dur = length / rate
    const env = ctx.createGain(),
      node = ctx.createStereoPanner()
    node.pan.value = Math.max(-1, Math.min(1, pan))
    let src
    if (form === 'noise') {
      src = ctx.createBufferSource()
      src.buffer = noise
      const f = ctx.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.setValueAtTime(start * rate, now)
      f.frequency.exponentialRampToValueAtTime(end * rate, now + dur)
      src.connect(f)
      f.connect(env)
    } else {
      src = ctx.createOscillator()
      src.type = form ?? 'sine'
      src.frequency.setValueAtTime(start * rate, now)
      src.frequency.exponentialRampToValueAtTime(end * rate, now + dur)
      src.connect(env)
    }
    env.gain.setValueAtTime(0.0001, now)
    env.gain.exponentialRampToValueAtTime(gain * vol + 0.0001, now + 0.003)
    env.gain.exponentialRampToValueAtTime(0.0001, now + dur)
    env.connect(node)
    node.connect(master)
    src.start(now)
    src.stop(now + dur + 0.01)
  }
  if (type === 'fire' || type === 'Duet') {
    const big = type === 'Duet'
    layer(10500, 530, big ? 0.35 : 0.22, 1.14, 'noise')
    layer(big ? 177 : 227, 39, 0.27, 1.32, 'triangle')
    layer(2000, 130, 0.51, 0.31, 'noise', 0.05)
    layer(6200, 240, 0.18, 0.146, 'noise', 0.119)
  } else if (type === 'rustle') {
    layer(4300, 500, 0.42, 0.21, 'noise')
    layer(2300, 770, 0.28, 0.16, 'noise', 0.09)
  } else if (type === 'glass') {
    layer(12500, 2200, 0.21, 0.75, 'noise')
    layer(8200, 1400, 0.46, 0.25, 'noise', 0.06)
    for (let i = 0; i < 12; i++) {
      const pitch = 1650 + Math.random() * 4750
      layer(pitch, pitch * 0.98, 0.12 + Math.random() * 0.22, 0.105 - i * 0.006, 'sine', i * i * 0.003)
    }
  } else if (type === 'ready') {
    layer(3400, 600, 0.13, 0.32, 'noise')
    layer(1900, 580, 0.08, 0.17, 'triangle', 0.045)
  } else if (type === 'billiard') {
    layer(2600, 1750, 0.055, 0.27, 'triangle')
    layer(4700, 1100, 0.043, 0.34, 'noise')
    layer(1120, 860, 0.087, 0.22)
  } else if (type === 'cushion') {
    layer(370, 136, 0.097, 0.3, 'triangle')
    layer(1700, 530, 0.059, 0.28, 'noise')
  } else if (type === 'pocket') {
    layer(720, 182, 0.16, 0.38, 'triangle')
    layer(2300, 370, 0.19, 0.37, 'noise')
    layer(490, 113, 0.23, 0.36, 'triangle', 0.1)
    layer(1680, 750, 0.088, 0.18, 'noise', 0.16)
  } else if (type === 'clink') {
    layer(1810, 1470, 0.19, 0.16)
    layer(3240, 2680, 0.26, 0.11, 'sine', 0.026)
  } else if (type === 'land') {
    layer(105, 36, 0.22, 0.46, 'triangle')
    layer(590, 78, 0.26, 0.44, 'noise')
  } else if (type === 'blood') {
    layer(694, 116, 0.3, 0.78, 'noise')
    layer(8800, 730, 0.23, 0.3, 'noise', 0.02)
  } else if (type === 'impact' || type === 'smash') {
    layer(3700, 430, 0.137, 0.42, 'noise')
    layer(1730 + Math.random() * 1300, 471, 0.17, 0.092, 'sine')
    if (type === 'smash')
      for (let i = 0; i < 7; i++) layer(2200 + i * 327, 2010 + i * 178, 0.4, 0.059, 'sine', i * 0.033)
  } else if (type === 'dodge') {
    layer(1800, 128, 0.34, 0.52, 'noise')
    layer(167, 50, 0.19, 0.21, 'triangle')
  } else if (type === 'throw') {
    layer(3400, 165, 0.28, 0.33, 'noise')
  } else if (type === 'stun' || type === 'clatter') {
    layer(2700, 190, 0.21, 0.52, 'noise')
    layer(1290, 850, 0.21, 0.17, 'sine', 0.03)
    if (type === 'stun') layer(234, 42, 0.23, 0.94, 'triangle')
  } else if (type === 'equip') {
    layer(2331, 155, 0.09, 0.5, 'noise')
    layer(3120, 430, 0.13, 0.7, 'noise', 0.12)
  } else if (type === 'alert') {
    layer(331, 742, 0.23, 0.31, 'triangle')
    layer(553, 922, 0.18, 0.17, 'triangle', 0.07)
  } else if (type === 'door') {
    layer(380, 81, 0.35, 0.27, 'noise')
    layer(135, 76, 0.12, 0.21, 'triangle')
  } else if (type === 'slow') {
    layer(740, 40, 0.49, 0.62, 'noise')
    layer(197, 41, 0.53, 0.361)
  } else if (type === 'normal') layer(60, 534, 0.3, 0.223)
  else if (type === 'dead') {
    layer(145, 23, 1.35, 0.9, 'triangle')
    layer(780, 68, 1, 0.52, 'noise')
  } else if (type === 'won') {
    for (const [i, v] of [196, 246.94, 293.7, 392, 493.88].entries())
      layer(v, v, 1.2, 0.34, 'triangle', 0.11 * i)
  } else if (type === 'step') layer(322, 81, 0.113, 0.249, 'noise')
  else layer(488, 201, 0.126, 0.117, 'triangle')
}
