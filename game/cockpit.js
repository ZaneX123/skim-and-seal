// Screen changes, flight input and the instrument panel share a single
// command table, so all control methods use the same state transitions.
const ui = Object.fromEntries(
  Array.from(document.querySelectorAll('main [id]'), node => [node.id, node])
)
const touchMode = navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches
const mode = () => hard ? 'HARD' : 'EASY'

const preferences = {
  read(name) {
    try {
      const result = Number(localStorage.getItem('skim-seal-' + name))
      if (Number.isFinite(result) && result > 0) return result
    } catch { /* A file URL may lack access to browser storage. */ }
    return 0
  },
  write(name, value) {
    try {
      localStorage.setItem('skim-seal-' + name, String(value))
    } catch { /* Records still last for the rest of this visit. */ }
  }
}
const records = Object.fromEntries(['EASY','HARD'].map(key => [key, preferences.read(key)]))
function bestLabel() {
  const record = records[mode()]
  return mode() + ' BEST   ' + (record ? record.toFixed(2) + 's' : '—')
}

let muted = Boolean(preferences.read('quiet'))
let mixer
function tone(startHz, endHz, duration) {
  if (muted || !window.AudioContext) return
  if (!mixer) {
    const context = new AudioContext()
    const output = context.createGain()
    output.connect(context.destination)
    mixer = {context, output}
  }
  const {context, output} = mixer
  const now = context.currentTime
  const stop = now + duration
  const voice = context.createOscillator()
  const level = context.createGain()
  voice.type = 'triangle'
  for (const [control, from, to] of [[voice.frequency,startHz,endHz],[level.gain,.15,.001]]) {
    control.setValueAtTime(from, now)
    control.exponentialRampToValueAtTime(to, stop)
  }
  voice.connect(level).connect(output)
  voice.start(now)
  voice.stop(stop)
}

function settle(ship) {
  const category = mode()
  const won = ship.state === 'clear'
  if (won && (!records[category] || ship.t < records[category])) {
    records[category] = ship.t
    preferences.write(category, ship.t)
  }
  if (won) tone(320, 1280, .65)
  else tone(230, 40, .7)
  syncControls()
}

// A key and a finger may both hold a direction. Releasing either source
// must leave the action down until its last owner releases it.
const held = new Map()
function release(source) {
  const code = held.get(source)
  if (!held.delete(source)) return
  for (const other of held.values()) if (other === code) return
  keys.delete(code)
}
function hold(source, code) {
  if (flight.state !== 'flying') return
  release(source)
  held.set(source, code)
  keys.add(code)
  if (code === 'Space') fire(flight)
}

function syncControls() {
  const ready = flight.state === 'ready'
  const active = flight.state === 'flying'
  const paused = flight.state === 'paused'
  const visible = {
    easy:ready, hard:ready, start:ready, touch:active && touchMode,
    replay:!ready && !active, menu:!ready && !active
  }
  for (const [id, show] of Object.entries(visible)) ui[id].hidden = !show
  ui.pause.disabled = !active && !paused
  ui.replay.setAttribute('aria-label', paused ? 'Resume flight' : 'Fly again')
  ui.easy.setAttribute('aria-pressed', String(!hard))
  ui.hard.setAttribute('aria-pressed', String(hard))
  ui.mute.setAttribute('aria-pressed', String(muted))
  held.clear()
  keys.clear()
}

function togglePause() {
  const next = {paused:'flying', flying:'paused'}[flight.state]
  if (!next) return
  flight.state = next
  syncControls()
  lastTime = performance.now()
  render()
}
function startRun() {
  reset('flying')
  tone(190, 500, .22)
}
function selectMode(useHard) {
  hard = useHard
  reset('ready')
}
const commands = {
  easy: () => selectMode(false),
  hard: () => selectMode(true),
  start: startRun,
  restart: startRun,
  pause: togglePause,
  menu: () => selectMode(hard),
  replay() {
    if (flight.state === 'paused') togglePause()
    else if (flight.state !== 'flying') startRun()
  },
  mute() {
    muted = !muted
    preferences.write('quiet', +muted)
    if (mixer) mixer.output.gain.value = muted ? 0 : 1
    ui.mute.setAttribute('aria-pressed', String(muted))
    render()
  }
}
for (const [name, act] of Object.entries(commands)) ui[name].addEventListener('click', act)

