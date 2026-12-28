# The iron guard's casts are weight: ground that breaks and stands up, and shields of real metal that bite into it.
extends RefCounted
const Impact=preload("res://skills/impact.gd")
const Blade=preload("res://hero/blade/blade.gd")
const UP=Vector3.UP
const SUN=Impact.SUN
const IRON=Color(.62,.5,.4)
const STEEL=Color(.3,.62,1.3)
const FORGE=Color(1.5,.52,.12)
## Where the leading foot of his blow comes down, in the metres of the model.
const FOOT=Vector3(-.4,0.,.25)
## Rings of slabs: share of the radius, how many, metres long at the radius of the stomp.
const STOMP=[[.32,6,1.2],[.62,10,1.65],[.9,14,2.1]]
const RIFT=[[.36,5,1.05],[.8,9,1.4]]
## Bearing of the first shield, and how much each comes after the one before.
const FIRST=.33
const GAP=.03
# How far the wall is lifted off the ground by a walking hero.
var carried:=0.

static func setup(b)->void:
 var stone:=ShaderMaterial.new()
 stone.shader=preload("res://deeds/relic.gdshader")
 stone.set_shader_parameter("paint",b.world.picture("crustSlab"))
 stone.set_shader_parameter("bump",b.world.picture("crustSlab-normal"))
 stone.set_shader_parameter("tone",Vector3(3.6,2.95,2.3))
 stone.set_shader_parameter("lift",Vector3(.026,.02,.014))
 stone.set_shader_parameter("burns",Vector3(-1.,0.,1.))
 stone.set_shader_parameter("between",Vector2(.1,.4))
 stone.set_shader_parameter("light",Vector3(1.5,.42,.07))
 stone.set_shader_parameter("rim",0.)
 b.add_layer("slab",b.world.mesh_for("crustSlab"),stone,220,true)
 var metal:=ShaderMaterial.new()
 metal.shader=preload("res://hero/iron/plate.gdshader")
 for pair in [["paint","iron-shield"],["bump","iron-shield-n"],["surface","iron-shield-orm"],["runes","iron-shield-lit"]]:
  metal.set_shader_parameter(pair[0],b.world.picture(pair[1]))
 b.add_layer("aegis",b.world.mesh_for("plate"),metal,28,true)
 b.layer("crack",preload("res://skills/faults.gd").new().build(),preload("res://hero/iron/crack.gdshader"),40,-5)

static func draw(b,e:Dictionary,p:Vector3,q:Vector3,t:float,life:float,at:Vector3)->bool:
 var r:float=e.radius
 match e.key:
  "stomp":stomp(b,q,r,t,1.)
  "echo":stomp(b,q,r,t,.6)
  "cleave":cleave(b,p,q,r,t)
  "ironFront":rift(b,p,t)
  "focus":
   if int(r)<5 or int(r)>9:return false
   raise(b,int(r),at,t,life)
  _:return false
 b.tint=Color.WHITE
 return true

static func dice(b,i:int)->Vector4:return b.randoms[posmod(b.salt+i*7,b.randoms.size())]

static func size_of(b)->float:
 var u:Dictionary=b.world.rules.units[b.world.Ids.unit("iron-guard")]
 return u.scale[0]*u.factor

static func facing(b)->float:
 var h=b.world.current.leader
 return h.yaw if h!=null else 0.

static func crack(b,p:Vector3,r:float,t:float,life:float,speed:float,heat:float,seed:int)->void:
 if t<=0. or t>=life:return
 b.tint=Color.WHITE
 b.emit("crack",p,Basis(UP,seed*.69).scaled_local(Vector3(r,1.,r)),Color(t,life,speed,heat))

## Slabs of ground stand up one ring after another, lean away from the blow and sink back.
static func slabs(b,p:Vector3,r:float,t:float,rings:Array,size:float,spread:float,sink:float,heat:float)->void:
 if t<=0. or t>=sink+.62:return
 b.tint=Color.WHITE
 for k in rings.size():
  var share:float=rings[k][0]
  var n:int=rings[k][1]
  if b.distant:n=ceili(n*.7)
  for i in n:
   var v:=dice(b,i+k*20)
   var w:=dice(b,i*3+k*31+5)
   var own:=t-share*spread-.03*v.w
   if own<=0.:continue
   var u:=minf(own/.09,1.)
   var up:=1.2*(1.-(1.-u)*(1.-u)) if u<1. else 1.+.2*exp(-(own-.09)*16.)
   up*=1.-smoothstep(sink,sink+.6,t+.2*(1.-share))
   if up<.02:continue
   var turn:=TAU*(i+.7*v.z)/n+k
   var long:float=rings[k][2]*size*(.6+.65*w.z*w.z)
   var foot:Vector3=b.on_ground(p+Vector3(sin(turn),0.,cos(turn))*r*share*(.9+.2*w.w))
   var axes:=Basis(UP,turn+(v.w-.5)*.5)*Basis(Vector3.RIGHT,(.5+.42*v.z)*minf(up,1.05))*Basis(Vector3.BACK,(w.w-.5)*.6)
   var core:=foot+UP*(-.5*long+up*long*.66)
   b.emit("slab",core,axes.scaled_local(Vector3(long*(.8+.4*w.w),long,long*(.9+.5*v.w))),Color(heat*maxf(0.,1.-t*1.3),0.,0.,0.))

