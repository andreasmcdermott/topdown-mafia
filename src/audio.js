import hardBoiled from '../audio/hard-boiled.mp3?inline'
import noGoodLayabout from '../audio/no-good-layabout.mp3?inline'
import bassWalker from '../audio/bass-walker.mp3?inline'
import { deathSlowStart, deathSlowEnd, deathDuration } from './death.js'

const tracks = [
  { title: 'Hard Boiled', url: hardBoiled },
  { title: 'No Good Layabout', url: noGoodLayabout },
  { title: 'Bass Walker', url: bassWalker },
]
let track = 0
let ensembleGain, performing=false
export function nextTrack() {
  if (!music) return
  track = (track + 1) % tracks.length
  music.src = tracks[track].url
  document.getElementById('track').textContent = tracks[track].title
  music.play().catch(() => {})
}

const files = import.meta.glob('../audio/sfx/*.mp3', { query: '?inline', eager: true, import: 'default' })
const samples = new Map()
let ctx, master, effects, noise, music, musicGain, filter, effectFilter
let muted = false, mode = 'menu', slowMix = false
let musicLevel = 0.6, effectsLevel = 1

function mix() {
  if (!ctx) return
  const t = ctx.currentTime
  const playing = mode === 'play'
  const subdued = playing && slowMix
  const level = playing ? (subdued ? 0.45 : 0.8) : mode === 'menu' ? 1 : 0.28
  musicGain.gain.setTargetAtTime(performing ? 0 : level * musicLevel, t, performing ? 0.05 : 0.28)
  ensembleGain.gain.setTargetAtTime(performing && playing ? musicLevel : 0, t, 0.022)
  if (mode === 'death') {
    // Let the initial hit through, then open both filters as time speeds up.
    for (const [node, hz] of [[filter, 480], [effectFilter, 1800]]) {
      node.frequency.cancelScheduledValues(t)
      node.frequency.setValueAtTime(node.frequency.value, t)
      node.frequency.exponentialRampToValueAtTime(hz, t + deathSlowStart)
      node.frequency.setValueAtTime(hz, t + deathSlowEnd)
      node.frequency.exponentialRampToValueAtTime(18000, t + deathDuration)
    }
  } else {
    // An immediate retry must cancel the pending death ramps.
    filter.frequency.cancelScheduledValues(t)
    effectFilter.frequency.cancelScheduledValues(t)
    filter.frequency.setTargetAtTime(subdued ? 850 : mode === 'ending' ? 420 : 18000, t, 0.09)
    effectFilter.frequency.setTargetAtTime(20000, t, 0.015)
  }
  effects.gain.setTargetAtTime(effectsLevel, t, 0.02)
  master.gain.setTargetAtTime(muted || document.hidden ? 0 : 0.48, t, 0.016)
}
export function setMix(phase, slow = false) {
  if (phase === mode && slow === slowMix) return
  mode = phase
  slowMix = slow
  mix()
}
export function setVolumes({ music, effects, sound }) {
  musicLevel = music / 100
  effectsLevel = effects / 100
  muted = !sound
  mix()
}
async function decode(path, url) {
  const key = path.split('/').pop().split('.')[0]
  try {
    const response = await fetch(url)
    const buffer = await ctx.decodeAudioData(await response.arrayBuffer())
    samples.set(key, buffer)
  } catch (error) {
    console.warn('Using synthesized fallback for ' + key, error)
  }
}
export function enableAudio() {
  if (!window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0
    const compressor = ctx.createDynamicsCompressor()
    master.connect(compressor)
    compressor.connect(ctx.destination)
    effects = ctx.createGain()
    effectFilter = ctx.createBiquadFilter()
    effectFilter.type = 'lowpass'
    effectFilter.frequency.value = 20000
    effectFilter.Q.value = -3
    effects.connect(effectFilter).connect(master)
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
    for (const [path, url] of Object.entries(files)) decode(path, url)

    // Reuse one streaming element and let the playlist continue through retries.
    music = new Audio(tracks[track].url)
    document.getElementById('track').textContent = tracks[track].title
    music.addEventListener('ended', nextTrack)
    filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.Q.value = -3
    ensembleGain = ctx.createGain()
    ensembleGain.gain.value = 0
    ensembleGain.connect(master)
    musicGain = ctx.createGain()
    musicGain.gain.value = 0
    ctx.createMediaElementSource(music).connect(filter).connect(musicGain).connect(master)
    document.addEventListener('visibilitychange', mix)
    mix()
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  if (music.paused) music.play().catch(() => {})
}
const last = new Map()
function sample(name, count, rate, pan, volume, pitched = false) {
  let index = Math.floor(Math.random() * count)
  if (index === last.get(name)) index = (index + 1) % count
  const buffer = samples.get(name + index)
  if (!buffer) return false
  last.set(name, index)
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.playbackRate.value = rate * (pitched ? 1 : 0.965 + Math.random() * 0.07)
  const gain = ctx.createGain(), panner = ctx.createStereoPanner()
  gain.gain.value = volume
  panner.pan.value = Math.max(-1, Math.min(1, pan))
  source.connect(gain).connect(panner).connect(effects)
  source.start()
  return true
}
// Keep individual pellets and cascading bottles from stacking identical transients.
const recordings = {
  casing: ['casing', 2, 0.16],
  glass: ['glass', 3, 0.93],
  impact: ['stone', 3, 0.65],
  wood: ['wood', 3, 0.62],
  smash: ['splinter', 1, 0.87],
  shatter: ['shatter', 1, 0.87],
  land: ['land', 1, 0.72],
  blood: ['body', 3, 1.15],
  stun: ['body', 3, 0.83],
  playerHit: ['death', 1, 1.65],
}
const lastImpact = new Map()
const pianoScale = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19, 21, 23, 24]
export function sound(type, slow = false, pan = 0, vol = 1, event) {
  if (!ctx || muted) return
  const rate = slow ? 0.59 : 1
  if (recordings[type]) {
    const [name, count, level] = recordings[type]
    if (['glass', 'impact', 'wood'].includes(type)) {
      if (ctx.currentTime - lastImpact.get(type) < 0.035) return
      lastImpact.set(type, ctx.currentTime)
    }
    if (sample(name, count, rate, pan, vol * level)) return
    if (type === 'playerHit') type = 'blood'
    if (type === 'wood') type = 'impact'
    if (type === 'shatter') type = 'smash'
  }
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
    node.connect(effects)
    src.start(now)
    src.stop(now + dur + 0.01)
  }
  if (type === 'explosion') {
    if (sample('explosion', 1, rate, pan, vol * 1.5)) {
      layer(152, 28, 0.87, 0.78, 'triangle')
      return
    }
    sample('Duet',3,rate*0.57,pan,vol*1.7)
    layer(152,28,0.87,1.9,'triangle')
    layer(7200,58,1.18,1.8,'noise')
    layer(1800,55,0.88,1.1,'noise',0.11)
  } else if (type === 'uncouple') {
    layer(260,41,0.54,0.87,'triangle')
    layer(4500,240,0.42,0.85,'noise')
    for (const hz of [337,403,506]) layer(hz,hz*0.9,1.9,0.19,'sine',0.18)
  } else if (type === 'horn') {
    for (const hz of [322, 406]) layer(hz, hz * .94, .45, .12, 'sawtooth')
  } else if (type === 'splash') {
    layer(315, 60, .48, .7, 'triangle')
    layer(4200, 650, .89, 1.04, 'noise')
    layer(6700, 1100, .63, .52, 'noise', .13)
  } else if (type === 'crash') {
    sample('shatter', 1, rate * .76, pan, vol * .9)
    layer(128, 28, .84, .92, 'triangle')
    layer(4200, 82, .92, 1.1, 'noise')
    layer(790, 91, .47, .23, 'sawtooth', .035)
  } else if (type === 'metal') {
    layer(2450, 680, .155, .24, 'triangle')
    layer(5600, 320, .22, .87, 'noise')
    layer(193, 93, .14, .5)
  } else if (type === 'piano') {
    const step = pianoScale[event.note]
    const octave = Math.round(step / 12)
    const pitch = 2 ** ((step - 12 * octave) / 12)
    if (!sample('note' + (4 + octave), 1, rate * pitch, pan, vol * (1.55 + octave * 0.42), true)) {
      const hz = 261.63 * 2 ** (step / 12)
      layer(hz, hz, 1.6, 0.39, 'triangle')
    }
  } else if (type === 'bell') {
    for (const [freq, gain] of [[1320, 0.26], [1330, 0.16], [3560, 0.095], [4980, 0.04]])
      layer(freq, freq, 1.6, gain, 'sine')
    if (event.jackpot) {
      for (const [i, hz] of [659, 784, 988, 1175, 1319, 1568].entries())
        layer(hz, hz, 1.1, 0.21, 'sine', 0.09 + i * 0.076)
    }
  } else if (type === 'casing') {
    const ping = 3400 + Math.random() * 1800
    layer(ping, ping * 0.96, 0.155, 0.067, 'sine')
    layer(ping * 0.68, ping * 0.67, 0.16, 0.04, 'sine', 0.086)
    layer(6700, 900, 0.058, 0.074, 'noise')
  } else if (type === 'swing') {
    layer(950, 5200, 0.1, 0.32, 'noise')
    layer(3900, 180, 0.22, 0.54, 'noise', 0.04)
  } else if (type === 'crack') {
    sample('wood', 3, rate * 1.23, pan, vol * 1.25)
    layer(360, 68, 0.16, 0.9, 'triangle')
  } else if (type === 'Revolver') {
    // Pitch down the pistol recording and add a short low report.
    if (!sample('Twins', 3, rate * 0.8, pan, vol * 1.62)) layer(9700, 430, 0.28, 1.2, 'noise')
    layer(176, 42, 0.33, 1.06, 'triangle')
    layer(2750, 230, 0.42, 0.22, 'noise', 0.065)
  } else if (type === 'Twins' || type === 'Duet' || type === 'Orchestra') {
    const level = { Twins: 1.45, Orchestra: 1.18, Duet: 1.85 }[type]
    if (sample(type, 3, rate, pan, vol * level)) return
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
  } else if (type === 'equip' || type === 'reload' || type === 'shells') {
    if (sample(type === 'shells' ? 'shells' : 'reload', 1, rate, pan, vol * 0.78)) return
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

// Two slightly detuned banks through a low-pass filter, shared across retries.
let engine
export function motor(speed, slow=false) {
  if (!ctx || (!engine && speed == null)) return
  if (!engine) {
    const tone = ctx.createBiquadFilter(), gain = ctx.createGain()
    gain.gain.value = 0
    tone.connect(gain).connect(effects)
    const banks = [0,1].map(() => {
      const osc = ctx.createOscillator()
      osc.type = 'sawtooth'
      osc.connect(tone)
      osc.start()
      return osc
    })
    engine = { banks, tone, gain }
  }
  const t = ctx.currentTime
  const rpm = (33 + (speed || 0)*2.7) * (slow ? .6 : 1)
  engine.banks.forEach((b,i)=>b.frequency.setTargetAtTime(rpm*(1+i*.032), t, .08))
  engine.tone.frequency.setTargetAtTime(rpm*3.1,t,.08)
  engine.gain.gain.setTargetAtTime(speed == null ? 0 : .074,t,.06)
}

// Bluebird house trio. A two-beat bass line with syncopated piano voicings,
// played with the same sampled keys as the interactive piano.
const changes = [
  [36, 43, 51, 55, 58, 62], [41, 48, 51, 55, 57, 60],
  [34, 41, 50, 53, 57, 60], [39, 46, 50, 55, 58, 62],
  [32, 39, 48, 51, 55, 58], [38, 45, 48, 53, 56, 60],
  [31, 38, 47, 53, 56, 62], [31, 35, 47, 53, 57, 63],
]
export function band(game) {
  const live=!!game && !game.panic
  if(live!==performing){
    performing=live
    mix()
  }
  if (!live || !ctx || mode!=='play') return
  const beat=Math.floor(game.time*6)
  if (game.lastBeat===beat) return
  game.lastBeat=beat
  const bar=changes[Math.floor(beat/12)%changes.length]
  const t=beat%12
  const power=1/(1+0.11*Math.hypot(game.player.x-24,game.player.y-26))
  function play(note, bass) {
    const start=ctx.currentTime
    const gain=ctx.createGain()
    let source
    if(!bass && samples.has('note40')) {
      source=ctx.createBufferSource()
      source.buffer=samples.get('note40')
      source.playbackRate.value=2**((note-60)/12)
    } else {
      source=ctx.createOscillator()
      source.type='triangle'
      source.frequency.value=440*2**((note-69)/12)
    }
    source.connect(gain).connect(ensembleGain)
    gain.gain.setValueAtTime(0.0001,start)
    gain.gain.exponentialRampToValueAtTime(power*(bass?0.38:0.55),start+0.009)
    gain.gain.exponentialRampToValueAtTime(0.0001,start+(bass?0.81:0.61))
    source.start(start)
    source.stop(start+0.85)
  }
  if(t%3===0) play(bar[t%6===0?0:1]+(t===9?-1:0),true)
  if([0,5,9].includes(t)) for(const n of bar.slice(2)) play(n,false)
  if(t===2 || t===8) play(bar[t===2?3:4]+12,false)
}
