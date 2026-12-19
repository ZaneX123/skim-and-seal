// Scenery in course units. The gate spans the entire flyable width.
const gateZ = 769
const valves = [4.6,-6,5,-4,6,-5].map((x,i)=>({
  x,z:65+i*117,radius:3.8,minY:2.42,maxY:4.6,reach:8
}))
let valve=valves[0]
const dark=0x242e40, steel=0x475569, silver=0x84929c, light=0xc5d2d2
const yellow=0xffc600, orange=0xff781c, ice=0x5dffff
const noise = n => Math.abs(sin(n*37.73)*8573.3)%1

function deck(m,x,z,w,d,color,y=.02) {
  m.face([[x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2]],color)
}

function floorSection(m,z) {
  deck(m,0,z,22,12,0x151e28,0)
  for (let i=-2; i<=2; i++) {
    const x=i*2.92
    for (let j of [-3,3]) {
      const u=z+j
      deck(m,x,u,2.87,5.92,noise(i+u)>.5?0x596675:0x525f70)
      deck(m,x-1.37,u,.07,5.83,0x87949f,.03)
      deck(m,x,u-2.84,2.77,.08,silver,.03)
      for (const s of [-1,1]) deck(m,x+s*1.14,u+2.5,.13,.25,dark,.031)
    }
  }
  for (const side of [-1,1]) {
    const paint = (x,u,w,d,c,y=.05) => deck(m,side*x,z+u,w,d,c,y)
    paint(6.75,0,.15,12,yellow)
    paint(6.45,0,.05,12,yellow)
    paint(2.95,0,.3,7,0xe9ede3)
    paint(5.2,1,.78,3.6,dark)
    for(let j=0;j<9;j++) paint(5.2,j*.39-.5,.75,.13,steel,.065)
    paint(7.95,0,1.08,12,0xfa3611)
    paint(7.85,0,.59,12,orange,.07)
    paint(7.7,1,.19,8,0xffec76,.08)
    m.box(side*7.45,.1,z,.34,.35,12,dark,light,steel)
    m.box(side*9.7,.24,z,2.4,.62,12,ink,steel,dark)
    paint(8.7,0,.14,12,light,.57)
    for(let j=-5;j<6;j+=1.5) {
      m.face([[9*side,.56,z+j],[10.6*side,.56,z+j+.7],[10.6*side,.56,z+j+1.5],[9*side,.56,z+j+.8]],yellow)
    }
    m.box(side*8.1,.44,z,2,.3,.55,dark,silver,steel,.04)
    for (let j of [-4,0,4]) {
      paint(1.55,j,.12,1.15,0x99acb7)
      paint(1.31,j,.12,1.15,0x99acb7)
    }
  }
}

function wall(m,s,z,n) {
  const box=(x,y,u,w,h,d,...colors)=>m.box(s*x,y,z+u,w,h,d,...colors)
  box(12,3,0,2,6,12,steel,silver,dark)
  box(11,2.6,0,.5,3.4,11.7,dark,light,steel,.043)
  box(10.7,1.2,0,.24,.45,12,ink,silver,dark)
  box(10.5,1.3,0,.2,.16,10,orange,yellow,orange)
  box(10.6,3.9,0,.46,.54,12,dark,light,silver,.03)
  box(10.8,5.15,0,.6,.58,12,ink,0xffab41,0xb63a20,.04)
  box(10.9,5.85,0,.5,.38,12,dark,light,silver)
  for(let j of [-4,2]) {
    box(10.45,3.2,j,1.27,6.4,.76,steel,silver,dark,.05)
    box(10.4,2.5,j,1.55,1.6,.89,ink,silver,steel,.04)
    box(10.4,5.05,j,1.51,.5,.9,yellow,orange,yellow)
    box(10.1,2.55,j-.48,1,.72,.14,yellow)
    box(10.1,2.55,j-.56,.44,.72,.1,ink)
    box(9.64,1.8,j-1,.15,.2,1.85,light,light,0xfff3cb)
    box(11,6.64,j,.1,1.28,.15,dark)
  }
  box(11,7.2,0,.12,.12,12,dark)
  box(11,6.7,0,.1,.1,12,dark)
  // Layered basalt and sandstone, cut into irregular faces.
  const h=11+noise(5*n+s)*10
  const strata=[5,8,h*.45+5,h-.95,h]
  const cols=[0x89372b,0xce5226,0xf47a32,0xffaf52]
  function ridge(i,j) {
    const off=noise(j+n*7+s*56)*2.6
    return [s*(13.5+off+i*.38),strata[i]+off*.54,z-7+j*3.6]
  }
  for(let j=0;j<4;j++) {
    for(let i=0;i<4;i++) {
      const shade = [0x672e2a,0x983a27,0xbc4624,0xec7028]
      m.face([ridge(i,j),ridge(i+1,j),ridge(i+1,j+1),ridge(i,j+1)],
        noise(n+j*s)>.47?cols[i]:shade[i],i===3?.055:0)
    }
    const a=ridge(4,j), b=ridge(4,j+1)
    m.face([a,b,[s*29,h,b[2]],[s*29,h,a[2]]],0xffc062)
  }
  box(21,h/2,0,6,h,13,0xc64723,0xffbd64,0xec6728,.055)
  if ((n+s*2)%5===0) {
    // Heat exchangers and tall painted chimneys.
    box(13.7,8,0,4,5,6,steel,silver,dark,.08)
    for(let j of [-1.4,1.4]) {
      const t=22+noise(n+j)*10
      box(13,t/2,j,1.6,t,1.65,light,silver,steel,.06)
      for(let i=0;i<3;i++) box(13,t-i*3,j,1.7,1.35,1.73,0xf54d21,orange,0xad3221)
      box(13,t+1,j,2,.6,2,dark,silver,ink,.06)
      box(13,t-6,j,2.4,.4,2.33,dark)
    }
  } else if (n%3===0) {
    box(12.2,9,-2,1,6,1,steel,silver,dark,.05)
    box(11,12,-2,4,.45,.8,dark,silver,dark,.06)
    box(9.5,11.64,-2,1.1,.38,.6,0xfff9b9)
    m.line([s*12,9,z-2],[s*10,12,z-2],ink,.12)
  }
}