const shortcuts = {KeyP:'pause', Escape:'pause', Enter:'replay', KeyR:'restart', KeyM:'mute'}
const steering = new Set(['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'])
window.addEventListener('keydown', event => {
  const {code, ctrlKey, altKey, metaKey, repeat} = event
  if (ctrlKey || altKey || metaKey) return
  const action = shortcuts[code]
  if (!action && !steering.has(code)) return
  event.preventDefault()
  if (repeat) return
  if (action) commands[action]()
  else hold(code, code)
})
window.addEventListener('keyup', event => release(event.code))
function leaveWindow() {
  if (flight.state === 'flying') togglePause()
}
window.addEventListener('blur', leaveWindow)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) leaveWindow()
})
ui.overlay.addEventListener('pointerdown', event => {
  if (event.button === 0) fire(flight)
})

function touchButton(code, text, offset, label) {
  const key = document.createElement('button')
  key.style.left = offset + '%'
  key.setAttribute('aria-label', label)
  key.textContent = text
  key.addEventListener('pointerdown', event => {
    key.setPointerCapture(event.pointerId)
    hold(event.pointerId, code)
  })
  for (const end of ['pointercancel','lostpointercapture','pointerup']) {
    key.addEventListener(end, event => release(event.pointerId))
  }
  ui.touch.appendChild(key)
}
touchButton('KeyA', '←', 2, 'Bank left')
touchButton('KeyD', '→', 13, 'Bank right')
touchButton('Space', 'FIRE', 63, 'Fire')
touchButton('KeyW', '↑', 76, 'Climb')
touchButton('KeyS', '↓', 87, 'Dive')

function dashboardButton(left, top, w, h, label, size, fill = black, text = white) {
  plate(left, top, w, h, fill)
  const baseline = top + Math.floor(h / 2) + (h === 31 ? 2 : 1)
  type(label, left + Math.ceil(w / 2), baseline, size, text)
}
function instruments(ship) {
  dashboardButton(568,16,58,30, muted ? 'OFF  M' : 'SFX  M',16)
  dashboardButton(634,16,58,30, ship.state === 'paused' ? '▶  P' : 'Ⅱ  P',16)
  dashboardButton(696,16,58,30,'↻  R',16)
  const meters = Math.floor(ship.z * 4)
  const progress = Math.min(1, ship.z / gateZ)
  plate(17, 58, 162, 9)
  hud.fillStyle = cyan
  hud.fillRect(22, 60, 151 * progress, 5)
  type([meters,gateZ*4].join(' / ') + ' M',20,81,14,white,'left',3)
  type([ship.sealed,valves.length].join('/'),173,81,15,cyan,'right',3)

  const origin = touchMode ? 301 : 143
  const degrees = Math.round(Math.atan2(ship.vx, ship.speed) * 180 / PI)
  const bearing = String((degrees + 360) % 360).padStart(3,'0')
  plate(origin, 426, 155, 36)
  type('ALT ' + Math.round(4 * ship.y) + ' M', origin + 39, 446, 16)
  type('HDG ' + bearing + '°', origin + 112, 446, 16, gold)
  if (ship.state === 'flying' && !touchMode) {
    dashboardButton(312,430,153,31,'SPACE / CLICK   FIRE',15,black,ship.cooldown ? gold : white)
  }
}
function launchPanel() {
  const center = 612
  plate(center - 129, 276, 258, 175)
  type('BEAT THE MELTDOWN',center,297,21,gold)
  type('SKIM VALVES   /   SHOOT CRACKS',center,317,14)
  const choices = ['EASY','HARD']
  choices.forEach((name, index) => {
    const selected = mode() === name
    const colors = selected ? [cyan,black] : ['#344357',white]
    dashboardButton(507 + index * 109,331,104,33,name,18,...colors)
  })
  dashboardButton(507,375,213,43,'LAUNCH   ↵',24,gold,black)
  type(bestLabel(), center, 435, 14)
}

reset('ready')
requestAnimationFrame(frame)
