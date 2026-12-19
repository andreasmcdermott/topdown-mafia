// Pointer lock sends all mouse events to the canvas with frozen client
// coordinates. Keep a separate position so navigating never moves the aim.
export function menuCursor(icon, overlay) {
  let x = 0, y = 0, pressed, hover
  function target() {
    return document.elementFromPoint(x, y)?.closest('button, input[type=range], a')
  }
  function drag(input) {
    const rect = input.getBoundingClientRect()
    const fraction = Math.max(0, Math.min(1, (x - rect.left) / rect.width))
    const previous = input.value
    input.valueAsNumber = fraction * 100
    if (input.value !== previous) input.dispatchEvent(new Event('input', { bubbles: true }))
  }
  function move(dx = 0, dy = 0) {
    x = Math.max(0, Math.min(innerWidth - 1, x + dx))
    y = Math.max(0, Math.min(innerHeight - 1, y + dy))
    icon.style.transform = `translate3d(${x}px, ${y}px, 0)`
    if (icon.hasAttribute('hidden')) return
    if (pressed?.type === 'range') drag(pressed)
    hover?.classList.remove('hover')
    hover = target()
    hover?.classList.add('hover')
  }
  function hide() {
    icon.setAttribute('hidden', '')
    hover?.classList.remove('hover')
    hover = pressed = null
  }
  function show(initial) {
    if (initial) {
      const rect = initial.getBoundingClientRect()
      x = rect.left + rect.width * 0.75
      y = rect.top + rect.height / 2
    }
    icon.removeAttribute('hidden')
    move()
  }
  overlay.addEventListener('scroll', () => move())
  window.addEventListener('wheel', (e) => {
    if (icon.hasAttribute('hidden') || overlay.hidden) return
    const unit = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? overlay.clientHeight : 1
    overlay.scrollTop += e.deltaY * unit
    e.preventDefault()
  }, { passive: false })
  return {
    show, hide, move,
    down() {
      pressed = target()
      if (pressed?.type === 'range') drag(pressed)
    },
    up() {
      const item = pressed
      pressed = null
      if (item?.type === 'range') item.dispatchEvent(new Event('change', { bubbles: true }))
      else if (item && item === target()) item.click()
    },
    cancel() {
      pressed = null
    },
  }
}
