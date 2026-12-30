# Draw the frost knight's spells and undead from each effect's age and seed.
extends RefCounted
const Ice=preload("res://hero/frost/ice.gd")
const Gate=preload("res://hero/frost/gate.gd")
const Summons=preload("res://hero/frost/summons.gd")
const Impact=preload("res://skills/impact.gd")
const UP=Vector3.UP
const STEP=.05
const NOVA=15
const RAISE=16
const WYRM=19
var gate:=Gate.new()
var summons:=Summons.new()

func setup(b)->void:
 Ice.setup(b)
 await b.rest()
 Gate.setup(b)
 await b.rest()
 Summons.Tomb.door(b)
 var wall:=preload("res://hero/frost/rune.gdshader")
 b.layer("rune-wall",b.bands(1,72,1),wall,26,3)
 b.batches["rune-wall"].material_override.set_shader_parameter("upright",true)
 b.layer("grave",b.sheet(14,14),preload("res://hero/frost/pit.gdshader"),16,-6)
 b.layer("souls",b.bands(15,12),preload("res://hero/frost/souls.gdshader"),40,5)
 b.layer("cut",b.bands(1,48,6),preload("res://hero/frost/cut.gdshader"),24,4)
 b.layer("gale",b.bands(60,26,3),preload("res://hero/frost/gust.gdshader"),6,3)

## Draws the effect if it is one of the knight's.
func draw(b,e:Dictionary,p:Vector3,q:Vector3,t:float,life:float,at:Vector3)->bool:
 var r:float=e.radius
 var seed:int=b.salt
 match e.key:
  "focus":
   if r<NOVA:return false
   charge(b,int(r),p,q,t,life,float(e.start),seed)
  "frostnova":
   var ago:=lead(b,NOVA)
   summons.glacier(b,p,q,r,t+ago,ago,float(e.start)-ago/STEP,seed_at(q))
   b.salt=seed
   Ice.rime(b,p,1.15,t+lead(b,NOVA),1.3,seed_at(p),lead(b,NOVA))
  "frostwyrm":
   # The same gate the charge has begun.
   var was:=lead(b,WYRM)
   gate.draw(b,p,float(e.start)-was/STEP,t+was,t,seed_at(p))
   Ice.rime(b,p,2.3,t+was,1.6,seed_at(p),was)
   Ice.nova(b,q,r,t,.8,seed,1.5)
   wall(b,p,1.15,.95,t,1.5,seed,1.)
  "raiseghoul":
   Ice.rime(b,p,3.3,t+lead(b,RAISE),life+lead(b,RAISE),seed_at(p),lead(b,RAISE))
   var ago:=lead(b,RAISE)
   summons.call_up(b,p,t,float(e.start)-ago/STEP,seed_at(p))
   b.salt=seed
  "summon":grave(b,q,r,t,seed)
  "ghoulBurst":
   Ice.nova(b,q,r,t,.52,seed,0.,.62)
   souls(b,q,r*.6,2.2,t,1.,0,seed)
  "dismiss":
   souls(b,q,1.,2.1,t,.7,0,seed)
   Ice.chips(b,q,1.6,2.2,.16,1.1,t,seed,.7)
  "soul":
   souls(b,at,2.3,1.7,t,1.,1,seed)
   souls(b,at,2.,2.1,t-.12,.88,1,seed+7)
   wall(b,at,.95,.6,t,1.,seed,.8)
   b.lamp(at,Ice.BLUE,3.4,2.4*sin(PI*minf(1.,t)))
  "breath":breath(b,p,q,r,t,seed)
  "frostTip":tip(b,q,r,t,seed)
  "frostmourne":bite(b,q,r,t,seed)
  "claw":claw(b,q,t,seed)
  "snowFront":rift(b,p,q,r,t,seed)
  _:return false
 return true

## Seconds from the beginning of a cast until it goes off.
static func lead(b,key:int)->float:
 return roundf(float(b.world.rules.champion.spells[key].release)/STEP)*STEP

static func seed_at(p:Vector3)->int:
 return posmod(roundi(p.x*3.)*31+roundi(p.z*3.)*17,997)

func souls(b,p:Vector3,r:float,h:float,t:float,life:float,kind:int,seed:int)->void:
 if t>=0. and t<life:b.emit("souls",p,Basis.from_scale(Vector3(r,h,r)),Color(t,kind,seed%211,life))

## A wall of runes `h` high that climbs from the ground round `p`.
func wall(b,p:Vector3,r:float,h:float,t:float,life:float,seed:int,k:float,climb:=.55)->void:
 if t<0. or t>=life:return
 var u:=t/life
 var on:=smoothstep(0.,.1,u)*(1.-smoothstep(.5,1.,u))*k
 var way:=-1. if seed%2 else 1.
 var count:=maxi(12,roundi(24.*r/maxf(h,.3)*.5))
 b.emit("rune-wall",p+UP*(.05+climb*t),Basis(UP,seed*1.3).scaled_local(Vector3(r,h,r)),Color(smoothstep(0.,.3/life,
  u)*1.03,way*t*.13,on,count))

