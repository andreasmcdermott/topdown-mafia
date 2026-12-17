import './style.css'
import * as T from 'three'
import { loadModels } from './assets.js'
import { street } from './street.js'
import { Game, STEP } from './sim.js'
import { initPhysics } from './ragdolls.js'
import { makeView } from './gameview.js'
import { enableAudio, toggleSound, sound } from './audio.js'

const paths = import.meta.glob(['../models/*.glb', '!../models/Lark.glb'], {
  query: '?url',
  import: 'default',
  eager: true,
})
const $ = (id) => document.getElementById(id)
const keys = new Set(),
  pointer = { x: innerWidth * 0.5, y: innerHeight * 0.22, down: false, pad: false }
let renderer,
  menu,
  view,
  game,
  phase = 'loading',
  back = 'menu',
  elapsed = 0,
  rest = 0,
  timeout = 0
let select = 0,
  prevButtons = [],
  padYaw = -Math.PI / 2,
  pick = false,
  toss = false,
  dodgeUntil = 0,
  dodgeDirection = null,
  blockFire = false,
  stickMenu = 0,
  tap = false
function clear() {
  keys.clear()
  pointer.down = false
  pick = false
  toss = false
  dodgeUntil = 0
  dodgeDirection = null
  tap = false
  rest = 0
}
function options() {
  return Array.from(document.querySelectorAll(phase === 'menu' ? '#home button' : '#options button'))
}
function highlight(next) {
  const buttons = options()
  if (!buttons.length) return
  select = (next + buttons.length) % buttons.length
  buttons.forEach((b, i) => b.classList.toggle('focus', select === i))
}
function show(mode) {
  phase = mode
  clear()
  select = 0
  const home = mode === 'menu',
    live = mode === 'play',
    playing = live || mode === 'ending'
  $('home').hidden = !home
  $('tools').hidden = !home
  $('overlay').hidden = playing || home
  $('hud').hidden = !playing
  $('marks').hidden = !playing
  document.body.classList.toggle('live', live)
  document.body.classList.toggle('slow', live && game.slow)
  if (!playing && !home) {
    const count = game.enemies.filter((e) => !e.alive).length
    const [name, description, choices] = {
      pause: [
        'Paused',
        '',
        [
          ['resume', 'Resume'],
          ['how', 'Controls'],
          ['again', 'Restart'],
          ['menu', 'Main menu'],
        ],
      ],
      how: ['Controls', '', [['back', 'Back']]],
      won: [
        'All clear',
        'All ' + count + ' guards down   ·   ' + elapsed.toFixed(1) + ' seconds',
        [
          ['again', 'Play again'],
          ['menu', 'Main menu'],
        ],
      ],
      dead: [
        'Shot down',
        count + ' of ' + game.enemies.length + ' guards down   ·   ' + elapsed.toFixed(1) + ' seconds',
        [
          ['again', 'Retry'],
          ['menu', 'Main menu'],
        ],
      ],
    }[mode]
    $('headline').textContent = name
    $('description').textContent = description
    $('description').hidden = !description
    $('manual').hidden = mode !== 'how'
    $('options').innerHTML = choices
      .map(
        ([key, label], i) =>
          '<button class="' +
          (i ? 'secondary' : 'primary') +
          '" data-action="' +
          key +
          '">' +
          label +
          '</button>',
      )
      .join('')
  }
  if (pointer.pad) highlight(0)
}
function start() {
  game = new Game()
  view.reset(game)
  elapsed = 0
  padYaw = game.player.yaw
  show('play')
  blockFire = true
  view.resize()
  view.update(0, 0, pointer)
}
function action(cmd) {
  if (phase === 'loading') return
  enableAudio()
  if (cmd === 'audio') {
    $('audio').classList.toggle('mute', toggleSound())
    return
  }
  sound('ui')
  if (cmd === 'full') {
    if (document.fullscreenElement) document.exitFullscreen()
    else document.documentElement.requestFullscreen?.().catch(() => {})
  }
  if (cmd === 'play' || cmd === 'again') start()
  else if (cmd === 'pause' && phase === 'play') show('pause')
  else if (cmd === 'resume') {
    show('play')
    blockFire = true
  } else if (cmd === 'how') {
    back = phase
    show('how')
  } else if (cmd === 'back') show(back)
  else if (cmd === 'menu') show('menu')
}
function cancel() {
  if (phase === 'how') action('back')
  else if (phase === 'play') action('pause')
  else if (phase === 'pause') action('resume')
  else if (['won', 'dead'].includes(phase)) action('menu')
}
document.addEventListener('click', (e) => {
  const button = e.target.closest('button')
  if (button) {
    button.blur()
    action(button.dataset.action)
  }
})
window.addEventListener('pointermove', (e) => {
  pointer.x = e.clientX
  pointer.y = e.clientY
  pointer.pad = false
  if (phase !== 'play') for (const b of options()) b.classList.remove('focus')
})
// Mouse events report a second button press even while the first is held.
window.addEventListener('mousedown', (e) => {
  if (phase === 'play' && (e.button === 0 || e.button === 2) && e.target === $('game')) {
    pointer.x = e.clientX
    pointer.y = e.clientY
    pointer.pad = false
    if (e.button === 2) toss = true
    else {
      pointer.down = true
      tap = true
      blockFire = false
    }
    enableAudio()
  }
})
window.addEventListener('mouseup', (e) => {
  if (!e.button) pointer.down = false
})
window.addEventListener('pointercancel', () => {
  pointer.down = false
})
window.addEventListener('contextmenu', (e) => e.preventDefault())
function movement(x = 0, y = 0) {
  return {
    x: Number(keys.has('KeyD')) - Number(keys.has('KeyA')) + x,
    y: Number(keys.has('KeyS')) - Number(keys.has('KeyW')) + y,
  }
}
// Accept either order of the chord and retain quick taps between rendered frames.
function queueDodge(direction) {
  dodgeUntil = performance.now() + 100
  dodgeDirection = direction.x || direction.y ? direction : null
}
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
  const k = e.code
  if (k === 'Tab') {
    if (phase === 'play') e.preventDefault()
    return
  }
  if (e.target.closest('button') && ['Space', 'Enter'].includes(k)) return
  if (['Space', 'ArrowUp', 'ArrowDown', 'Enter'].includes(k)) e.preventDefault()
  if (k === 'Escape') {
    cancel()
    return
  }
  if (k === 'Backspace' && ['play', 'dead', 'won', 'pause', 'ending'].includes(phase)) {
    e.preventDefault()
    action('again')
    return
  }
  if (phase === 'play') {
    if (k === 'KeyE') pick = true
    keys.add(k)
    if (k === 'Space') queueDodge(movement())
    else if (
      !dodgeDirection &&
      performance.now() < dodgeUntil &&
      ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(k)
    ) {
      dodgeDirection = movement()
    }
    pointer.pad = false
  } else if (!['loading', 'ending'].includes(phase)) {
    if (k === 'ArrowDown' || k === 'KeyS') highlight(select + 1)
    if (k === 'ArrowUp' || k === 'KeyW') highlight(select - 1)
    if (k === 'Enter' || k === 'Space') options()[select]?.click()
  }
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', () => {
  clear()
  if (phase === 'play') show('pause')
})
window.addEventListener('gamepaddisconnected', () => {
  if (pointer.pad && phase === 'play') show('pause')
  pointer.pad = false
  prevButtons = []
})
function stick(x = 0, y = 0) {
  const len = Math.hypot(x, y)
  const scale = len < 0.185 ? 0 : Math.min((len - 0.185) / 0.815, 1) / len
  return [x * scale, y * scale]
}
function readInput() {
  const pad = Array.from(navigator.getGamepads?.() || []).find(Boolean)
  const buttons = pad?.buttons.map((b) => b.pressed || b.value > 0.27) || []
  const edge = (i) => buttons[i] && !prevButtons[i]
  const [x, y] = stick(pad?.axes[0], pad?.axes[1]),
    [u, v] = stick(pad?.axes[2], pad?.axes[3])
  if (x || y || u || v || buttons.some((b, i) => b && !prevButtons[i])) {
    if (!pointer.pad) padYaw = game.player.yaw
    pointer.pad = true
  }
  if (u || v) padYaw = Math.atan2(v, u)
  if (!buttons[7]) blockFire = false
  const notch = y > 0.55 ? 1 : y < -0.55 ? -1 : 0
  const changed = notch !== stickMenu
  stickMenu = notch
  if (edge(9) || edge(1)) cancel()
  else if (phase === 'play') {
    if (edge(0)) queueDodge(movement(x, y))
    if (edge(2)) pick = true
    if (edge(5)) toss = true
    if (edge(3)) action('again')
  } else if (phase !== 'ending') {
    if (edge(12) || (changed && notch === -1)) highlight(select - 1)
    if (edge(13) || (changed && notch === 1)) highlight(select + 1)
    if (edge(0)) options()[select]?.click()
  }
  prevButtons = buttons
  return {
    ...movement(x, y),
    ...(pointer.pad ? { yaw: padYaw } : view.aim(pointer.x, pointer.y)),
    slow: keys.has('ShiftLeft') || keys.has('ShiftRight') || !!buttons[6],
    fire: pointer.down || (!!buttons[7] && !blockFire),
  }
}
function resize() {
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio, Math.sqrt(3100000 / (innerWidth * innerHeight))))
  renderer.setSize(innerWidth, innerHeight, false)
  view?.resize()
}
let last = performance.now()
function draw(now) {
  const dt = Math.min(0.083, Math.max(0, (now - last) / 1000))
  last = now
  const input = readInput()
  if (phase === 'menu' || (phase === 'how' && back === 'menu')) {
    menu.update(dt, innerWidth / innerHeight)
    renderer.render(menu.scene, menu.cam)
  } else {
    if (phase === 'play') {
      elapsed += dt
      rest += dt
      const t = game.time
      while (rest >= STEP && game.status === 'playing') {
        const dodge = !!dodgeDirection || (now < dodgeUntil && !!(input.x || input.y))
        game.tick({ ...input, ...dodgeDirection, fire: input.fire || tap, pick, throw: toss, dodge })
        if (dodge) {
          dodgeUntil = 0
          dodgeDirection = null
        }
        toss = false
        pick = false
        tap = false
        rest -= STEP
      }
      view.update(game.time - t, dt, pointer)
      if (game.status !== 'playing') {
        sound(game.status)
        show('ending')
        timeout = 1.32
      }
    } else if (phase === 'ending') {
      view.update(dt * (game.slow ? 0.54 : 0.82), dt, pointer)
      timeout -= dt
      if (timeout <= 0) show(game.status)
    }
    renderer.render(view.scene, view.cam)
  }
}
async function boot() {
  renderer = new T.WebGLRenderer({ canvas: $('game'), antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  resize()
  window.addEventListener('resize', resize)
  await Promise.all([loadModels(paths), initPhysics(), document.fonts.ready])
  game = new Game()
  menu = street()
  view = makeView(game)
  $('loading').hidden = true
  show('menu')
  renderer.setAnimationLoop(draw)
}
boot().catch((err) => {
  console.error(err)
  $('loading').textContent = 'Could not load the game. Check WebGL 2 support and refresh. ' + err.message
})
