# Iron guard casts share the hammer contact and the terrain under the shield ring.
extends RefCounted
const Impact=preload("res://skills/impact.gd")
const Blade=preload("res://hero/blade/blade.gd")
const Ground=preload("res://hero/iron/ground.gd")
const UP=Vector3.UP
const SUN=Impact.SUN
const BRONZE=Color(1.28,.71,.29)
const Pool=preload("res://skills/pool.gd")
const Debris=preload("res://skills/debris.gd")
const March=preload("res://hero/iron/march.gd")
const ARMOUR=4.
const CALL=1.2
const HOVER=.17
const TEMPER=.23
const HOT=.68
const MARK=2.4
const GRIT=March.Landing.GRIT
const DUST=March.Landing.DUST

static func setup(b)->void:
 var faults:=preload("res://skills/faults.gd").new()
 b.layer("crack",faults.build(),preload("res://hero/iron/crack.gdshader"),40,-5)
 Ground.setup(b,faults)
 b.guard.setup(b)

static func draw(b,e:Dictionary,p:Vector3,q:Vector3,t:float,life:float,at:Vector3)->bool:
 var r:float=e.radius
 match e.key:
  "stomp","echo":b.fracture.stomp(b,e,q,r,t)
  "cleave":cleave(b,p,q,r,t)
  "ironFront":rift(b,p,t)
  "focus":
   if int(r)<b.fracture.STOMP or int(r)>9:return false
   if int(r)==b.fracture.STOMP:b.fracture.raise_hammer(b,p,t,life)
  _:return false
 b.tint=Color.WHITE
 return true

static func crack(b,p:Vector3,r:float,t:float,life:float,speed:float,heat:float,seed:int)->void:
 if t<0. or t>=life:return
 b.tint=Color.WHITE
 b.emit("crack",p,Basis(UP,seed*.69).scaled_local(Vector3(r,1.,r)),Color(t,life,speed,heat))

## The awakened hammer: the same broken ground, small and gone before the next blow. It runs at the pace of the rule.
static func rift(b,p:Vector3,t:float)->void:
 var a:Dictionary=b.world.rules.stores.awakening[1]
 var r:float=a.r
 crack(b,p,r*.98,t,1.05,a.speed,1.1,b.salt)
 Ground.heave(b,p,r*.98,b.salt*.69,t,22,.5,a.speed,.3,.4,.8)
 Blade.dust(b,p,r,t,.85,b.salt,.85,.8,.2)
 Ground.crumbs(b,p,r*.7,t,20,.8,.7)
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
  Blade.gust(b,p+UP*1.15,near+r*lerpf(.05,.55,out),yaw+.45-.9*out,1.05,.34,t,(1.-u)*(1.-u)*1.1,Color(.42,.3,.22),.42,
   b.salt,.03,.1)
 Blade.dust(b,b.on_ground(q+way*r*.35),r*.7,t,.6,b.salt,.8,.55,.1)
 crack(b,b.on_ground(q),r*.6,t,.8,16.,.5,b.salt)
 Ground.crumbs(b,q+way*.3,r*.55,t,12,.75,.6)
 Impact.spray(b,q+UP*.7,r*.55,r*.35,t,SUN,.38,b.salt)

## Only the armour follows the bearer. The blows, dust and challenge belong to the ground where he cast.
func wall(b,e:Dictionary,anchor:Vector3,t:float,life:float)->void:
 if t<0. or t>=life:return
 b.salt=posmod(int(e.id)*37,65521)
 var rule:Dictionary=b.defs.wall
 var plate:Dictionary=rule[e.key]
 var cast:March=b.guard.track(b,e,anchor,b.world.rewind)
 var struck:float=t-b.defs.shield.land
 var great:bool=e.key=="unbowed"
 if struck>0. and struck<CALL and not b.outside(anchor,Basis.from_scale(Vector3.ONE*float(e.radius))):
  b.distant=b.use_lod(anchor,e.radius) or b.guard.full>=b.guard.FULL
  challenge(b,anchor,e,struck,great,plate)
 if not cast or b.outside(cast.home,Basis.from_scale(Vector3.ONE*ARMOUR)):return
 b.distant=b.guard.full>=b.guard.FULL or b.use_lod(cast.home,plate.out)
 var gone:=smoothstep(life-rule.burst,life,t)
 if not b.distant:
  b.guard.full+=1
  if not cast.landing and struck<MARK+cast.gap*cast.starts.size():record(b,cast)
  if t<life-rule.burst:cast.scan(b,e.key,t)
 cast.bearing=cast.turn(t)
 cast.eye=b.world.cam.global_basis.z
 for i in cast.starts.size():
  if t<cast.gap*i:break
  var land:=t-(cast.first+cast.gap*i)
  shield(b,cast,land,t,gone,i)
  if not b.distant and land>=0. and land<MARK:
   cast.landing.draw(b,cast.spots[i],land,i)
 if great and struck>0.:
  var r:float=plate.out*1.19
  var power:=smoothstep(0.,TEMPER,struck)*(1.-gone)
  b.emit("counter",cast.home,Basis.from_scale(Vector3(r,1.,r)),Color(t,cast.bearing,plate.n,power))
 if gone>0.:Blade.dust(b,cast.home,plate.out*1.6,t-life+rule.burst,.4,b.salt,.8)
 b.tint=Color.WHITE

