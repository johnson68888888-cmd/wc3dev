# 武器觉醒: the day goes dark round the hero, the light of the ground winds into the weapon he raises, and at the blow it
# breaks free in his own way: daybreak and wings, a hammer that splits the earth, three crimson moons, a crown of ice.
extends RefCounted
const Kit=preload("res://hero/watcher/kit.gd")
const Dawn=preload("res://hero/watcher/dawn.gd")
const Blade=preload("res://hero/blade/blade.gd")
const Ice=preload("res://hero/frost/ice.gd")
const Impact=preload("res://skills/impact.gd")
const UP=Vector3.UP
## Seconds until the blow (src/hero/vow.rs), its radius, and how far off the light is drawn from, metres.
const BLOW=.8
const R=4.6
const REACH=4.4
const HUE=[Color(2.4,1.6,.6),Color(2.3,.85,.22),Color(2.4,.3,.16),Color(.5,1.3,2.5)]
const LAMP=[Color("#ffd58a"),Color("#ff8a35"),Color("#ff4a30"),Color("#6cc4ff")]
## Where the weapon is held before the blow: metres up and ahead.
const HOLD=[Vector2(1.55,.55),Vector2(1.6,.5),Vector2(1.85,.45),Vector2(2.,.4)]
## Which dusk falls: brown, blue or red.
const DUSK=[0,0,2,1]

static func setup(b)->void:
 b.layer("streams",preload("res://fire/hearth.gd").strips(44,18),preload("res://hero/vow/streams.gdshader"),8,4)
 var veil:=ShaderMaterial.new()
 veil.shader=preload("res://deeds/lords_veil.gdshader")
 veil.render_priority=-90
 b.add_layer("gloom",QuadMesh.new(),veil,4,false)

static func draw(b,k:int,q:Vector3,t:float)->void:
 var a:=t-BLOW
 var dark:=smoothstep(0.,BLOW*.8,t)*(1.-smoothstep(.1,1.5,a))
 if dark>.01:b.emit("gloom",Vector3(q.z,DUSK[k],0.),Basis(Vector3(q.x,15.,0.),Vector3(q.z,t,0.),Vector3(q.x,.85*dark,0.)),Color.WHITE)
 var seed:int=b.salt
 var tip:Vector3=q+UP*HOLD[k].x+Basis(UP,yaw_of(b,q))*Vector3(0.,0.,HOLD[k].y)
 if a<0.:gather(b,k,q,tip,t)
 else:
  Kit.motes(b,3,q,1.15,3.1,a,1.7,seed+3,Color(HUE[k],1.1))
  Kit.motes(b,1,q,R*.8,2.4,a-.1,1.7,seed+9,Color(HUE[k],1.))
 match k:
  0:
   if a<0.:Dawn.wings(b,q,a)
   else:Dawn.dawn(b,q,R,a)
  1:forge(b,q,a)
  2:moons(b,q,a)
  3:crown(b,q,a)
 b.tint=Color.WHITE

static func yaw_of(b,q:Vector3)->float:
 var h=b.world.current.leader
 return h.yaw if h!=null and Vector2(h.x-q.x,h.z-q.z).length()<2. else 0.

static func gather(b,k:int,q:Vector3,tip:Vector3,t:float)->void:
 var u:=t/BLOW
 for i in 2:
  b.tint=HUE[k]*(1.-.35*i)
  b.emit("streams",q,Basis(tip-q,UP,Vector3.BACK),Color(t,BLOW,(b.salt+i*29)%97,REACH*(1.-.3*i)))
 b.tint=Color.WHITE
 Kit.motes(b,0,tip,1.5,1.3,t,BLOW+.05,b.salt,Color(HUE[k],1.))
 Kit.sunlit(b,q,REACH*(1.-.55*u*u),.55*u,t,1.,b.salt,Color(HUE[k])*.5)
 b.lamp(tip,LAMP[k],7.,4.5*u*u)

static func forge(b,q:Vector3,a:float)->void:
 if a<0.:return
 b.iron.stomp(b,q,R,a,1.)
 Kit.motes(b,2,q+UP*.4,R*.9,3.2,a,1.1,b.salt+5,Color(HUE[1],1.5))
 Kit.motes(b,2,q+UP*.3,R*.6,4.4,a-.05,1.3,b.salt+15,Color(HUE[1],1.3))

## Three great cuts, each across the one before, and the ground opens under them.
static func moons(b,q:Vector3,a:float)->void:
 var yaw:=yaw_of(b,q)
 for i in 3:
  var own:=a-.11*i
  if own<0.:continue
  var u:=minf(own/.55,1.)
  var out:=1.-pow(1.-u,3.)
  var turn:float=yaw+[.35,-.4,0.][i]
  var hue:Color=[Blade.CRIMSON,Blade.EMBER,Blade.CRIMSON][i]
  Blade.gust(b,q+UP*(1.1+.25*i),R*lerpf(.45,1.12,out),turn,1.15-.1*i,R*(.36+.12*out),own,(1.-u)*1.7,hue,1.,b.salt+i*9,-.1,[.55,-.6,.05][i])
  Blade.gust(b,q+UP*.8,R*lerpf(.35,.95,out),turn+PI,1.,R*.3,own,(1.-u),hue,1.,b.salt+i*9+4,-.1,[-.35,.4,0.][i])
 if a<0.:return
 for i in 6:
  var v:=Kit.dice(b,i*5+2)
  var way:=Basis(UP,yaw+TAU*(i+.4*v.x)/6.)*Vector3.BACK
  Blade.scar(b,b.on_ground(q+way*R*.16),b.on_ground(q+way.rotated(UP,.3)*R*(.7+.35*v.y)),.24,a-.03*i,2.,1.2,b.salt+i*11)
 Blade.dust(b,q,R*1.05,a,1.,b.salt)
 Impact.spray(b,q+UP*.5,R,R*.5,a,Impact.SUN,.8,b.salt)
 b.stones(q,R*.9,a,Impact.SUN,34,.75,.8)
 b.lamp(q,LAMP[2],R*1.8,6.5*exp(-5.*a))

static func crown(b,q:Vector3,a:float)->void:
 if a<0.:
  Ice.rime(b,q,3.6*(1.+a),a+BLOW,3.,b.salt%97)
  return
 Ice.rime(b,q,R*1.05,a+BLOW,3.,b.salt%97)
 Ice.nova(b,q,R,a,.95,b.salt%997,1.4)
 b.cold.wall(b,q,1.3,1.3,a,1.9,b.salt%997,1.2)
 b.cold.souls(b,q,R*.6,3.4,a,1.9,0,b.salt)
 Ice.chips(b,q,R*.9,3.,.2,1.2,a,b.salt%997,1.2)
 b.lamp(q,LAMP[3],R*1.8,5.5*exp(-3.5*a))
