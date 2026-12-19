// SKIM & SEAL — six pressure valves, one meltdown clock.
const course=buildTrench()
const finish=new Mesh()
gate(finish)
widen(finish)
finish.upload()
const moving=new Mesh()
const shade=new Mesh()
const cruise=12.5, bonus=3, burstSeconds=2.8
let hard=false
const keys=new Set()
const restart=document.getElementById('restart'), replay=document.getElementById('replay')
let flight, lastTime

function reset(state='flying') {
  if(document.activeElement instanceof HTMLButtonElement) document.activeElement.blur()
  flight={
    t:0, remaining:hard?42:48, state, pass:'ahead',
    station:0, sealed:0, cells:0, broken:0, objects:obstacles(), cooldown:0, shot:0,
    x:-2.9,y:5.2,z:0, vx:0,vy:0, speed:cruise,
    bank:.24, yaw:.048, pitch:0, burst:0, brake:0, impact:0, flash:0, notice:0
  }
  keys.clear()
  valve=valves[0]
  syncControls()
  lastTime=performance.now()
}
const pressed=(letter,arrow)=>Number(keys.has('Key'+letter)||keys.has('Arrow'+arrow))
const ease=(v,target,rate,dt)=>mix(v,target,1-Math.exp(-rate*dt))

function collide(f) {
  if(f.impact>0) return
  f.brake=2.1
  f.impact=.72
  f.burst=0
  f.speed=.27*cruise
  tone(108,35,.23)
}

function steer(f,dt) {
  const horizontal=pressed('D','Right')-pressed('A','Left')
  const vertical=pressed('W','Up')-pressed('S','Down')
  f.vx=ease(f.vx,horizontal*9,10,dt)
  f.vy=ease(f.vy,vertical*6,10,dt)
  f.x+=f.vx*dt
  f.y+=f.vy*dt
  f.bank=ease(f.bank,-.55*horizontal+.025*sin(f.t*2.2),f.t<1&&!horizontal?1.1:8,dt)
  f.pitch=ease(f.pitch,f.vy*.044,6,dt)
  f.yaw=ease(f.yaw,f.vx*.021,6,dt)
  if(Math.abs(f.x)>10) {
    const side=Math.sign(f.x)
    f.x=9.98*side
    f.vx=-5*side
    collide(f)
  }
  if(f.y>10.7) { f.y=10.7; f.vy=0 }
  const overVent=Math.hypot(f.x-valve.x,f.z-valve.z)<3.5
  const floor=overVent ? valve.minY : .84
  if(f.y<floor) {
    f.y=floor+.02
    f.vy=4.4
    collide(f)
  }
}

function alignment(f) {
  const radius=hard?2.8:valve.radius
  if(f.x<valve.x-radius) return 'left'
  if(f.x>valve.x+radius) return 'right'
  if(f.y>valve.maxY) return 'high'
  if(f.y<=valve.minY) return 'low'
  return 'ready'
}

function checkValve(f) {
  if(f.z>valve.z+12 && f.station<valves.length-1) {
    valve=valves[++f.station]
    f.pass='ahead'
  }
  if(f.pass!=='ahead') return
  const distance=valve.z-f.z
  if(distance< -1) {
    f.pass='missed'
    f.message='VALVE MISSED'
    f.notice=1.55
  } else if(distance<=valve.reach && alignment(f)==='ready' && !f.impact) {
    f.pass='sealed'
    f.sealed++
    f.message='SEALED   +3s   /   BURST'
    tone(360,1200,.35)
    f.remaining+=bonus
    f.burst=burstSeconds
    f.flash=.85
    f.brake=0
    f.notice=2.05
  }
}

function step(dt) {
  const f=flight
  if(f.state!=='flying') return
  f.t+=dt
  f.remaining-=dt
  for(const k of ['burst','impact','flash','notice','brake','cooldown','shot']) f[k]=Math.max(0,f[k]-dt)
  steer(f,dt)
  checkValve(f)
  interact(f)
  const boost=clamp(f.burst*2,0,1)
  const drag=clamp(f.brake/1.4,0,1)
  f.speed=cruise*(1+.8*boost-.73*drag)
  f.z+=dt*f.speed
  if(f.remaining<=.000001 || f.z>=gateZ-.000001) {
    f.state=f.remaining<=.000001?'meltdown':'clear'
    f.remaining=Math.max(f.remaining,0)
    settle(f)
  }
}

