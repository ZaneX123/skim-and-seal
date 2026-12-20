// The layout is immutable across flights. Each fixture owns its fixed GPU
// geometry. Only the fan blades and crystals go through the moving mesh.
const cannon = { range: 52, reload: .38, trail: .16 }
const paintMark = 0xfff4d8

class Fixture {
  constructor(kind, center, halfWidth, halfHeight) {
    this.kind = kind
    this.center = center
    this.x = center[0]
    this.y = center[1]
    this.z = center[2]
    this.bounds = [halfWidth, halfHeight]
  }
  build() {
    if (!this.fixed) return
    this.model = new Mesh()
    this.fixed(this.model)
    this.model.upload()
  }
  contains(ship) {
    const [across, above] = this.bounds
    return Math.abs(ship.x - this.x) < across && Math.abs(ship.y - this.y) < above
  }
  contact(ship, run) {
    if (run.hit) return
    run.hit = true
    collide(ship)
  }
}

class Gantry extends Fixture {
  constructor(z, height, thickness) {
    super('beam', [0, height, z], 13, thickness / 2)
  }
  fixed(mesh) {
    const {y, z} = this
    mesh.box(...this.center, 27, this.bounds[1] * 2, 1.6, dark, silver, steel, .065)
    const stripe = [[0,-.53], [.87,-.53], [1.47,.53], [.6,.53]]
    for (const side of [-1, 1]) {
      mesh.box(12 * side, 6, z, 1.4, 12, 2, steel, silver, dark, .06)
      for (let column = 0; column < 8; column++) {
        mesh.face(stripe.map(([dx,dy]) => [side * (column * 1.6 + dx), y + dy, z - .82]), yellow)
      }
      mesh.box(9 * side, y - .8, z - .92, 3, .22, .3, 0xff381c)
    }
  }
}

class PressureJet extends Fixture {
  constructor(x, z) {
    super('steam', [x, 4, z], 2, 4)
  }
  fixed(mesh) {
    mesh.box(this.x, .42, this.z, 4.4, .9, 4, dark, silver, ink, .05)
  }
  overlay([u,v,scale], ship) {
    for (let puff = 0; puff < 22; puff++) {
      const age = (puff / 22 + ship.t * .92) % 1
      const drift = sin(puff * 72) * scale * age
      const size = scale * (.48 + age * 1.37)
      hud.beginPath()
      hud.arc(u + drift, v + scale * (3 - 7 * age), size, 0, 2 * PI)
      hud.fillStyle = age < .22 ? '#ffb657bc' : '#e9f8ffba'
      hud.fill()
    }
  }
}

class FracturedWall extends Fixture {
  constructor(x, z) {
    super('crack', [x, 3.4, z], 4, 3.4)
  }
  targetable(ship) {
    const depth = this.z - ship.z
    return depth > 0 && depth < cannon.range && this.contains(ship)
  }
  fixed(mesh) {
    const [w,h] = this.bounds
    const {x,y,z} = this
    mesh.box(x,y,z, 2*w,2*h,.8, 0xc5492a,orange,dark,.09)
    for (const sign of [-1, 1]) {
      const joint = [x + .7 * sign, y, z - .5]
      mesh.box(x + sign*w,y,z, .37,2*h,.97, ink)
      mesh.box(x,y + sign*h,z, 2*w,.38,.97, ink)
      mesh.line([x - sign*3, y - 3, z - .5], joint, ink, .2)
      mesh.line(joint, [x + sign*2, y + 3, z - .5], paintMark, .13)
    }
  }
  overlay([u,v,scale], ship, run) {
    if (!run.spent) {
      type(this.targetable(ship) ? 'FIRE!' : 'CRACKED', u, v, 18, white, 'center', 5)
      return
    }
    const age = ship.t - run.brokenAt
    if (age >= .48) return
    for (let shard = 0; shard < 25; shard++) {
      const radius = age * scale * (9 + noise(shard) * 14)
      const dx = radius * cos(shard), dy = radius * sin(shard)
      path([[u+dx,v+dy],[u+1.2*dx,v+1.2*dy]], shard % 2 ? gold : white, 4)
    }
  }
}

