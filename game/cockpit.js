const button=id=>document.getElementById(id)
const touchMode=matchMedia('(pointer:coarse)').matches || navigator.maxTouchPoints>0
const mode=()=>hard?'HARD':'EASY'
function saved(key,value) {
  try {
    if(value!==undefined) localStorage.setItem('skim-seal-'+key,String(value))
    return Number(localStorage.getItem('skim-seal-'+key))||0
  } catch {return 0}
}
const records={HARD:saved('HARD'),EASY:saved('EASY')}
const bestLabel=()=>mode()+' BEST   '+(records[mode()]?records[mode()].toFixed(2)+'s':'—')
let audio, muted=!!saved('quiet')
function tone(from,to,seconds) {
  if(muted||!window.AudioContext) return
  audio??=new AudioContext()
  const osc=audio.createOscillator(), gain=audio.createGain(), t=audio.currentTime
  osc.type='triangle'
  osc.frequency.setValueAtTime(from,t)
  osc.frequency.exponentialRampToValueAtTime(to,t+seconds)
  gain.gain.setValueAtTime(.15,t)
  gain.gain.exponentialRampToValueAtTime(.001,t+seconds)
  osc.connect(gain).connect(audio.destination)
  osc.start()
  osc.stop(t+seconds)
}
function syncControls() {
  const state=flight.state
  for(const id of ['easy','hard','start']) button(id).hidden=state!=='ready'
  button('touch').hidden=!touchMode||state!=='flying'
  replay.hidden=button('menu').hidden=['ready','flying'].includes(state)
  button('pause').disabled=!['paused','flying'].includes(state)
}
function settle(f) {
  if(f.state==='clear') {
    if(!records[mode()]||f.t<records[mode()]) {
      records[mode()]=f.t
      saved(mode(),f.t)
    }
    tone(320,1280,.65)
  } else tone(230,40,.7)
  syncControls()
}
function pause() {
  if(!['flying','paused'].includes(flight.state)) return
  keys.clear()
  flight.state=flight.state==='paused'?'flying':'paused'
  lastTime=performance.now()
  syncControls()
  render()
}
function launch() {
  reset()
  tone(190,500,.22)
}
button('easy').onclick=()=>{hard=false;reset('ready')}
button('hard').onclick=()=>{hard=true;reset('ready')}
restart.onclick=button('start').onclick=launch
button('pause').onclick=pause
button('menu').onclick=()=>reset('ready')
replay.onclick=()=>flight.state==='paused'?pause():launch()
button('mute').onclick=()=>{
  muted=!muted
  saved('quiet',Number(muted))
  if(audio) muted?audio.suspend():audio.resume()
  render()
}
window.addEventListener('keydown',e=>{
  if(e.code.startsWith('Arrow')||['Space','Enter'].includes(e.code)) e.preventDefault()
  if(e.repeat) return
  if(e.code==='KeyR') return launch()
  if(e.code==='KeyM') return button('mute').click()
  if(['Escape','KeyP'].includes(e.code)) return pause()
  if(e.code==='Enter') {
    if(flight.state==='paused') pause()
    else if(flight.state!=='flying') launch()
    return
  }
  if(flight.state==='flying') {
    keys.add(e.code)
    if(e.code==='Space') fire(flight)
  }
})
window.addEventListener('keyup',e=>keys.delete(e.code))
window.addEventListener('blur',()=>{if(flight.state==='flying')pause()})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&flight.state==='flying') pause()
})
button('overlay').onpointerdown=e=>{if(e.button===0) fire(flight)}
for(const [code,label,left] of [['KeyA','←',2],['KeyD','→',13],['Space','FIRE',63],['KeyW','↑',76],['KeyS','↓',87]]) {
  const control=document.createElement('button')
  control.textContent=label
  control.style.left=left+'%'
  control.onpointerdown=e=>{
    control.setPointerCapture(e.pointerId)
    keys.add(code)
    if(code==='Space') fire(flight)
  }
  control.onlostpointercapture=()=>keys.delete(code)
  button('touch').append(control)
}
function instruments(f) {
  for(const [x,label] of [[568,muted?'OFF  M':'SFX  M'],[634,f.state==='paused'?'▶  P':'Ⅱ  P'],[696,'↻  R']]) {
    plate(x,16,58,30)
    type(label,x+29,32,16)
  }
  const d=Math.min(f.z/gateZ,1)
  plate(17,58,162,9)
  hud.fillStyle=cyan
  hud.fillRect(22,60,151*d,5)
  type(Math.floor(f.z*4)+' / '+gateZ*4+' M',20,81,14,white,'left',3)
  type(f.sealed+'/6',173,81,15,cyan,'right',3)
  hud.save()
  if(touchMode) hud.translate(158,0)
  const y=445
  plate(143,y-19,155,36)
  type('ALT '+Math.round(f.y*4)+' M',182,y+1,16)
  const heading=(360+Math.round(Math.atan2(f.vx,f.speed)*180/PI))%360
  type('HDG '+String(heading).padStart(3,'0')+'°',255,y+1,16,gold)
  hud.restore()
  if(!touchMode && f.state==='flying') {
    plate(312,430,153,31)
    type('SPACE / CLICK   FIRE',389,447,15,f.cooldown?gold:white)
  }
}
function launchPanel() {
  plate(483,276,258,175)
  type('BEAT THE MELTDOWN',612,297,21,gold)
  type('SKIM VALVES   /   SHOOT CRACKS',612,317,14)
  for(const [x,active,name] of [[507,!hard,'EASY'],[616,hard,'HARD']]) {
    plate(x,331,104,33,active?cyan:'#344357')
    type(name,x+52,348,18,active?black:white)
  }
  plate(507,375,213,43,gold)
  type('LAUNCH   ↵',614,397,24,black)
  type(bestLabel(),612,435,14)
}
reset('ready')
requestAnimationFrame(frame)