function gate(m) {
  for (let s of [-1,1]) {
    m.box(s*14,10,gateZ,6,20,4,steel,light,dark,.14)
    m.box(s*10.76,8,gateZ-2.2,1,16,.5,ice,light,ice,.06)
    m.box(s*14,10,gateZ-2.5,3,17,.9,ink,steel,dark,.09)
    for(let i=0;i<6;i++) m.box(s*14,2+i*3,gateZ-3,2.1,1.25,.2,yellow)
    m.box(s*14,21,gateZ,2,2,2,orange,yellow,orange,.1)
  }
  m.box(0,17.7,gateZ,29,5.4,4,dark,light,steel,.1)
  m.box(0,15.2,gateZ-2,22,.53,.4,ice)
  for(let i=-7;i<=7;i++) {
    m.box(i*1.43,18+(i%2===0?.715:-.715),gateZ-2.1,1.43,1.43,.1,0xf4f8e9)
  }
  deck(m,0,gateZ,22,1.5,ice,.1)
}

// End wall behind the finish keeps the horizon closed during gate approach.
function bulkhead(m) {
  m.box(0,17,274,56,34,2,dark,light,steel,.1)
  for(let s of [-1,1]) {
    m.box(8*s,9,272,15.8,18,1,steel,silver,dark,.12)
    for(let i=0;i<6;i++) m.box(6*s,1+i*3,271.4,11,2.7,.4,silver,light,dark,.08)
    m.box(10*s,10,270,2,20,2,dark,light,steel,.1)
    m.box(10*s,10,268.9,.4,17,.3,ice)
    m.box(17*s,18,271,6,36,3,steel,silver,dark,.2)
  }
  m.box(0,19,270,23,2,2,yellow,light,steel,.14)
  for(let i=-6;i<=6;i++) m.box(i*1.6,24,272,.9,4,2,ink,steel,silver,.1)
}

function widen(m,offset=0) {
  for(let i=0;i<m.data.length;i+=10) {
    m.data[i]*=1.25
    m.data[i+3]*=1.25
    m.data[i+2]+=offset
    m.data[i+5]+=offset
  }
}
function buildTrench() {
  const chunks=[]
  for(let n=0;n<69;n++) {
    const m=new Mesh(), z=n*12
    floorSection(m,z)
    for(let s of [-1,1]) wall(m,s,z,n)
    widen(m)
    if(n===68) {
      const end=new Mesh()
      bulkhead(end)
      widen(end,gateZ-231)
      m.data.push(...end.data)
    }
    m.upload()
    chunks.push({m,z})
  }
  return chunks
}

// Octagonal emergency vent with a hot, raised centre.
function vent(m,sealed) {
  const {x,z}=valve
  const ring=(r,y,i)=>[x+sin(i*PI/6)*r,y,z+cos(i*PI/6)*r]
  for(let i=0;i<12;i++) {
    for (let [r,y,t,h,c] of [[3.8,.1,3.5,.8,dark],[3.5,.8,2.85,.82,i%2?yellow:ink],
      [2.85,.82,2.66,1.52,sealed?0x008caa:0xd80d19],[2.66,1.52,2.17,1.52,sealed?ice:0xff4831],
      [2.17,1.52,1.72,1.94,dark],[1.72,1.94,0,1.94,sealed?ice:0xffc31a]]) {
      m.face([ring(r,y,i),ring(r,y,i+1),ring(t,h,i+1),ring(t,h,i)],c,.024)
    }
  }
}

// Jet coordinates are local to its centre of mass.
function aircraftPoint(f,[x,y,z]) {
  x*=.82; y*=.82; z*=.82
  const a = x*cos(f.bank)-y*sin(f.bank)
  const b = x*sin(f.bank)+y*cos(f.bank)
  return [f.x+a+z*f.yaw, f.y+b+z*f.pitch, f.z+z-a*f.yaw-b*f.pitch]
}