func shield(b:Pool,cast:March,age:float,t:float,gone:float,i:int)->void:
 var turn:=cast.bearing+cast.arc*i
 var seed:=i*2.41+float(b.salt%97)
 var way:=Vector3(sin(turn),0.,cos(turn))
 if age<0.:
  var fall:=1.+age/cast.first
  var spot:=cast.spots[i]
  spot.y+=cast.drop*(1.-fall*fall)
  b.emit("ingot",spot,Basis(UP,turn),Color(fall,seed,0.,float(cast.great)))
  return
 var delay:=cast.pulse(i,t)
 var answer:=March.swing(delay)
 var direct:=March.swing(t-cast.starts[i]) if cast.great else answer
 var yaw:=lerp_angle(turn,cast.angles[i],direct)+.078*sin(seed+t*2.7)
 var sway:=sin(t*3.14+seed)
 var open:=smoothstep(0.,TEMPER,age)
 var shake:=exp(-age*9.)*sin(age*43.)
 var lift:=open*(HOVER+.059*sway)+gone*(1.-gone)
 var rush:=cast.radius+cast.flare*gone+March.SHOVE*answer
 var foot:Vector3=cast.spots[i].lerp(b.on_ground(cast.home+way*rush),open)+UP*lift
 var lean:=-.09+.11*shake+.063*sway+.22*answer+gone*.8
 var axes:=Basis(UP,yaw)*Basis(Vector3.RIGHT,lean+cast.motion.dot(way)*.64)
 axes=axes*Basis(Vector3.BACK,.075*cos(seed+t*2.13)-cast.motion.dot(axes.x)*.64)
 axes=axes.scaled_local(cast.tall)
 var face:=way.dot(cast.eye)
 var view:=1.-.72*smoothstep(-.23,.0,face)
 var hot:=1.-smoothstep(.0,March.ANSWER*HOT,delay)
 b.tint=Color(view,seed,float(cast.great))
 var data:=Color(age,open,hot,gone)
 b.emit("lion",foot,axes,data)
 b.tint=Color.WHITE

func record(b:Pool,cast:March)->void:
 var marks:=March.Landing.new()
 marks.world=b.world
 marks.randoms=b.randoms
 var great:=cast.great
 for i in cast.spots.size():
  var spot:=cast.spots[i]
  crack(marks,spot,1.35 if great else 1.05,0.,MARK,20.,.55 if great else .3,b.salt+i*5)
  Debris.toss(marks,spot,.81,0.,SUN,GRIT,b.salt+i*29,Debris.SCATTER,7 if great else 5,.58,.51)
  Blade.dust(marks,spot,1.9 if great else 1.5,DUST*.5,DUST,b.salt+i*3,.6,.6,.2)
 marks.world=null
 cast.landing=marks

func challenge(b,p:Vector3,e:Dictionary,struck:float,great:bool,plate:Dictionary)->void:
 b.tint=Color(1.1,.75,.4) if great else BRONZE
 var scale:=Vector3(e.radius,1.7 if great else 1.1,e.radius)
 b.emit("morning",p,Basis.from_scale(scale),Color(struck,.32,b.salt%97,1.))
 b.tint=Color.WHITE
 if struck<GRIT:
  Blade.dust(b,p,e.radius,struck,GRIT,b.salt,.75 if great else .55,.45,plate.out/e.radius)
  b.lamp(p,Color("#ff9a50"),plate.out*2.2,(4.2 if great else 2.4)*exp(-7.*struck))
