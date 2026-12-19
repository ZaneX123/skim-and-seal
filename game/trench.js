// Each bay has an exit hazard and an optional fast line to the next valve.
function obstacles() {
  const list=[]
  function place(kind,x,y,z,w,h) {
    list.push({kind,x,y,z,w,h,spent:false})
  }
  for(let i=0;i<6;i++) {
    const {x,z}=valves[i]
    const side=Math.sign(x)
    place('beam',0,8+(i%2),z+31,13,1.1)
    if(i>0) place('steam',8*side,4,z+44,2,4)
    if(i>=2) place('fan',side*4.8,5.2,z+78,5,5)
    if(i===1 || i>=3) place('crack',-side*5,3.4,z+58,4,3.4)
    if(i!==2) place('cell',-side*6,3.2,z+70,1.85,1.65)
    if(i>=4) place('beam',0,6.8,z+89,13,.78)
  }
  return list
}
const rotorAngle=(o,f)=>o.z+f.t*(hard?2.75:1.75)
function inBlade(o,f) {
  const dx=f.x-o.x,dy=f.y-o.y
  const r=Math.hypot(dx,dy)
  const a=Math.atan2(dy,dx)-rotorAngle(o,f)
  return r<5.5 && (r<1.45 || Math.min(Math.abs(sin(a)),Math.abs(cos(a)))*r<1.12)
}
function sight(o,f) {
  return Math.abs(o.x-f.x)<o.w && Math.abs(o.y-f.y)<o.h
}
function fire(f) {
  if(f.cooldown>0||f.state!=='flying') return
  f.cooldown=.38
  f.shot=.16
  const hit=f.objects.find(o=>o.kind==='crack'&&!o.spent&&o.z>f.z&&o.z-f.z<52&&sight(o,f))
  f.aim=hit?[hit.x,hit.y,hit.z]:[f.x,f.y,f.z+52]
  if(hit) {
    hit.spent=true
    hit.shatter=f.t
    f.broken++
  }
  tone(hit?230:620,65,.14)
}
function interact(f) {
  if(keys.has('Space')) fire(f)
  for(const o of f.objects) {
    if(o.spent||Math.abs(o.z-f.z)>1.2) continue
    if(o.kind==='fan'?!inBlade(o,f):!sight(o,f)) continue
    if(o.kind==='cell') {
      o.spent=true
      f.cells++
      f.burst=Math.max(f.burst,1.25)
      f.message='ENERGY CELL  /  BURST'
      f.notice=1.15
      tone(600,1300,.24)
    } else if(!o.hit) {
      o.hit=true
      collide(f)
    }
  }
}

function rotor(m,o,f) {
  const {x,y,z}=o
  const point=(a,r,d=0)=>[x+cos(a)*r,y+sin(a)*r,z+d]
  for(let i=0;i<24;i++) {
    const a=i*PI/12,b=a+PI/12
    m.face([point(a,5),point(b,5),point(b,5.45),point(a,5.45)],i%2?yellow:ink,.03)
    m.face([point(a,5,1),point(b,5,1),point(b,5),point(a,5)],steel)
  }
  for(let i=0;i<4;i++) {
    const a=rotorAngle(o,f)+i*PI/2
    const blade=(r,w)=>[x+r*cos(a)-w*sin(a),y+r*sin(a)+w*cos(a),z+.18]
    m.face([blade(.5,-.26),blade(4.84,-.95),blade(4.8,.6),blade(.5,.35)],0xef5027,.075)
    m.face([blade(3.65,-.73),blade(4.15,-.81),blade(4.15,.5),blade(3.65,.49)],whitePaint,.03)
  }
  m.box(x,y,z,.99,1,1.2,yellow,orange,steel,.05)
}
const whitePaint=0xfff4d8
function machinery(m,f) {
  for(const o of f.objects) {
    const {kind,x,y,z,w,h}=o
    if(z-f.z>142||z<f.z-1.3||o.spent) continue
    if(kind==='beam') {
      m.box(0,y,z,27,h*2,1.6,dark,silver,steel,.065)
      for(let s of [-1,1]) {
        m.box(12*s,6,z,1.4,12,2,steel,silver,dark,.06)
        for(let j=0;j<8;j++) {
          const u=j*1.6*s
          m.face([[u,y-.53,z-.82],[u+s*.87,y-.53,z-.82],
            [u+s*1.47,y+.53,z-.82],[u+s*.6,y+.53,z-.82]],yellow)
        }
        m.box(9*s,y-.8,z-.92,3,.22,.3,0xff381c)
      }
    }
    if(kind==='crack') {
      m.box(x,y,z,w*2,h*2,.8,0xc5492a,orange,dark,.09)
      for(let i of [-1,1]) {
        m.box(x+w*i,y,z,.37,2*h,.97,ink)
        m.box(x,y+h*i,z,2*w,.38,.97,ink)
        m.line([x-3*i,y-3,z-.5],[x+.7*i,y,z-.5],ink,.2)
        m.line([x+.7*i,y,z-.5],[x+i*2,y+3,z-.5],whitePaint,.13)
      }
    }
    if(kind==='steam') m.box(x,.42,z,4.4,.9,4,dark,silver,ink,.05)
    if(kind==='fan') rotor(m,o,f)
    if(kind==='cell') {
      const a=f.t*3
      const rim=i=>[x+1.14*sin(a+i*PI/2),y,z+1.14*cos(a+i*PI/2)]
      for(let j=0;j<4;j++) for(const s of [-1,1])
        m.face([rim(j),rim(j+1),[x,y+1.63*s,z]],s>0?ice:0x00bbed,.048)
    }
  }
}

function effects(f) {
  if(f.shot) for(const s of [-1,1]) {
    const line=[project(aircraftPoint(f,[2.8*s,0,-.67])),project(f.aim)]
    path(line,'#ff6421',5)
    path(line,white,2)
  }
  for(const o of f.objects) {
    const dz=o.z-f.z
    if(dz<1||dz>69) continue
    const [x,y,r]=project([o.x,o.y,o.z])
    if(o.shatter && f.t-o.shatter<.48) {
      for(let i=0;i<25;i++) {
        const d=(f.t-o.shatter)*r*(9+noise(i)*14)
        path([[x+d*cos(i),y+d*sin(i)],[x+1.2*d*cos(i),y+1.2*d*sin(i)]],i%2?gold:white,4)
      }
    }
    if(o.spent) continue
    if(o.kind==='steam') {
      for(let i=0;i<22;i++) {
        const t=(i/22+f.t*.92)%1
        hud.fillStyle=t<.22?'#ffb657bc':'#e9f8ffba'
        hud.beginPath()
        hud.arc(x+sin(i*72)*r*t,y+r*(3-7*t),r*(.48+t*1.37),0,2*PI)
        hud.fill()
      }
    }
    if(o.kind==='crack') type(sight(o,f)&&dz<52?'FIRE!':'CRACKED',x,y,18,white,'center',5)
    if(o.kind==='cell') glow(x,y,2.5*r,'#00ffff9c')
  }
}