class Turbine extends Fixture {
  constructor(x, z) {
    super('fan', [x, 5.2, z], 5, 5)
  }
  phase(ship) {
    return this.z + ship.t * (hard ? 2.75 : 1.75)
  }
  contains(ship) {
    // Undo the visual rotation. In blade coordinates the two axes
    // already run along the arms of the rotor.
    const x = ship.x - this.x, y = ship.y - this.y
    const distance = Math.hypot(x, y)
    if (distance >= 5.5) return false
    if (distance < 1.45) return true
    const angle = this.phase(ship)
    const along = x * cos(angle) + y * sin(angle)
    const across = y * cos(angle) - x * sin(angle)
    return Math.min(Math.abs(along), Math.abs(across)) < 1.12
  }
  fixed(mesh) {
    const point = (index, radius, depth = 0) => {
      const theta = index * PI / 12
      return [this.x + cos(theta)*radius, this.y + sin(theta)*radius, this.z + depth]
    }
    for (let facet = 0; facet < 24; facet++) {
      const next = facet + 1
      const a = point(facet, 5), b = point(next, 5)
      mesh.face([a,b,point(next,5.45),point(facet,5.45)], facet % 2 ? yellow : ink, .03)
      mesh.face([point(facet,5,1),point(next,5,1),b,a], steel)
    }
    mesh.box(...this.center, .99,1,1.2, yellow,orange,steel,.05)
  }
  animate(mesh, ship) {
    const start = this.phase(ship)
    for (let arm = 0; arm < 4; arm++) {
      const angle = start + arm * PI / 2
      const c = cos(angle), s = sin(angle)
      const transform = ([r,w]) => [this.x + r*c - w*s, this.y + r*s + w*c, this.z + .18]
      mesh.face(Turbine.foil.map(transform), 0xef5027, .075)
      mesh.face(Turbine.tip.map(transform), paintMark, .03)
    }
  }
  static foil = [[.5,-.26],[4.84,-.95],[4.8,.6],[.5,.35]]
  static tip = [[3.65,-.73],[4.15,-.81],[4.15,.5],[3.65,.49]]
}

class EnergyCell extends Fixture {
  constructor(x,z) {
    super('cell', [x,3.2,z], 1.85, 1.65)
  }
  contact(ship, run) {
    run.spent = true
    ship.cells += 1
    ship.burst = Math.max(1.25, ship.burst)
    ship.notice = 1.15
    ship.message = 'ENERGY CELL  /  BURST'
    tone(600, 1300, .24)
  }
  animate(mesh, ship) {
    const {x,y,z} = this
    const corners = Array.from({length:5}, (_,i) => {
      const phase = ship.t * 3 + i * PI / 2
      return [x + 1.14*sin(phase), y, z + 1.14*cos(phase)]
    })
    for (let edge = 1; edge < corners.length; edge++) {
      const base = [corners[edge - 1], corners[edge]]
      mesh.face([...base,[x,y-1.63,z]], 0x00bbed, .048)
      mesh.face([...base,[x,y+1.63,z]], ice, .048)
    }
  }
  overlay([u,v,scale], ship, run) {
    if (!run.spent) glow(u, v, scale * 2.5, '#00ffff9c')
  }
}

function buildBay({x,z}, index) {
  const side = Math.sign(x)
  const bay = [new Gantry(z + 31, 8 + index%2, 2.2)]
  if (index >= 1) bay.push(new PressureJet(side * 8, z + 44))
  if (index === 1 || index >= 3) bay.push(new FracturedWall(side * -5, z + 58))
  if (index !== 2) bay.push(new EnergyCell(side * -6, z + 70))
  if (index >= 2) bay.push(new Turbine(side * 4.8, z + 78))
  if (index >= 4) bay.push(new Gantry(z + 89, 6.8, 1.56))
  return bay
}
const equipment = valves.flatMap(buildBay)
for (const item of equipment) item.build()

function obstacles() {
  return equipment.map(fixture => ({
    fixture, z:fixture.z, kind:fixture.kind, spent:false, hit:false
  }))
}

function sight(run, ship) {
  return run.fixture.contains(ship)
}

function fire(ship) {
  if (ship.state !== 'flying' || ship.cooldown > 0) return
  const wall = ship.objects.find(run => !run.spent && run.fixture.targetable?.(ship))
  ship.shot = cannon.trail
  ship.cooldown = cannon.reload
  ship.aim = wall?.fixture.center ?? [ship.x, ship.y, ship.z + cannon.range]
  if (wall) {
    wall.spent = true
    wall.brokenAt = ship.t
    ship.broken += 1
  }
  tone(wall ? 230 : 620, 65, .14)
}

function interact(ship) {
  if (keys.has('Space')) fire(ship)
  for (const run of ship.objects) {
    if (run.z > ship.z + 1.2) break
    if (run.spent || run.hit || run.z < ship.z - 1.2) continue
    if (sight(run, ship)) run.fixture.contact(ship, run)
  }
}

function machinery(mesh, ship) {
  for (const run of ship.objects) {
    if (run.z > ship.z + 142) break
    if (run.spent || run.z < ship.z - 1.3) continue
    run.fixture.model?.draw()
    run.fixture.animate?.(mesh, ship)
  }
}

function effects(ship) {
  if (ship.shot > 0) {
    const target = project(ship.aim)
    for (const wing of [-2.8, 2.8]) {
      const muzzle = project(aircraftPoint(ship, [wing,0,-.67]))
      path([muzzle,target], '#ff6421', 5)
      path([muzzle,target], white, 2)
    }
  }
  for (const run of ship.objects) {
    if (run.z > ship.z + 69) break
    if (run.z < ship.z + 1 || !run.fixture.overlay) continue
    run.fixture.overlay(project(run.fixture.center), ship, run)
  }
}