static func raise(b,key:int,at:Vector3,t:float,life:float)->void:
 if key!=5:return
 var u:=clampf(t/life,0.,1.)
 # Loose stones creep up under him while the hammer comes round.
 var r:float=b.ranked(key)
 for i in 18:
  var v:=dice(b,i*3)
  var foot:Vector3=b.on_ground(at+Vector3(v.x,0.,v.y)*r*(.12+.6*sqrt(v.w)))
  var size:=(.1+.16*v.z)*minf(1.,u*4.)
  b.emit("slab",foot+UP*(u*u*.55*v.z),Basis(Vector3(v.y,.4,v.x).normalized(),u*4.+i).scaled_local(Vector3(size,size,size*1.6)),Color(0.,0.,0.,0.))
 hammer(b,at,t,u)

## The light on his hammer as it comes round. `t` from the first frame of the blow.
static func hammer(b,at:Vector3,t:float,k:float)->void:
 var pace:=19.*1.9/1.33333
 b.tint=Color(IRON.r,IRON.g*.86,IRON.b*.7,0.)
 b.emit("iron-hammer",at,Basis(UP,facing(b)).scaled_local(Vector3.ONE*size_of(b)),Color(minf(82.85+t*pace,99.),pace,minf(t,.13),k*.55))

static func stomp(b,q:Vector3,r:float,t:float,k:float)->void:
 var first:=k==1.
 var at:Vector3=q
 if first:
  at=b.on_ground(q+Basis(UP,facing(b))*FOOT*size_of(b))
  if t<.16:hammer(b,q,t+.25,1.-t/.16)
 var heat:=1. if first else .7
 crack(b,at,r*.97,t,2.5 if first else 1.6,34.,heat,b.salt)
 crack(b,at,r*.42,t,2.5 if first else 1.6,30.,heat,b.salt+5)
 slabs(b,at,r,t,STOMP if first else [STOMP[1],STOMP[2]],r/6.*(1. if first else .62),.16,1.05 if first else .5,.9*heat)
 Blade.dust(b,at,r*.5,t,.8,b.salt,.7,r*.42*k,.2)
 Blade.dust(b,at,r*1.02,t-.05,1.7,b.salt+13,1.,r*.16*k,.55)
 b.stones(at,r*.62,t,SUN,64 if first else 30,1.25*k,1.05)
 if first:Impact.heave(b,at,r*.8,t,b.salt+9)
 Impact.spray(b,at,r*.8,r*.5*k,t,SUN,.8,b.salt)
 if t<.12:Impact.glow(b,at+UP*.25,2.6*k,1.1*k,SUN,.6*(1.-t/.12))
 b.lamp(at,Color("#ff8a3c"),r*.9,4.*k*exp(-6.*t))

## The awakened hammer: the same broken ground, small and gone before the next blow. It runs at the pace of the rule.
static func rift(b,p:Vector3,t:float)->void:
 var a:Dictionary=b.world.rules.stores.awakening[1]
 var r:float=a.r
 crack(b,p,r*.98,t,1.05,a.speed,1.1,b.salt)
 slabs(b,p,r,t,RIFT,.72,r/a.speed,.36,1.2)
 Blade.dust(b,p,r,t,.85,b.salt,.85,.8,.2)
 b.stones(p,r*.7,t,SUN,20,.9,.85)
 Impact.spray(b,p,r*.8,r*.5,t,SUN,.6,b.salt)
 b.lamp(p,Color("#ff7a30"),r*1.4,4.2*exp(-6.*t))