function track(f) {
  const boost=clamp((f.speed/cruise-1)/.8,0,1)*clamp((burstSeconds-f.burst)*3,0,1)
  const shake=Math.max(0,f.impact-.3)
  camera.x=f.x*.72+2.27+shake*.28*sin(f.t*69)
  camera.y=f.y*.85+5.77+shake*.25*cos(f.t*57)
  camera.z=f.z-10.4
  camera.cx=396
  camera.focal=415-41*boost
}

// Hand-drawn sky silhouettes behind the depth buffer.
function polygon(ctx,points,fill,stroke,line=2) {
  ctx.beginPath()
  points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y))
  ctx.closePath()
  ctx.fillStyle=fill
  ctx.fill()
  if(stroke) {ctx.lineWidth=line;ctx.strokeStyle=stroke;ctx.stroke()}
}
function background() {
  const g=sky.createLinearGradient(0,0,0,180)
  g.addColorStop(0,'#81b4ce')
  g.addColorStop(1,'#f9f4df')
  sky.fillStyle=g
  sky.fillRect(0,0,768,480)
  for(let i=0;i<14;i++) {
    const x=noise(i+3)*1000-170,y=18+noise(i+8)*106,w=48+noise(i+1)*160
    polygon(sky,[[x,y],[x+w*.22,y-4],[x+w*.39,y-15],[x+w*.63,y-16],
      [x+w*.7,y-6],[x+w,y],[x+w*.6,y+3]],'#ecf4f4a8')
  }
  for(let i=0;i<16;i++) {
    const x=i*54, y=94+noise(i+4)*45
    polygon(sky,[[x-27,195],[x+6,y],[x+37,y-6],[x+64,195]],'#b4b7b9')
  }
}

function path(points,color,w) {
  hud.beginPath()
  points.forEach(([x,y],i)=>i?hud.lineTo(x,y):hud.moveTo(x,y))
  hud.strokeStyle=color
  hud.lineWidth=w
  hud.stroke()
}
function glow(x,y,r,color) {
  const g=hud.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,color)
  g.addColorStop(1,'transparent')
  hud.fillStyle=g
  hud.fillRect(x-r,y-r,2*r,2*r)
}
function wake(f) {
  const boost=f.speed/cruise
  for(const s of [-1,1]) {
    const [x,y,r]=project(aircraftPoint(f,[s*1.01,.13,-1.83]))
    const len=(1.1+.09*sin(f.t*57+s))*boost
    const tip=project(aircraftPoint(f,[s*1.01,.11,-1.83-len*2.8]))
    const perp=Math.atan2(tip[1]-y,tip[0]-x)+PI/2
    glow(x,y,32,'#12faff')
    for(const [size,color] of [[1.3,'#00a8ff77'],[1,'#00eeff'],[.59,'#edffff']]) {
      const u=cos(perp)*r*.21*size,v=sin(perp)*r*.21*size
      polygon(hud,[[x+u,y+v],[x-u,y-v],[mix(x,tip[0],size),mix(y,tip[1],size)]],color)
    }
    const a=project(aircraftPoint(f,[s*3.49,.26,-1.65]))
    const b=project(aircraftPoint(f,[s*3.48,.25,-1.65-2.5*boost]))
    path([a,b],'#e4ffff9a',1.35)
  }
}
function speedLines(f) {
  const v=f.speed/cruise
  for(let i=1;i<65*v;i++) {
    const a=noise(i*2)*PI*2, t=(noise(i+3)+f.z*.056)%1
    const r=146+t*t*372
    const x=cos(a),y=sin(a)*.72
    const len=(26+t*116)*v
    polygon(hud,[[396+x*r,155+y*r],[396+x*(r+len),155+y*(r+len)],
      [396+x*(r+len)+y*2.6,155+y*(r+len)-x*2.6]],i%3?'#fbffffb3':'#18293d66')
  }
}

function flame(f,x,y,r) {
  glow(x,y-r*2,10*r,'#ff2200')
  for(let i=0;i<7;i++) {
    const u=x+(i-3)*.72*r,w=r*(.86+.3*cos(i))
    const h=r*(6-Math.abs(i-3)*1.45+sin(f.t*15+i)*.95)
    const k=sin(i+f.t*9)*r
    polygon(hud,[[u-w,y],[u-w*.8,y-h*.6],[u+k*.3,y-h*.5],[u+k,y-h],
      [u+w,y-h*.45],[u+w*.9,y]],'#ff2911','#b51115',.17*r)
    polygon(hud,[[u-w*.68,y],[u+k*.72,y-h*.7],[u+w*.62,y]],'#ff9800')
    polygon(hud,[[u-w*.5,y],[u+k*.4,y-h*.44],[u+w*.54,y]],'#fff784')
  }
  for(let i=1;i<=16;i++) {
    const t=(noise(i)+f.t*(.75+noise(i+4)))%1
    const u=x+(noise(i+5)-.5)*r*7, v=y-t*8*r
    path([[u,v],[u+r*.16,v-r*.45]],i%2?'#ff4a12':'#ffda40',.22*r)
  }
}

