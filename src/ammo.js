import { weapons } from './sim.js'

const pistol = `<svg viewBox="0 0 36 22" aria-hidden="true">
  <path fill-rule="evenodd" d="M2 3h3V1h3v2h21V1h3v2h3v6h-9v2h-4l-2 5h-7l-2 5H2l4-11H2l2-4zm12 8-1 3h6l1-3h-2l-1 2h-1v-2z"/>
</svg>`

function row(size, hand) {
  const el = document.createElement('div')
  el.className = 'magazine'
  if (hand) {
    el.dataset.hand = hand
    el.innerHTML = pistol
  }
  el.insertAdjacentHTML('beforeend', '<i></i>'.repeat(size))
  return el
}

export function ammoDisplay(el) {
  let weapon, rows
  return function update({ gun, ammo, side }) {
    const capacity = weapons[gun]?.capacity
    el.hidden = !capacity
    if (gun !== weapon || (capacity && !rows?.[0].isConnected) || (!capacity && el.childElementCount)) {
      weapon = gun
      el.dataset.gun = gun ?? ''
      el.replaceChildren()
      if (!capacity) {
        el.removeAttribute('aria-label')
        return
      }
      const count = document.createElement('span')
      if (gun === 'Twins') rows = [row(capacity / 2, 'Pearl'), row(capacity / 2, 'Onyx')]
      else if (gun === 'Orchestra') rows = [row(capacity / 2), row(capacity / 2)]
      else rows = [row(capacity)]
      el.append(count, ...rows)
    }
    if (!capacity) return
    el.firstChild.textContent = String(ammo).padStart(2, '0')
    el.classList.toggle('empty', ammo === 0)
    let counts = [ammo]
    if (gun === 'Twins') {
      // With an odd total, the pistol that just fired has one fewer round.
      // Pearl is on the right (-1 in the rig); Onyx is on the left (+1).
      const pearl = side === -1 ? Math.floor(ammo / 2) : Math.ceil(ammo / 2)
      counts = [pearl, ammo - pearl]
    } else if (gun === 'Orchestra') {
      counts = [Math.min(ammo, capacity / 2), Math.max(0, ammo - capacity / 2)]
    }
    rows.forEach((line, index) => {
      line.querySelectorAll('i').forEach((round, i) => round.classList.toggle('spent', i >= counts[index]))
    })
    const unit = gun === 'Duet' ? 'shell' : 'round'
    el.setAttribute('aria-label', gun === 'Twins'
      ? `Pearl, right hand, ${counts[0]} rounds. Onyx, left hand, ${counts[1]} rounds.`
      : `${weapons[gun].name}, ${ammo} ${unit}${ammo === 1 ? '' : 's'}`)
  }
}
