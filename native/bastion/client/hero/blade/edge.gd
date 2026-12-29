# Blade contacts, trails and debris shared by the swordsman’s casts.
extends RefCounted

const Impact=preload("res://skills/impact.gd")
const Debris=preload("res://skills/debris.gd")
const UP=Vector3.UP
const SUN=Impact.SUN
const DUSTY=6
const EMBER=Color(1.5,.4,.11)
const CRIMSON=Color(1.2,.07,.03)
const GILT=Color(1.6,.62,.15)
const WIND=Color(.5,.66,.72)
const EARTH=Color(.34,.255,.17)
const SPIN=22.
## Sword tip in shares of the storm's radius, and its bearing ahead of the body's.
const TIP=.71
const AHEAD=-.31
## Frames a second of his cast clip, and its frame when the blow falls.
const LUNGE=Vector2(9.8,21.92)
const DRAW=Vector2(2.36,13.15)

static func fade(t:float,a:float,z:float)->float:
 return 1.-smoothstep(a,z,t)

static func body(b)->float:
 var u:Dictionary=b.world.rules.units[b.world.Ids.unit("blademaster")]
 return u.scale[0]*u.factor

## A crescent of radius `r` whose middle points along `yaw`, `wide` metres across, tipped by `tilt` round its own chord.
static func gust(b,p:Vector3,r:float,yaw:float,half:float,wide:float,t:float,k:float,hue:Color,heat:float,seed:int,
 tilt:=0.,roll:=0.)->void:
 if k<.012 or t<0.:return
 b.tint=Color(hue.r,hue.g,hue.b,heat)
 var axes:=Basis(UP,yaw)*Basis(Vector3.BACK,roll)*Basis(Vector3.RIGHT,tilt)
 b.emit("gust",p,axes.scaled_local(Vector3(r,wide,r)),Color(half,t,seed%97,k))

## The sword's own light. `rate` is how fast the body turns.
static func steel(b,p:Vector3,yaw:float,pose:float,pace:float,span:float,rate:float,k:float,hue:Color)->void:
 if k<.012 or span<.004:return
 b.tint=Color(hue.r,hue.g,hue.b,rate)
 b.emit("blade-sword",p,Basis(UP,yaw).scaled_local(Vector3.ONE*body(b)),Color(pose,pace,span,k))

static func scar(b,p:Vector3,q:Vector3,wide:float,t:float,life:float,heat:float,seed:int)->void:
 if t<0. or t>=life:return
 var way:=Vector3(q.x-p.x,0.,q.z-p.z)
 b.tint=Color(1.5,.42,.07,heat)
 b.emit("scar",p,Basis(way,UP,way.normalized().cross(UP)*wide),Color(t,life,seed%61,way.length()))

## Earth thrown out from `p`, first `from` (a share of `r`) away, `high` metres up.
static func dust(b,p:Vector3,r:float,t:float,life:float,seed:int,k:=1.,high:=.8,from:=.25)->void:
 if t<=0. or t>=life:return
 b.tint=Color(.27,.2,.135,k)
 b.emit("soil",p,Basis.from_scale(Vector3(r,high,r)),Color(t,life,seed%89,from))

static func focus(b,key:int,at:Vector3,t:float,life:float)->bool:
 if key<10 or key>14:return false
 var u:=clampf(t/life,0.,1.)
 if key==14:
  # The first half turn, before the storm breaks loose.
  var yaw:float=b.spin.own if b.whirls(at) else b.spin.clock
  steel(b,at,yaw,103.+t*22.,22.,minf(t,.1),SPIN*u*u,u*.8,EMBER)
  gust(b,at+UP*.15,2.6-.6*u,yaw,.8,.6,t,u*.5,EARTH,0.,b.salt,-.1)
  gust(b,at+UP*.15,2.8-.6*u,yaw+PI,.8,.6,t,u*.5,EARTH,0.,b.salt+3,-.1)
 return true

static func square(x:float)->float:return x*x
static func windowed(u:float)->float:return smoothstep(0.,.25,u)*(1.-smoothstep(.4,1.,u))

## Each time the storm wounds, one full cut breaks out to the rim.
static func bite(b,at:Vector3,r:float,t:float)->void:
 if t>.34:return
 var own:bool=b.whirls(at)
 var here:Vector3=at if own else b.on_ground(b.spinner(at))
 var yaw:float=(b.spin.own if own else b.spin.clock)+AHEAD-SPIN*t
 var u:=t/.34
 gust(b,here+UP*1.05,r*lerpf(.74,1.,1.-square(1.-u)),yaw+3.4*(1.-exp(-4.*t)),.7,r*.4,t,(1.-u)*1.3,
  GILT if b.salt%2 else CRIMSON,1.,b.salt,.09 if b.salt%3 else -.09)
 for i in 2:
  var rim:Vector3=b.on_ground(here+Basis(UP,yaw+i*PI*.86+.5)*Vector3(0.,0.,r*.86))
  Impact.spray(b,rim+UP*.5,1.2,.7,t,SUN,.34,b.salt+i*13)
