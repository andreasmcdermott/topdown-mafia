import './style.css'
import { menuCursor } from './menuCursor.js'
import * as T from 'three'
import { loadModels } from './assets.js'
import { street } from './street.js'
import { Game, STEP, difficulties } from './sim.js'
import { initPhysics } from './ragdolls.js'
import { marlowe } from './level.js'
import { speakeasy } from './speakeasy.js'
import { bank } from './bank.js'
import { express } from './express.js'
import { freight } from './freight.js'
import { Crossing, Escape, river, getaway } from './road.js'
import { roadView } from './roadview.js'
import { city, CityDrive } from './city.js'
import { cityView } from './cityView.js'
import { makeView } from './gameview.js'
import { shakeLevels } from './cameraShake.js'
import { advanceDeath, deathSlowEnd, deathDuration } from './death.js'
import { enableAudio, motor, band, sound, setMix, setVolumes, nextTrack } from './audio.js'

const paths = import.meta.glob('../models/*.glb', {
  query: '?url',
  import: 'default',
  eager: true,
})
const $ = (id) => document.getElementById(id)
const cursor = menuCursor($('menu-cursor'), $('overlay'))
const maps = [marlowe, river, freight, getaway, speakeasy, express, bank]
// Keep the city independent of the standalone chapters.
let driveSession, cityJob
const views = new Map()
const difficultyNames = Object.keys(difficulties)
const settings = { sound: true, music: 60, effects: 100, callouts: true, difficulty: 'Hard', shake: 'Normal' }
try {
  const saved = JSON.parse(localStorage.getItem('marlowe.settings'))
  if (difficultyNames.includes(saved?.difficulty)) settings.difficulty = saved.difficulty
  if (shakeLevels.includes(saved?.shake)) settings.shake = saved.shake
  for (const name of ['sound', 'callouts'])
    if (typeof saved?.[name] === 'boolean') settings[name] = saved[name]
  for (const name of ['music', 'effects'])
    if (Number.isFinite(saved?.[name])) settings[name] = Math.max(0, Math.min(100, saved[name]))
} catch {
  /* Offline files can have storage disabled. */
}
function reflectToggle(action, on) {
  for (const button of document.querySelectorAll(`button[data-action="${action}"]`)) {
    button.setAttribute('aria-pressed', on)
    const label = button.querySelector('span')
    if (label) label.textContent = on ? 'On' : 'Off'
  }
}
function reflectFullscreen() {
  reflectToggle('full', !!document.fullscreenElement)
}
document.addEventListener('fullscreenchange', reflectFullscreen)
reflectFullscreen()

function reflectSettings(map = marlowe) {
  for (const name of ['music', 'effects']) {
    $(name).value = settings[name]
    $(name).nextElementSibling.value = $(name).value + '%'
  }
  const level = difficulties[settings.difficulty]
  for (const label of document.querySelectorAll('.difficulty span')) label.textContent = settings.difficulty
  $('shake-level').textContent = settings.shake
  $('manual-time').textContent = 'Bullet time · ' + level.bulletTime + '\u00a0s'
  $('difficulty-detail').textContent =
    map === city
      ? 'Difficulty applies to the jobs you enter.'
      : map === getaway
        ? getaway.limits[settings.difficulty] +
          ' seconds · Ram ' +
          getaway.targets[settings.difficulty] +
          ' of ' +
          getaway.rivals.length +
          ' rivals off the bridge'
        : map === river
          ? level.bulletTime +
            ' s bullet time · Gunmen aim for ' +
            river.aimSeconds[settings.difficulty] +
            ' s'
          : level.bulletTime + ' s bullet time · Guards aim for ' + level.Orchestra + '–' + level.Duet + ' s'
  reflectToggle('callouts', settings.callouts)
  reflectToggle('audio', settings.sound)
  setVolumes(settings)
  try {
    localStorage.setItem('marlowe.settings', JSON.stringify(settings))
  } catch {}
}
reflectSettings()
$('settings').addEventListener('input', (e) => {
  settings[e.target.id] = e.target.valueAsNumber
  reflectSettings(game.map)
})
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
  endingAge = 0
let select = 0,
  prevButtons = [],
  padYaw = -Math.PI / 2,
  pick = false,
  secondary = false,
  dodgeUntil = 0,
  dodgeDirection = null,
  blockFire = false,
  stickMenu = 0,
  tap = false
