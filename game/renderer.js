// Course coordinates have positive Z down the trench and positive Y up.
// Static scenery and moving meshes share one flat-colour shader. Outline
// segments expand in screen space so the ink stays crisp on nearby faces.
const width = 768, height = 480, scale = 2
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const mix = (a, b, k) => a + (b - a) * k
const {sin, cos, PI} = Math
const ink = 0x101522
const camera = {x:0, y:0, z:0, focal:415, cx:396, pitch:0.215}
const canvas = id => {
  const c = document.getElementById(id)
  c.width = width * scale
  c.height = height * scale
  return c
}
function layer(id) {
  const ctx = canvas(id).getContext('2d')
  ctx.scale(scale, scale)
  return ctx
}
const sky = layer('sky'), hud = layer('overlay')
const gl = canvas('world').getContext('webgl', {alpha:true, antialias:true})
if (!gl) {
  document.querySelector('main').textContent = 'Enable WebGL in your browser to fly.'
  document.querySelector('main').style.color = 'white'
  throw Error('WebGL unavailable')
}

function project([x,y,z]) {
  const c = camera, s = sin(c.pitch), k = cos(c.pitch)
  const depth = (z-c.z)*k - (y-c.y)*s
  const size = c.focal / Math.max(0.1, depth)
  return [c.cx + (x-c.x)*size, 240 - ((y-c.y)*k + (z-c.z)*s)*size, size]
}

const program = gl.createProgram()
function shader(type, src) {
  const sh = gl.createShader(type)
  gl.shaderSource(sh, src)
  gl.compileShader(sh)
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh))
  gl.attachShader(program, sh)
}
shader(gl.VERTEX_SHADER, `
  attribute vec3 pos, end, tint;
  attribute float edge;
  uniform vec3 eye;
  uniform vec4 lens;
  uniform float haze;
  varying vec3 paint;
  vec3 view(vec3 p) {
    p -= eye;
    return vec3(p.x, p.y*lens.w+p.z*lens.z, p.z*lens.w-p.y*lens.z);
  }
  void main() {
    vec3 p = view(pos);
    vec2 xy = p.xy*lens.x;
    if (edge != 0.) {
      vec3 q = view(end);
      vec2 d = q.xy*p.z-p.xy*q.z;
      vec2 dir = d / max(length(d), 0.00001);
      float r = min(1.55*p.z, abs(edge)*lens.x);
      xy += (vec2(-dir.y,dir.x)*sign(edge) - dir*.52)*r;
    }
    float bias = edge==0. ? 0. : .00008;
    gl_Position = vec4((xy.x+lens.y*p.z)/384.,xy.y/240.,1.00035*p.z-.36-bias*p.z,p.z);
    paint = mix(tint,vec3(.78,.84,.86),smoothstep(20.,270.,p.z)*haze);
  }`)
shader(gl.FRAGMENT_SHADER, `
  precision mediump float;
  varying vec3 paint;
  void main() { gl_FragColor=vec4(paint,1.); }`)
gl.linkProgram(program)
if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
gl.useProgram(program)
gl.enable(gl.DEPTH_TEST)
gl.depthFunc(gl.LEQUAL)
const eye = gl.getUniformLocation(program, 'eye'), lens = gl.getUniformLocation(program, 'lens')
const haze = gl.getUniformLocation(program, 'haze')
const layout = ['pos','end','tint','edge'].map(name => gl.getAttribLocation(program,name))

class Mesh {
  constructor() {
    this.data = []
    this.buffer = gl.createBuffer()
  }
  vertex(p, color, other=p, edge=0) {
    this.data.push(...p,...other,(color>>16)/255,((color>>8)&255)/255,(color&255)/255, edge)
  }
  line(a,b,color=ink,r=.035) {
    this.vertex(a,color,b,r)
    this.vertex(a,color,b,-r)
    this.vertex(b,color,a,-r)
    this.vertex(b,color,a,-r)
    this.vertex(a,color,b,-r)
    this.vertex(b,color,a,r)
  }
  face(points, color, rim=0) {
    for (let i=2; i<points.length; i++) {
      this.vertex(points[0],color)
      this.vertex(points[i-1],color)
      this.vertex(points[i],color)
    }
    if (rim) points.forEach((p,i) => this.line(p,points[(i+1)%points.length],ink,rim))
  }
  // Boxes take a centre, full dimensions, and front, top and side colours.
  box(x,y,z,w,h,d,front,top=front,side=front,rim=0) {
    const p = (i,j,k) => [x+i*w/2,y+j*h/2,z+k*d/2]
    const a=p(-1,-1,-1), b=p(1,-1,-1), c=p(1,1,-1), e=p(-1,1,-1)
    const f=p(-1,-1,1), g=p(1,-1,1), l=p(1,1,1), t=p(-1,1,1)
    this.face([a,b,c,e],front,rim)
    this.face([e,c,l,t],top,rim)
    this.face([a,e,t,f],side,rim)
    this.face([b,c,l,g],side,rim)
    this.face([a,b,g,f],side)
    this.face([f,g,l,t],side)
  }
  upload(dynamic=false) {
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer)
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(this.data),dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW)
    this.count = this.data.length/10
    this.data.length=0
  }
  draw() {
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer)
    layout.forEach((attr,i)=>{
      gl.enableVertexAttribArray(attr)
      gl.vertexAttribPointer(attr,i===3?1:3,gl.FLOAT,false,40,i*12)
    })
    gl.drawArrays(gl.TRIANGLES,0,this.count)
  }
  drawShadow() {
    gl.enable(gl.BLEND)
    gl.blendColor(0,0,0,.57)
    gl.blendFunc(gl.CONSTANT_ALPHA,gl.ONE_MINUS_CONSTANT_ALPHA)
    gl.depthFunc(gl.LESS)
    this.draw()
    gl.depthFunc(gl.LEQUAL)
    gl.disable(gl.BLEND)
  }
}

function startView() {
  const c = camera
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
  gl.uniform3f(eye,c.x,c.y,c.z)
  gl.uniform1f(haze,.66)
  gl.uniform4f(lens,c.focal,c.cx-384,sin(c.pitch),cos(c.pitch))
  hud.clearRect(0,0,width,height)
}