function lightning(a,b,strength,t) {
  const pts=[a]
  for(let i=1;i<21;i++) {
    const k=i/21, jitter=(noise(i*33+Math.floor(t*23))-.5)*strength
    pts.push([mix(a[0],b[0],k)+jitter,mix(a[1],b[1],k)+jitter*.8])
  }
  pts.push(b)
  path(pts,'#073754a0',strength*.36+2)
  path(pts,'#00faff',strength*.29+1)
  path(pts,'#f1ffff',strength*.12+.6)
}
const black='#101520', white='#fffbed', gold='#ffce13', cyan='#44fcff'
function type(text,x,y,size,color=white,align='center',outline=0,italic=false) {
  hud.save()
  hud.translate(x,y)
  if(italic) hud.transform(1,0,-.14,1,0,0)
  hud.font=size+'px Impact, "Arial Narrow", sans-serif'
  hud.textAlign=align
  hud.textBaseline='middle'
  if(outline) {hud.lineWidth=outline; hud.strokeStyle=black;hud.strokeText(text,0,0)}
  hud.fillStyle=color
  hud.fillText(text,0,0)
  hud.restore()
}
function plate(x,y,w,h,color=black,stroke=black) {
  polygon(hud,[[x+6,y],[x+w,y],[x+w-6,y+h],[x,y+h]],color,stroke,2)
}

