# A seeded living flower opens above branching roots. Healing streams run only to the specified receivers.
extends RefCounted
const Glow=preload("res://skills/filament.gd")
const Book=preload("res://skills/book.gd")
const Motion=preload("res://skills/motion.gd")
const UP=Vector3.UP
const MINT=Color("#58ffb4")
const CORAL=Color("#ffb0a2")
const CREAM=Color(1.9,1.44,.527)

static func setup(b)->void:
 b.layer("sepals",b.world.mesh_for("rosePetal"),preload("res://skills/sepals.gdshader"),896,1)
 b.batches.sepals.material_override.set_shader_parameter("paint",b.world.picture("rosePetal"))
 var garden=preload("res://skills/garden.gdshader")
 b.layer("runners",b.bands(20,61,8),garden,24,0,b.bands(11,31,5))
 b.layer("leaves",b.bands(115,15,6),garden,24,1,b.bands(61,9,4))
 b.layer("pollen",b.bands(138,16,3),preload("res://skills/pollen.gdshader"),32,4,b.bands(58,8))
 b.layer("nectar",b.sheet(63,63),preload("res://skills/nectar.gdshader"),24,-4,b.sheet(23,23))

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,hand:Vector3,points:PackedVector3Array)->void:
 var start:=Motion.hand(hand,p,q,1.18)
 var flower:=Motion.petal(q,r,t)
 var seed:int=b.salt
 var life:float=Book.ROWS.bloom.life-Book.ROWS.bloom.hit
 var k:=smoothstep(-.73,.34,t)*(1.-smoothstep(2.61,life,t))
 if t<.11:
  var u:=inverse_lerp(-.92,-.49,t)
  Glow.line(b,start,q+UP*.06,r*.194,t,u,Glow.MINT,r*.13,.83)
  Glow.shine(b,start,r*.39,sin(PI*clampf(u*.75,0.,1.)),Glow.MINT)
 if k<.001:return
 var basis:=Basis.from_scale(Vector3.ONE*r)
 var code:=Color(.0,t,seed%431,k)
 b.emit("nectar",q,basis,code)
 b.emit("runners",q,basis,code)
 code.r=1.
 b.emit("leaves",q,basis,code)
 if t<3.94:petals(b,flower,r,t,seed)
 if t>.71:shed(b,q,r,t,seed)
 b.lamp(q,MINT*b.tint,r*1.52,k*(.74+.21*sin(6.81*t)))
 Glow.fireflies(b,q,r*.96,r*.79,t+.49,life+.49,Glow.MINT,0,seed)
 Glow.fireflies(b,q,r*.77,r*.73,t-.16,life-.16,CREAM,0,seed+37)
 if t<=.0:return
 var heart:=flower+UP*.094*r
 Glow.shine(b,heart,r*.62,k*(.93+.37*sin(t*9.)),CREAM)
 b.lamp(flower-UP*.11*r,CORAL*b.tint,r*.69,k*.61)
 var beats:Array=Book.ROWS.bloom.after
 for i in mini(beats.size(),points.size() if points.size() else 1):
  var to:=points[i] if points.size() else p+UP
  if to.is_finite():mend(b,heart,to,r,t,t-beats[i],i)

static func petals(b,at:Vector3,r:float,t:float,seed:int)->void:
 var rise:=smoothstep(-.47,.363,t)
 var open:=smoothstep(-.091,.73,t)
 var fade:=1.-smoothstep(2.59,3.94,t)
 var k:=rise*fade
 if k<.004:return
 var n:int=b.randoms.size()
 for i in (16 if b.distant else 36):
  var ring:=(i%4)/3.
  var v:Vector4=b.randoms[(seed+79*i)%n]
  var u:=smoothstep(-.126+.29*ring,.47+.36*ring+.16*v.z,t)
  var angle:=i*2.399963+seed*.23+.076*sin(2.43*t+i)
  var breathe:=sin(t*3.67+v.y*2.1)
  var turn:=.13+.18*v.w+u*(1.39-1.18*ring+.13*v.x+.041*breathe)
  var pivot:=Basis(UP,angle)*Basis(Vector3.RIGHT,turn)*Basis(UP,.41*v.x)
  var size:=r*(.397-.17*ring)*k*(.87+.27*v.z)
  var scale:=Vector3(.35+.22*v.z,1.,.48+.154*ring)*size
  var root:=at+UP*(ring-.53)*r*.09*k
  b.emit("sepals",root,pivot.scaled_local(scale),Color(ring,t,v.z,u))
 var axis:=Basis.from_scale(Vector3.ONE*r*k)
 b.emit("pollen",at,axis,Color(open,t,seed%133,k))

# Lift loose petals on three pulses of sap. Each comes to rest on the local slope.
static func shed(b,q:Vector3,r:float,t:float,seed:int)->void:
 var beats:Array=Book.ROWS.bloom.after
 for i in (7 if b.distant else 24):
  var v:Vector4=b.randoms[(seed+157*i)%b.randoms.size()]
  var launch:float=beats[i%3]-.44+.53*v.w
  var u:float=(t-launch)/(1.02+.62*v.z)
  if u<=0. or u>=1.52:continue
  var travel:=minf(u,1.)
  var ease:=1.-pow(1.-travel,2.)
  var angle:=seed*.347+i*2.399963+ease*(1.31+v.w)
  var way:=Vector3(sin(angle),0.,cos(angle))
  var start:=Motion.petal(q,r,launch)
  var at:=start+way*r*(.073+(.269+.43*v.z)*ease)
  var floor_y:float=b.floor_at(at)+r*.004
  var swell:=travel*(1.-travel)
  at.y=lerpf(start.y,floor_y,travel)+r*swell*(.63+.63*v.w+.093*sin(u*17.+i))
  var flight:=1.-smoothstep(.83,1.,u)
  var flip:=PI*.5+flight*(u*9.71+3.13*v.w+sin(u*13.))
  var turn:=Basis(UP,angle+2.*v.w)*Basis(Vector3.RIGHT,flip)
  var size:=r*(.039+.048*v.w)*smoothstep(.0,.14,u)*(1.-smoothstep(1.15,1.52,u))
  if size>.0001:
   b.emit("sepals",at,turn.scaled_local(Vector3(.71,1.,.47)*size),Color(.17,t,v.z,1.))

static func mend(b,heart:Vector3,to:Vector3,r:float,t:float,age:float,i:int)->void:
 if age<-.62 or age>1.42:return
 var seed:int=b.salt+47*i
 var u:=clampf(1.+age/.62,.0,1.)
 var tip:=heart.lerp(to,u)+UP*(1.-u)*u*r*.813
 var energy:=1.-smoothstep(.0,.42,age)
 Glow.line(b,heart,to,r*.39,t,1.+age/.62,Glow.MINT,r*.20325,.643)
 Glow.shine(b,tip,r*.31,energy*1.58,Glow.MINT)
 if age<.0:return
 Glow.shine(b,to,r*.47,2.07*exp(-age*3.7),Color(.43,1.49,.69))
 var soil:Vector3=b.on_ground(to)
 Glow.fireflies(b,soil,r*.264,r*.58,age,1.3,CREAM,0,seed)
 var axis:=Basis.from_scale(Vector3.ONE*r*.28)
 b.emit("nectar",soil,axis,Color(1.,age,seed%331,1.-smoothstep(.25,1.32,age)))
 b.lamp(soil,MINT*b.tint,r*.67,energy*2.93)