## What gathers round the knight until the cast goes off.
func charge(b,key:int,p:Vector3,q:Vector3,t:float,life:float,start:float,seed:int)->void:
 var u:=clampf(t/life,0.,1.)
 if key==WYRM:
  gate.draw(b,p,start,t,-1.,seed_at(p))
  Ice.rime(b,p,2.3,t,1.6,seed_at(p),life)
  souls(b,p,2.2,2.,t,life+.05,1,seed)
 elif key==RAISE:
  Ice.rime(b,p,3.3,t,1.43,seed_at(p),life)
  wall(b,p,.95,.62,t,.9,seed,1.,.35)
  summons.call_up(b,p,t-lead(b,RAISE),start,seed_at(p))
  b.salt=seed
 else:
  # Frost runs along the ground towards the spot the ice will come out of. How wide it will be is not known yet.
  summons.glacier(b,p,q,b.ranked(NOVA),t,lead(b,NOVA),start,seed_at(q))
  b.salt=seed
  Ice.rime(b,p,1.15,t,1.3,seed_at(p),life)
  souls(b,p,1.7,1.5,t,life+.05,1,seed)
 b.lamp(p,Ice.BLUE,3.2,2.2*u)

## The sod splits, slabs heave up round the hole and the dead one climbs out of the cold light in it.
func grave(b,p:Vector3,r:float,t:float,seed:int)->void:
 var open:=smoothstep(.0,.2,t)*(1.-smoothstep(1.25,1.9,t))
 if open>.01:b.emit("grave",p,Basis(UP,seed).scaled_local(Vector3(1.55,1.,1.55)),Color(t,open,seed%43,
  1.-smoothstep(.9,1.7,t)))
 Impact.ridge(b,p,1.12,t,Impact.ICE,2.1,seed,.62)
 b.stones(p,1.3,t,Impact.ICE,20,.9,.9)
 wall(b,p,r*1.45,.5,t,.8,seed,.7,.5)
 souls(b,p,.75,2.3,t,1.2,0,seed)
 Ice.rime(b,p,1.9,t,2.1,seed,.25)
 b.lamp(p,Ice.BLUE,2.6,2.6*open*exp(-1.3*t))

func breath(b,p:Vector3,q:Vector3,r:float,t:float,seed:int)->void:
 var mouth:Vector3=b.world.visual.jaw
 if b.world.visual.dragon.visible and mouth!=Vector3.ZERO and t<.8:
  var way:=q+UP*.3-mouth
  var axis:=Basis(Quaternion(Vector3.BACK,way.normalized()))
  b.emit("gale",mouth,axis.scaled_local(Vector3(r*.42,r*.42,way.length())),Color(t,.8,seed%61,1.))
 Ice.nova(b,q,r,t-.13,.55,seed,0.,.85)

## The rune blade freezes whom it hits.
func bite(b,q:Vector3,r:float,t:float,seed:int)->void:
 sweep(b,q+UP*1.,1.75,t,.36,seed,1.75,.24)
 Ice.rime(b,q,r,t,1.25,seed,.12)
 for i in 4:
  var v:Vector4=b.randoms[(seed+i*17)%b.randoms.size()]
  var a:=TAU*(i+v.z*.6)/4.+seed
  var at:Vector3=b.on_ground(q+Vector3(sin(a),0.,cos(a))*(.55+.35*v.w))
  Ice.body(b,at,a,.4,.55+.3*v.w,1.1,t-.02*i,.46+.1*v.z,seed+i,i==0)
 Ice.chips(b,q+UP*.1,3.,3.2,.2,1.3,t,seed,.7)
 b.lamp(q,Ice.BLUE,r*1.7,3.6*exp(-7.*t))

func tip(b,q:Vector3,r:float,t:float,seed:int)->void:
 Ice.rime(b,q,r,t,1.05,seed,.14)
 Ice.chips(b,q,2.2,2.4,.15,1.1,t,seed,.6)

func claw(b,q:Vector3,t:float,seed:int)->void:
 for i in 3:sweep(b,q+UP*(.62+.2*i),.78,t-.025*i,.26,seed,.62,.5)
 Ice.chips(b,q,1.5,1.7,.11,1.,t,seed,.5)

func sweep(b,p:Vector3,r:float,t:float,life:float,seed:int,span:float,tilt:float)->void:
 if t<0. or t>=life:return
 var lean:=tilt*(1. if seed%2 else -1.)
 b.emit("cut",p,(Basis(UP,seed*2.1)*Basis(Vector3.BACK,lean)).scaled_local(Vector3.ONE*r),Color(t,life,seed%37,span))

## The blow of the awakened rune blade: a rift of ice runs outwards at the pace the rules give it.
func rift(b,p:Vector3,q:Vector3,begun:float,t:float,seed:int)->void:
 var a:Dictionary=b.world.rules.stores.awakening[3]
 var long:float=a.r
 var way:=Vector3(q.x-p.x,0.,q.z-p.z).normalized()
 if way==Vector3.ZERO:way=Vector3.BACK
 var side:=way.cross(UP)
 for i in 9:
  var u:=(i+.6)/9.
  var lag:float=t-maxf(0.,u*long-begun)/a.speed
  var v:Vector4=b.randoms[(seed+i*11)%b.randoms.size()]
  var lean:=1. if i%2 else -1.
  var at:Vector3=b.on_ground(p+way*u*long+side*lean*(.12+.3*u*v.z))
  Ice.body(b,at,atan2(way.x,way.z)+lean*.6,.5,.42+.42*u,1.+.3*v.w,lag,.42+.1*v.z,seed+i,i%3==2)
  if i%3==1:Ice.rime(b,at,.95+.25*u,lag,1.1,seed+i,.08)
 b.lamp(p+way*long*.6,Ice.BLUE,3.2,2.6*exp(-6.*t))