function valveEffects(f) {
  if(f.z>valve.z+5 || valve.z-f.z>83) return
  const [x,y,r]=project([valve.x,1.94,valve.z])
  const origin=project(aircraftPoint(f,[1.7,.1,.42]))
  if(f.pass==='sealed') {
    const t=burstSeconds-f.burst
    if(t>.52) return
    hud.save()
    hud.globalAlpha=clamp(1.5-3*t,0,1)
    for(const s of [-1,1]) {
      const tip=project(aircraftPoint(f,[s*3.24,.03,-1]))
      lightning(tip,[x,y-20],18,f.t)
    }
    for(let i=0;i<22;i++) {
      const a=i*PI/11, d=(.3+noise(i))*(24+t*215)
      path([[x+d*cos(a),y-20+.75*d*sin(a)],[x+d*1.3*cos(a),y-20+d*sin(a)]],i%2?cyan:white,2.5)
    }
    glow(x,y-20,44,'#6cffff')
    hud.restore()
    return
  }
  if(f.pass!=='ahead' || y>420 || x>750) return
  flame(f,x,y,clamp(r,8,13))
  const size=clamp(r*3.5,26,65)
  lightning(origin,[x,y],7,f.t)
  for(const side of [-1,1]) {
    const u=x+side*size
    const pts=[[u-side*8,y-10],[u,y-10],[u+side*4,y],[u,y+10],[u-side*8,y+10]]
    path(pts,black,5)
    path(pts,cyan,2.8)
  }
  const tx=clamp(x+size+38,492,629), ty=clamp(y+24,216,290)
  const high=clamp(y-78,102,ty-74)
  path([[x+size+4,y],[tx-9,ty],[tx+8,ty]],black,5)
  path([[x+size+4,y],[tx-9,ty],[tx+8,ty]],cyan,2.5)
  plate(tx,ty-13,117,26,cyan)
  type('↓  SKIM  +3s',tx+58,ty+1,17,black)
  const cues={left:'STEER  →',right:'←  STEER',high:'DIVE  ↓',low:'CLIMB  ↑',ready:'ON TARGET'}
  const cue=alignment(f)
  plate(tx+14,ty+14,84,20)
  type(cues[cue],tx+56,ty+25,14,cue==='ready'?cyan:white)
  plate(tx,high-12,117,24)
  type('↑  HIGH  SAFE',tx+58,high+1,16,white)
  const leader=[[tx-6,high],[tx-24,high],[Math.min(x+size,tx-42),high+19]]
  path(leader,black,4)
  path(leader,white,2)
}
function readouts(f) {
  type('SKIM',18,33,32,white,'left',6,true)
  type('& SEAL',86,33,32,gold,'left',6,true)
  plate(313,-5,142,70)
  for(let s of [-1,1]) for(let i=0;i<3;i++) {
    const x=384+s*(76+i*8)
    polygon(hud,[[x,0],[x+6*s,0],[x-1*s,18],[x-7*s,18]],gold,black,1.7)
  }
  type('M E L T D O W N',384,14,13,gold)
  type(f.remaining.toFixed(2),384,43,39,f.remaining<4?'#ff503d':white)
  instruments(f)
  const [gx,gy]=project([0,21,gateZ])
  if(gy>89 && !f.impact && !f.notice && !f.burst && (f.z<35 || gateZ-f.z<160)) {
    type('FINAL GATE',gx,gy-14,13,white,'center',3)
    path([[gx-5,gy-6],[gx,gy-2],[gx+5,gy-6]],black,2)
  }
  const color=f.burst?cyan:f.brake?'#ff6645':gold
  hud.save()
  if(touchMode) hud.translate(164,0)
  type(String(Math.round(f.speed*14.4)),20,445,43,color,'left',6,true)
  type('KM/H',101,453,17,white,'left',4,true)
  for(let i=0;i<3;i++) {
    const x=104+i*11
    polygon(hud,[[x,426],[x+7,426],[x+11,433],[x+5,440],[x-2,440],[x+4,433]],color,black,1.6)
  }
  hud.restore()
  const key=(text,x)=>{
    hud.fillStyle=black
    hud.fillRect(x,436,23,25)
    hud.strokeStyle=white
    hud.lineWidth=1.5
    hud.strokeRect(x+1,437,21,23)
    type(text,x+11,450,16)
  }
  if(!touchMode && f.state==='flying') {
  key('A',494); key('D',520); key('W',605); key('S',631)
  type('STEER',550,450,15,white,'left',3)
  type('CLIMB / DIVE',662,450,15,white,'left',3)
  }
  if(f.impact||f.notice||f.burst) {
    const msg=f.impact?'IMPACT   /   SLOW':f.notice?f.message:'BURST'
    type(msg,384,93,23,f.impact?'#ff7554':f.burst?cyan:white,'center',5,true)
  }
}
function result(f) {
  if(f.state==='ready') return launchPanel()
  const clear=f.state==='clear'
  const paused=f.state==='paused'
  hud.fillStyle='#0c122774'
  hud.fillRect(0,0,width,height)
  type(paused?'PAUSED':clear?'GATE CLEAR':'MELTDOWN',384,160,58,paused?white:clear?gold:'#ff593c','center',9,true)
  type(mode()+'   /   '+f.t.toFixed(2)+'s   /   '+f.remaining.toFixed(2)+'s LEFT',384,209,21,white,'center',4)
  type(f.sealed+'/6 SEALED     '+f.cells+' CELLS     '+f.broken+' BREACHED',384,238,18,cyan,'center',4)
  type(bestLabel(),384,264,16,gold,'center',3)
  plate(294,286,180,42,gold)
  type(paused?'RESUME':'↻   FLY AGAIN',384,308,23,black)
  plate(294,343,180,32)
  type('SELECT DIFFICULTY',384,360,16)
}

function render() {
  const f=flight
  track(f)
  startView()
  for(const block of course) if(block.z>camera.z-9 && block.z<camera.z+250) block.m.draw()
  gl.uniform1f(haze,.25)
  finish.draw()
  if(f.z<valve.z+12) vent(moving,f.pass==='sealed')
  machinery(moving,f)
  aircraft(moving,shade,f)
  shade.upload(true)
  shade.drawShadow()
  moving.upload(true)
  moving.draw()
  speedLines(f)
  valveEffects(f)
  wake(f)
  effects(f)
  const heat=Math.max(f.impact,f.y<1.6?.35:0)
  if(heat || f.flash) {
    const tint=hud.createRadialGradient(384,240,156,384,240,421)
    tint.addColorStop(0,'transparent')
    tint.addColorStop(1,f.flash&&!heat?'#00ffff':'#ff4200')
    hud.globalAlpha=heat||f.flash
    hud.fillStyle=tint
    hud.fillRect(0,0,768,480)
    hud.globalAlpha=1
  }
  readouts(f)
  if(f.state!=='flying') result(f)
}
function frame(now) {
  let elapsed=clamp((now-lastTime)/1000,0,.2)
  lastTime=now
  if(flight.state==='flying') {
    while(elapsed>0) {
      const dt=Math.min(elapsed,1/120)
      step(dt)
      elapsed-=dt
    }
    render()
  } else if(flight.state==='ready') {
    flight.t+=elapsed
    flight.bank=.22+.035*sin(flight.t*2)
    render()
  }
  requestAnimationFrame(frame)
}
background()