function clear() {
  keys.clear()
  pointer.down = false
  pick = false
  secondary = false
  dodgeUntil = 0
  dodgeDirection = null
  tap = false
  rest = 0
}
function options() {
  if (phase === 'menu') return Array.from(document.querySelectorAll('#home button, #tools button'))
  if (phase === 'levels') return Array.from(document.querySelectorAll('#levels button, #options button'))
  if (phase === 'settings')
    return Array.from(document.querySelectorAll('#settings input, #settings button, #options button'))
  return Array.from($('options').querySelectorAll('button'))
}
function cycleSetting(name, direction) {
  const values = name === 'difficulty' ? difficultyNames : shakeLevels
  const index = values.indexOf(settings[name])
  settings[name] = values[(index + direction + values.length) % values.length]
  if (name === 'difficulty' && game.map !== city) game.setDifficulty(settings.difficulty)
  reflectSettings(game.map)
}
function adjustLevel(direction) {
  const item = options()[select]
  const name = item?.dataset.action
  if (name === 'difficulty' || name === 'shake') return cycleSetting(name, direction)
  if (item?.type !== 'range') return
  item.stepUp(direction)
  item.dispatchEvent(new Event('input', { bubbles: true }))
}
function highlight(next) {
  const buttons = options()
  if (!buttons.length) return
  select = (next + buttons.length) % buttons.length
  buttons.forEach((b, i) => b.classList.toggle('focus', select === i))
}
function guide(map) {
  const drive = map === getaway
  const road = drive || map === river || map === city
  $('foot-controls').hidden = road
  $('road-controls').hidden = !road
  $('manual').querySelector('p').hidden = road
  const tip = $('manual').querySelector('p:last-child')
  if (!road) {
    const [mission, advice] = {
      marlowe: [
        'Clear the Marlowe.',
        'Walk into doors or shoot them open. Gunfire carries through open doors to the next room. Vault low cover and flank guards while they reload.',
      ],
      freight: [
        'Clear Pier 7.',
        'Take the loading floor or the lockers to reach the docks. Dive over pallets and shoot red barrels from cover. Blasts can kill you too.',
      ],
      speakeasy: [
        'Clear the Bluebird to claim the ledger.',
        'Shoot a chandelier to bring it down. Red barrels explode in chains. Look for a hidden door behind the bottles in High Rollers. Guests will run when the shooting starts.',
      ],
      bank: [
        'Clear Mercy Bank and the gold reserve.',
        'Both sides can see and shoot through the teller glass. Flank through the offices. Walk up to the vault or shoot it open from cover. The doors stay open.',
      ],
      express: [
        'Reach the Don and clear every car.',
        'Push east through the coaches. Cleared cars can fall away behind you, so take a loaded weapon before crossing the gangway. Watch for red barrels in Railway Post.',
      ],
    }[map.id]
    $('mission').textContent = mission
    tip.textContent = advice
    return
  }
  tip.textContent =
    map === city
      ? 'Drive to any marked job. Thin lanes are shortcuts. Cross either bridge to reach the east bank and watch for the streetcar. Outrun the striped car or ram it into a wall. Reloading resets progress.'
      : drive
        ? 'Ram gold-striped cars before the red bar fills. Their Tommy guns can wreck the Lark. Avoid green traffic and beat the clock.'
        : 'Duck when the ring turns red. Three marks mean a Tommy-gun burst. Traffic blocks shots. Reload while ducking or let both pistols reload automatically when empty.'
  const rows =
    map === city
      ? [
          ['Steer', 'A / D', 'Left stick'],
          ['Accelerate', 'W', 'RT / R2'],
          ['Brake / reverse', 'S', 'LT / L2'],
          ['Handbrake', 'Space', 'A / Cross'],
          ['Change job', 'Tab', 'RB / R1'],
          ['Hold for map', 'M', 'View / Share'],
          ['Enter job', 'E', 'X / Square'],
        ]
      : drive
        ? [
            ['Steer', 'A / D', 'Left stick'],
            ['Accelerate', 'W', 'RT / R2'],
            ['Brake', 'S', 'LT / L2'],
          ]
        : [
            ['Aim', 'Mouse', 'Right stick'],
            ['Fire', 'Left click', 'RT / R2'],
            ['Reload', 'Right click', 'RB / R1'],
            ['Duck', 'Space', 'A / Cross'],
            [$('manual-time').textContent, 'Hold Shift', 'Hold LT / L2'],
          ]
  rows.push(
    ['Pause', 'P / Esc', 'Start'],
    [map === city ? 'Recover car' : 'Restart', 'Backspace', 'Y / Triangle'],
  )
  $('road-controls').innerHTML = rows.map((row) => '<tr><td>' + row.join('</td><td>') + '</td></tr>').join('')
}
function show(mode) {
  const fromGame = phase === 'play' || phase === 'ending'
  cursor.hide()
  phase = mode
  const dying = mode === 'ending' && !game.player.alive
  setMix(dying ? 'death' : mode, mode === 'play' && game.slow)
  clear()
  select = 0
  const home = mode === 'menu',
    live = mode === 'play',
    playing = live || mode === 'ending'
  $('home').hidden = !home
  $('tools').hidden = !home
  $('overlay').hidden = playing || home
  $('hud').hidden = !playing || dying
  $('marks').hidden = !playing
  document.body.classList.toggle('live', live)
  document.body.classList.toggle('dying', dying)
  document.body.classList.toggle('slow', dying || (live && game.slow))
  if (live && !pointer.pad) captureMouse()
  const drive = game.map === getaway
  const chase = game.map === river
  const inCity = game.map === city
  if (game.map !== speakeasy || home) band(null)
  if (!live || !(drive || chase || inCity)) motor(null)
  $('home').querySelector('[data-action="play"] span').textContent =
    game.map === marlowe || inCity ? 'Start game' : 'Play ' + game.map.name
  if (!playing && !home) {
    $('chapter').querySelector('span').textContent = mode === 'levels' ? 'Port Mercy  ·  1929' : game.map.name
    $('levels').hidden = mode !== 'levels'
    if (mode === 'how') guide(inCity && back === 'menu' ? marlowe : game.map)
    const next = maps[maps.indexOf(game.map) + 1]
    const [name, choices] = {
      levels: ['Choose level', [['back', 'Back']]],
      pause: [
        'Paused',
        [
          ['resume', 'Resume'],
          ['how', 'How to play'],
          ['settings', 'Settings'],
          ['again', inCity ? 'Recover car' : 'Restart'],
          ...(cityJob ? [['city', 'Return to city']] : []),
          ['levels', 'Choose level'],
          ['menu', 'Main menu'],
        ],
      ],
      settings: ['Settings', [['back', 'Back']]],
      how: ['How to play', [['back', 'Back']]],
      won: [
        drive ? 'Escaped' : chase ? 'Across the river' : 'All clear',
        cityJob
          ? [
              ['city', 'Return to city'],
              ['again', 'Replay'],
              ['menu', 'Main menu'],
            ]
          : next
            ? [
                [next.id, 'Next level'],
                ['again', 'Replay'],
                ['menu', 'Main menu'],
              ]
            : [
                ['menu', 'Main menu'],
                ['again', 'Replay'],
              ],
      ],
      dead: [
        drive
          ? !game.player.alive
            ? 'Car wrecked'
            : game.distance >= game.map.length
              ? 'Still tailed'
              : 'Time’s up'
          : game.deathByBat
            ? 'Knocked out'
            : 'Shot down',
        [
          ['again', 'Retry'],
          cityJob ? ['city', 'Return to city'] : ['levels', 'Choose level'],
          ['menu', 'Main menu'],
        ],
      ],
    }[mode]
    $('headline').textContent = name
    $('ledger').hidden = mode !== 'won' || ![speakeasy, express].includes(game.map)
    if (!$('ledger').hidden)
      $('ledger').textContent = game.map === express
        ? 'A brass key in the Don’s coat bears the seal of Mercy Bank. His crew is moving the gold tonight.'
        : 'Inside the Bluebird ledger, a ticket stub. The Don leaves Union Station at midnight on the Night Express.'
    $('results').hidden = inCity || !['pause', 'dead', 'won'].includes(mode)
    if (!$('results').hidden) {
      const count = game.enemies.filter((e) => !e.alive).length
      const headings = $('results').querySelectorAll('dt')
      headings[0].textContent = drive ? 'Distance' : chase ? 'Gunmen down' : 'Guards down'
      headings[2].textContent = drive ? 'Crashes' : 'Hits / shots'
      headings[3].textContent = drive ? 'Rivals out' : 'Accuracy'
      $('score').textContent = drive ? Math.floor(game.distance) + ' m' : count + ' / ' + game.enemies.length
      $('elapsed').textContent = (drive ? game.time : elapsed).toFixed(1) + ' s'
      $('shot-count').textContent = drive ? game.crashes : game.hits + ' / ' + game.fired
      $('accuracy').textContent = drive
        ? game.rivalScore
        : game.fired
          ? Math.round((100 * game.hits) / game.fired) + '%'
          : '—'
    }
    $('settings').hidden = mode !== 'settings'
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
  if (pointer.pad || mode === 'levels') highlight(mode === 'levels' ? Math.max(0, maps.indexOf(game.map)) : 0)
  if (!playing && mouseLocked() && !pointer.pad) {
    $('overlay').scrollTop = 0
    cursor.show(fromGame ? options()[0] : null)
  }
}
function start(map = game.map, job = null) {
  cityJob = job
  const inCity = map === city
  const drive = map === getaway
  const road = drive || map === river
  game = inCity
    ? (driveSession ??= new CityDrive())
    : drive
      ? new Escape(map, settings.difficulty)
      : road
        ? new Crossing(map, settings.difficulty)
        : new Game(1929, settings.difficulty, map, job?.entrance)
  if (inCity) game.park()
  $('tally').removeAttribute('aria-label')
  view = views.get(map)
  if (view) view.reset(game)
  else {
    view = inCity ? cityView(game, settings) : road ? roadView(game, settings) : makeView(game, settings)
    views.set(map, view)
  }
  document.title = 'Gilt & Lead • ' + map.name
  $('timer').hidden = !drive
  $('integrity').hidden = !drive
  $('ram-goal').hidden = !drive
  $('city-hint').hidden = !inCity
  $('abilities').hidden = drive || inCity
  $('ammo').hidden = drive || inCity
  document.querySelector('.objective svg').style.display = road || inCity ? 'none' : ''
  $('recovery').setAttribute('aria-label', map === river ? 'Duck readiness' : 'Dodge readiness')
  reflectSettings(game.map)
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
  if (cmd === 'difficulty' || cmd === 'shake') cycleSetting(cmd, 1)
  if (cmd === 'nextTrack') nextTrack()
  if (cmd === 'callouts') {
    settings.callouts = !settings.callouts
    reflectSettings(game.map)
  }
  if (cmd === 'audio') {
    settings.sound = !settings.sound
    reflectSettings(game.map)
    return
  }
  sound('ui')
  if (cmd === 'full') {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {})
    else document.documentElement.requestFullscreen?.().catch(() => {})
  }
  const chosen = maps.find((map) => map.id === cmd)
  if ((phase === 'levels' || phase === 'won') && chosen) return start(chosen)
  if (cmd === 'city') return start(city)
  if (cmd === 'play') start(game.map === city ? marlowe : game.map)
  else if (cmd === 'again') {
    if (game.map === city) game.recover()
    start(game.map, cityJob)
  } else if (cmd === 'pause' && phase === 'play') show('pause')
  else if (cmd === 'resume') {
    show('play')
    blockFire = true
  } else if (cmd === 'how' || cmd === 'settings' || cmd === 'levels') {
    back = phase
    show(cmd)
  } else if (cmd === 'back') {
    if (back === 'play') blockFire = true
    show(back)
  } else if (cmd === 'menu') {
    cityJob = null
    show('menu')
  }
}
function cancel() {
  if (phase === 'how' || phase === 'settings' || phase === 'levels') action('back')
  else if (phase === 'play') action('pause')
  else if (phase === 'pause') action('resume')
  else if (['won', 'dead'].includes(phase)) action('menu')
}
document.addEventListener('focusin', (e) => {
  if (phase === 'settings' || phase === 'levels') {
    const index = options().indexOf(e.target)
    if (index >= 0) highlight(index)
  }
})
document.addEventListener('click', (e) => {
  const button = e.target.closest('button')
  if (button) {
    button.blur()
    action(button.dataset.action)
  }
})
const mouseLocked = () => document.pointerLockElement === $('game')
const inMenu = () => !['loading', 'play', 'ending'].includes(phase)
function releaseMouse() {
  cursor.hide()
  if (mouseLocked()) document.exitPointerLock()
}
let capturing = false
let hadCapture = false
async function captureMouse() {
  if (capturing || mouseLocked() || !document.hasFocus()) return
  // Some browsers require a fresh click after Escape or deny capture entirely.
  // Absolute aiming stays active until the browser confirms the lock.
  capturing = true
  try {
    await $('game').requestPointerLock?.()
  } catch {
    // Retry on the next click in the game.
  } finally {
    capturing = false
  }
}
document.addEventListener('pointerlockchange', () => {
  const previouslyLocked = hadCapture
  hadCapture = mouseLocked()
  if (hadCapture) {
    if (!document.hasFocus()) releaseMouse()
    else if (inMenu() && !pointer.pad) cursor.show(options()[0])
  } else {
    cursor.hide()
    // Browsers can consume Escape themselves, without sending a keydown.
    if (previouslyLocked && phase === 'play') show('pause')
  }
})
function moveCursor(x, y) {
  pointer.x = Math.max(0, Math.min(innerWidth - 1, x))
  pointer.y = Math.max(0, Math.min(innerHeight - 1, y))
}
window.addEventListener('mousemove', (e) => {
  if (mouseLocked()) {
    if (!e.movementX && !e.movementY) return
    if (inMenu()) {
      if (pointer.pad) cursor.show(options()[select])
      cursor.move(e.movementX, e.movementY)
    } else {
      moveCursor(pointer.x + e.movementX, pointer.y + e.movementY)
      pointer.moved = performance.now()
    }
  } else moveCursor(e.clientX, e.clientY)
  pointer.pad = false
  if (phase !== 'play') for (const b of options()) b.classList.remove('focus')
})
// Mouse events report a second button press even while the first is held.
window.addEventListener('mousedown', (e) => {
  if (mouseLocked() && inMenu() && e.target === $('game') && e.button === 0) {
    if (pointer.pad) cursor.show(options()[select])
    pointer.pad = false
    cursor.down()
    return
  }
  if (phase === 'play' && (e.button === 0 || e.button === 2) && e.target === $('game')) {
    pointer.pad = false
    if (!mouseLocked()) {
      moveCursor(e.clientX, e.clientY)
      captureMouse()
    } else if (e.button === 0 && document.elementFromPoint(pointer.x, pointer.y)?.closest('.pause')) {
      action('pause')
      return
    }
    if (e.button === 2) secondary = true
    else {
      pointer.down = true
      tap = true
      blockFire = false
    }
    enableAudio()
  }
})
window.addEventListener('mouseup', (e) => {
  if (e.button !== 0) return
  pointer.down = false
  if (mouseLocked() && inMenu()) cursor.up()
})
window.addEventListener('pointercancel', () => {
  cursor.cancel()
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
  if (game.map === river) {
    dodgeDirection = { x: 0, y: 0 }
    return
  }
  dodgeDirection = direction.x || direction.y ? direction : null
}
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
  const k = e.code
  if (['menu', 'settings'].includes(phase) && ['ArrowLeft', 'ArrowRight'].includes(k)) {
    e.preventDefault()
    adjustLevel(k === 'ArrowLeft' ? -1 : 1)
    return
  }
  if (k === 'Tab') {
    if (phase === 'play' && game.map === city) game.cycle()
    if (phase === 'play') e.preventDefault()
    return
  }
  if (e.target.closest('button') && ['Space', 'Enter'].includes(k)) return
  if (['Space', 'ArrowUp', 'ArrowDown', 'Enter'].includes(k)) e.preventDefault()
  if (k === 'KeyH' && ['play', 'pause', 'menu', 'how'].includes(phase)) {
    action(phase === 'how' ? 'back' : 'how')
    return
  }
  if (k === 'KeyP' && (phase === 'play' || phase === 'pause')) {
    cancel()
    return
  }
  if (k === 'Escape') {
    if (mouseLocked()) {
      if (phase === 'play') show('pause')
      releaseMouse()
      return
    }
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
    if (k === 'Space' && game.map !== city) queueDodge(movement())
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
  releaseMouse()
  if (phase === 'play') show('pause')
})
window.addEventListener('gamepaddisconnected', () => {
  if (pointer.pad && phase === 'play') show('pause')
  if (pointer.pad && inMenu() && mouseLocked()) cursor.show(options()[select])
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
    if (!pointer.pad) {
      padYaw = game.player.yaw
      cursor.hide()
    }
    pointer.pad = true
  }
  if (u || v) padYaw = Math.atan2(v, u)
  if (!buttons[7]) blockFire = false
  const notch = y > 0.55 ? 1 : y < -0.55 ? -1 : 0
  const changed = notch !== stickMenu
  stickMenu = notch
  if (edge(9) || edge(1)) cancel()
  else if (edge(3) && ['play', 'ending', 'dead'].includes(phase)) action('again')
  else if (phase === 'play') {
    if (edge(0) && game.map !== city) queueDodge(movement(x, y))
    if (edge(2)) pick = true
    if (edge(5)) {
      if (game.map === city) game.cycle()
      else secondary = true
    }
  } else if (phase !== 'ending') {
    if (['menu', 'settings'].includes(phase) && (edge(14) || edge(15))) adjustLevel(edge(14) ? -1 : 1)
    if (edge(12) || (changed && notch === -1)) highlight(select - 1)
    if (edge(13) || (changed && notch === 1)) highlight(select + 1)
    if (edge(0)) options()[select]?.click()
  }
  prevButtons = buttons
  if (game.map === city) game.bigMap = phase === 'play' && (keys.has('KeyM') || !!buttons[8])
  return {
    ...movement(x, y),
    handbrake: keys.has('Space') || !!buttons[0],
    gas: keys.has('KeyW') ? 1 : blockFire ? 0 : pad?.buttons[7]?.value || 0,
    brake: keys.has('KeyS') ? 1 : pad?.buttons[6]?.value || 0,
    ...(pointer.pad ? { yaw: padYaw } : view.aim(pointer.x, pointer.y)),
    slow: keys.has('ShiftLeft') || keys.has('ShiftRight') || !!buttons[6],
    fire: pointer.down || (!!buttons[7] && !blockFire),
  }
}
function resize() {
  cursor.move()
  moveCursor(pointer.x, pointer.y)
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio, Math.sqrt(3100000 / (innerWidth * innerHeight))))
  renderer.setSize(innerWidth, innerHeight, false)
  view?.resize()
}
let last = performance.now()
function draw(now) {
  const realDt = Math.max(0, (now - last) / 1000)
  const dt = Math.min(0.083, realDt)
  last = now
  const input = readInput()
  if (phase === 'menu' || (['how', 'settings', 'levels'].includes(phase) && back === 'menu')) {
    menu.update(dt, innerWidth / innerHeight)
    renderer.render(menu.scene, menu.cam)
  } else {
    if (phase === 'play') {
      elapsed += dt
      rest += dt
      const t = game.time
      while (rest >= STEP && game.status === 'playing') {
        const dodge = !!dodgeDirection || (now < dodgeUntil && !!(input.x || input.y))
        game.tick({
          ...input,
          ...dodgeDirection,
          fire: input.fire || tap,
          pick,
          dodge,
          throw: secondary && game.map !== river,
          reload: secondary && game.map === river,
        })
        if (game.map === city && game.enter) {
          const job = game.enter
          game.enter = null
          start(
            maps.find((m) => m.id === job.id),
            job,
          )
          return
        }
        if (dodge) {
          dodgeUntil = 0
          dodgeDirection = null
        }
        secondary = false
        pick = false
        tap = false
        rest -= STEP
      }
      setMix('play', game.slow)
      view.update(game.time - t, dt, pointer, game.map === city ? rest / STEP : undefined)
      if (game.status !== 'playing') {
        if (cityJob && game.status === 'won') driveSession.complete(cityJob)
        sound(game.status)
        show('ending')
        endingAge = 0
      }
    } else if (phase === 'ending') {
      if (game.player.alive) {
        // Wins and missed driving objectives keep their existing transition.
        endingAge += dt
        view.update(dt * (game.slow ? 0.54 : 0.82), dt, pointer)
        if (endingAge >= 1.32) show(game.status)
      } else {
        const previous = endingAge
        endingAge = Math.min(deathDuration, endingAge + realDt)
        const motion = advanceDeath(game, previous, endingAge)
        if (previous < deathSlowEnd && endingAge >= deathSlowEnd) document.body.classList.remove('slow')
        view.update(motion, dt, pointer, endingAge)
        if (endingAge >= deathDuration) show(game.status)
      }
    }
    if (view.render) view.render(renderer)
    else renderer.render(view.scene, view.cam)
  }
}
async function boot() {
  $('loading-status').textContent = 'Preparing the Marlowe'
  renderer = new T.WebGLRenderer({ canvas: $('game'), antialias: true, powerPreference: 'high-performance' })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  resize()
  window.addEventListener('resize', resize)
  await Promise.all([loadModels(paths), initPhysics(), document.fonts.ready])
  game = new Game(1929, settings.difficulty)
  menu = street()
  view = makeView(game, settings)
  views.set(marlowe, view)
  $('loading').hidden = true
  show('menu')
  renderer.setAnimationLoop(draw)
}
boot().catch((err) => {
  console.error(err)
  const status = $('loading-status')
  status.setAttribute('role', 'alert')
  status.textContent = 'Could not load the game. Check WebGL 2 support and refresh. ' + err.message
})