## The hammer goes on through the one it struck and shoves the air and the ground before it.
static func cleave(b,p:Vector3,q:Vector3,r:float,t:float)->void:
 var way:=Vector3(q.x-p.x,0.,q.z-p.z)
 var near:=way.length()
 way=way/near if near>.05 else Vector3.BACK
 var yaw:=atan2(way.x,way.z)
 var u:=clampf(t/.4,0.,1.)
 var out:=1.-pow(1.-u,3.)
 if u<1.:
  Blade.gust(b,p+UP*1.15,near+r*lerpf(.05,.55,out),yaw+.45-.9*out,1.05,.34,t,(1.-u)*(1.-u)*1.1,Color(.42,.3,.22),.42,b.salt,.03,.1)
 Blade.dust(b,b.on_ground(q+way*r*.35),r*.7,t,.6,b.salt,.8,.55,.1)
 crack(b,b.on_ground(q),r*.6,t,.8,16.,.5,b.salt)
 b.stones(q+way*.3,r*.55,t,SUN,12,.8,.8)
 Impact.spray(b,q+UP*.7,r*.55,r*.35,t,SUN,.38,b.salt)

## His shield falls from above as a ring of steel, one after another. It stands while he stands, lifts and goes with him.
func wall(b,e:Dictionary,p:Vector3,t:float,life:float,mine:bool)->void:
 if t>=life:return
 b.salt=posmod(int(e.id)*37,65521)
 b.distant=b.world.cam.position.distance_to(p)>39.
 var rule:Dictionary=b.defs.wall
 var plate:Dictionary=rule[e.key]
 var great:bool=e.key=="unbowed"
 var fall:float=b.defs.shield.land
 var n:int=plate.n
 var h=b.world.current.leader
 var walks:bool=mine and h!=null and Vector2(h.x-h.prev[0],h.z-h.prev[1]).length()>.02 and t>fall+n*GAP
 var dt:=minf(b.get_process_delta_time(),.1)
 if mine:carried=minf(1.,carried+dt*9.) if walks else maxf(0.,carried-dt*13.)
 var up:float=carried if mine else 0.
 var gone:=smoothstep(life-rule.burst,life,t)
 for i in n:
  var a:=t-i*GAP
  if a<=0.:continue
  var turn:=TAU*i/n+FIRST
  var way:=Vector3(sin(turn),0.,cos(turn))
  var foot:Vector3=b.on_ground(p+way*(plate.out+rule.fling*gone))
  var down:=minf(a/fall,1.)
  var land:=a-fall
  var ring:=exp(-land*8.) if land>0. else 0.
  var shake:=.11*ring*sin(land*58.)
  var tall:float=plate.tall*(1.-gone*gone)
  var axes:=Basis(UP,turn)*Basis(Vector3.RIGHT,-.13+.12*up+shake+1.1*gone)*Basis(Vector3.BACK,shake*.5+.05*(dice(b,i).w-.5))
  foot.y+=-.16*(1.-up)+rule.drop*(1.-down*down)+up*(rule.lift+.05*sin(a*11.+i*2.))+gone*(1.-gone)*1.6
  b.tint=FORGE if great else STEEL
  b.emit("aegis",foot+axes*UP*.5*tall,axes.scaled_local(Vector3.ONE*tall),Color(.16+1.1*ring+(.14 if great else 0.),0.,0.,0.))
  b.tint=Color.WHITE
  if land<=0.:continue
  var spot:Vector3=b.on_ground(p+way*plate.out)
  if up<.01:crack(b,spot,(1.35 if great else 1.05),land,2.4,20.,.55 if great else .3,b.salt+i*5)
  if land<.8:
   b.stones(spot,1.15 if great else .85,land,SUN,9 if great else 6,.75,.8)
   Impact.spray(b,spot+UP*.15,.95,.55,land,SUN if great else Impact.ICE,.4,b.salt+i*3)
   Blade.dust(b,spot,1.9 if great else 1.5,land,.75,b.salt+i*3,.6,.6,.2)
 var struck:=t-fall
 if struck>0. and struck<.8:
  # The challenge rolls out over everyone it calls.
  Blade.dust(b,p,e.radius,struck,.8,b.salt,.75 if great else .55,.45,plate.out/e.radius)
  b.lamp(p,Color("#ff9a50") if great else Color("#6aa8ff"),plate.out*2.2,(4.2 if great else 2.4)*exp(-7.*struck))
 if great:slabs(b,p,plate.out,t-fall,[[1.24,9,.95]],1.,.02,1.3,.5)
 if gone>0.:Blade.dust(b,p,plate.out*1.6,t-life+rule.burst,.4,b.salt,.8)
 b.tint=Color.WHITE