function aircraft(m,shade,f) {
  const p = v=>aircraftPoint(f,v)
  const panel = (pts,c,r=.026)=>m.face(pts.map(p),c,r)
  const shadow = pts => shade.face(pts.map(([x,y,z])=>{
    const v=aircraftPoint(f,[x,y,z])
    return [v[0]+.34*v[1],.11,v[2]+.42*v[1]]
  }),0x04091b)
  const shell = (sections,colors) => {
    for (let j=1;j<sections.length;j++) {
      const a=sections[j-1], b=sections[j]
      a.forEach((v,i)=>{
        const k=(i+1)%a.length
        panel([v,a[k],b[k],b[i]],colors[i%colors.length],.018)
      })
    }
  }
  shadow([[-.66,0,-1.8],[.66,0,-1.8],[.64,0,1.5],[0,0,3.4],[-.64,0,1.5]])
  for(const s of [-1,1]) {
    const wing=[[.35,0,1.85],[3.42,-.11,-.97],[3.52,-.1,-1.59],[.44,0,-1.1]].map(([x,y,z])=>[x*s,y,z])
    shadow(wing)
    panel(wing,yellow,.05)
    const paint=(points,c,r=.016)=>panel(points.map(([x,y,z])=>[x*s,y,z]),c,r)
    paint([[.54,-.03,-1.11],[3.52,-.11,-1.59],[3.47,-.23,-1.56],[.51,-.2,-1.1]],orange,.04)
    paint([[2.38,-.035,-.06],[2.9,-.06,-.52],[3.1,-.06,-1.51],[2.55,-.04,-1.4]],ink)
    paint([[2.1,-.02,.2],[2.25,-.02,.05],[2.42,-.045,-1.36],[2.26,-.035,-1.32]],0xfffae5,0)
    paint([[1.04,.04,-.58],[1.98,-.02,-.88],[2.12,-.01,-1.32],[1.08,.02,-1.16]],0xf19508)
    paint([[3.25,-.065,-.85],[3.38,.25,-1.04],[3.57,.28,-1.69],[3.46,-.1,-1.58]],yellow,.035)
    // Twin outboard turbines with faceted cowls and layered nozzle lips.
    function cross(z,r) {
      return Array.from({length:8},(_,i)=>[s*(1.01+r*sin((i+.5)*PI/4)),.13+r*cos((i+.5)*PI/4),z])
    }
    shell([cross(1.22,.24),cross(.39,.46),cross(-1.19,.48),cross(-1.63,.39)],
      [yellow,0xe48108,dark,ink,ink,steel,yellow,0xffec70])
    for(const [z,r,c] of [[-1.65,.45,dark],[-1.74,.375,silver],[-1.78,.31,ink],[-1.8,.245,ice],[-1.815,.17,0xf6ffff]]) panel(cross(z,r),c,.024)
    for(let j=0;j<3;j++) {
      const z=-.25+j*.21
      paint([[.85,.589,z],[1.18,.589,z],[1.18,.595,z+.09],[.85,.595,z+.09]],ink,.008)
    }
    paint([[.66,.3,-.4],[1.22,1.46,-1.18],[1.38,1.5,-1.75],[.85,.28,-1.47]],yellow,.038)
    paint([[1.04,1.04,-.91],[1.22,1.46,-1.18],[1.38,1.5,-1.75],[1.21,1.06,-1.65]],ink,.015)
    paint([[1.19,1.34,-1.1],[1.23,1.46,-1.18],[1.38,1.5,-1.75],[1.35,1.36,-1.74]],0xfff9cd,0)
  }
  const body=(z,w,y)=>[[-w*.6,y,z],[w*.6,y,z],[w,.01,z],[w*.56,-.39,z],[-w*.56,-.39,z],[-w,.01,z]]
  const tail=body(-1.93,.46,.25)
  shell([tail,body(-.92,.77,.57),body(.86,.72,.58),body(2.23,.46,.36),body(3.55,.03,0)],
    [yellow,orange,dark,ink,steel,0xffe15a])
  panel(tail,dark,.04)
  panel([[-.27,.12,-1.96],[.27,.12,-1.96],[.22,-.04,-1.96],[-.22,-.04,-1.96]],orange)
  const glass=(z,w,y)=>[[-w,.5,z],[-w*.68,y,z],[w*.68,y,z],[w,.5,z]]
  const back=glass(-.36,.43,.78)
  shell([back,glass(.46,.51,1.02),glass(1.45,.36,.79),glass(2.12,.14,.45)],
    [0x36d5f5,0x1f658c,0x102c49,ink])
  panel(back,0x132b41,.033)
  panel([[-.27,.875,-.1],[-.21,1.044,.48],[.26,1.044,.48],[.29,.974,.2]],0x91f4ff,0)
  panel([[-.1,.42,-1.48],[.1,.42,-1.48],[.14,.6,-.52],[-.14,.6,-.52]],ink,.01)
}
