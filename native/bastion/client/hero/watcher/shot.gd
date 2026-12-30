# The raised bow of the fire rain and the shards of a critical or exploding arrow.
extends RefCounted
const Kit=preload("res://hero/watcher/kit.gd")
const Impact=preload("res://skills/impact.gd")
const UP=Vector3.UP
const LIT=Color("#ffe3b8")
const SOIL=Vector3(.15,.108,.07)

static func aim(p:Vector3,q:Vector3)->Vector3:
 return Vector3(q.x-p.x,0.,q.z-p.z).normalized()

## The bow is raised to the sky and the fire answers.
static func gather(b,p:Vector3,q:Vector3,t:float,life:float)->void:
 var way:=(aim(p,q)*.55+UP).normalized()
 var u:=clampf(t/life,0.,1.)
 var from:=p+UP*1.5+aim(p,q)*.35
 Kit.put(b,"arrow",from+way*(16.*maxf(0.,u-.45)),Kit.along(way,1.1,1.4),Color(1.05*smoothstep(0.,.4,u),t,b.salt%97,
  1.),Color(2.8,1.05,.22))
 Kit.motes(b,0,from+way*.8,1.1,1.1,t+.02,life+.05,b.salt,Color(2.8,1.,.25,1.1))
 b.lamp(p,Impact.LIGHT[Impact.SUN],3.4,2.*u)

## The splinters stand where they land, including the shards from a critical hit.
static func shatter(b,q:Vector3,r:float,t:float)->void:
 var seed:int=b.salt
 var core:=q+UP*.9
 var n:=6 if b.distant else 13
 for i in n:
  var v:=Kit.dice(b,i*17+3)
  var w:=Kit.dice(b,i*43+29)
  # Three handfuls and a few strays.
  var turn:float=seed+(i%3)*2.3+.95*v.x if i<10 else TAU*w.w
  var far:=r*(.22+.75*w.z)
  var flat:=Vector3(sin(turn),0.,cos(turn))
  var end:Vector3=b.on_ground(q+flat*far)+UP*.1
  var flight:=.13+.16*v.z
  var top:=.35+1.5*v.w*v.w
  var long:=.45+.5*w.w*w.w
  var u:=minf(1.,t/flight)
  var at:=core.lerp(end,u)+UP*top*4.*u*(1.-u)
  var way:=(end-core+UP*top*4.*(1.-2.*u)).normalized()
  var stuck:=t-flight
  if stuck<.55:
   Kit.put(b,"arrow",at-way*long*.7,Kit.along(way,long*.75,long),Color(1.1,t,posmod(seed+i,97),
    1.-smoothstep(.12+.2*v.z,.3+.25*v.z,stuck)),Kit.GOLD)
  if stuck<.16:
   var half:=minf(1.3,core.distance_to(at))*.5
   if half>.1:Kit.put(b,"gleam",at-way*half,Kit.along(way,.17,half),Color(0.,maxf(0.,stuck),posmod(seed+i,97),
    half*2./.09),Color(1.4,1.05,.6,.7))
  if stuck>0. and i%2==0:
   Kit.blast(b,end,.3+.35*w.z,0.,stuck,.5+.3*v.z,seed+i*7,Color(SOIL.x,SOIL.y,SOIL.z,.28),.7)
 Impact.spray(b,q+UP*.4,r*.7,r*.7,t,Impact.SUN,.6,seed)
 Kit.blast(b,q,r*.34,0.,t,.7,seed,Color(SOIL.x,SOIL.y,SOIL.z,.3),.7)
 b.tint=Color(.3,.24,.14)
 if t<1.2:Impact.Debris.toss(b,q,r*.5,t,Impact.SUN,1.2,seed,Impact.Debris.SCATTER,18,1.2,.8)
 b.tint=Color.WHITE
 if t<.08:Impact.glow(b,core,r*.32,r*.3,Impact.SUN,.6*(1.-t/.08),.8)
 b.lamp(q,LIT,r*1.4,1.6*exp(-t*14.))
