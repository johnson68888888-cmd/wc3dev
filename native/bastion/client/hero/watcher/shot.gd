# 穿刺箭: an arrow of light that is seen to fly the whole line, ploughs it and leaves the air torn behind it.
extends RefCounted
const Kit=preload("res://hero/watcher/kit.gd")
const Impact=preload("res://skills/impact.gd")
const UP=Vector3.UP
const FLIGHT=.17
const LONG=3.1
## Where the arrow lies on the bow: metres over the ground and before the archer.
const HIGH=1.5
const REACH=.55
const LIT=Color("#ffe3b8")
const SOIL=Vector3(.15,.108,.07)

static func aim(p:Vector3,q:Vector3)->Vector3:
 return Vector3(q.x-p.x,0.,q.z-p.z).normalized()

## The arrow grows on the string from the nock to the point while light runs into its head.
static func nock(b,p:Vector3,q:Vector3,t:float,life:float)->void:
 var way:=aim(p,q)
 if way==Vector3.ZERO:return
 var u:=clampf(t/life,0.,1.)
 var pull:=REACH-.4*smoothstep(0.,.85,u)
 var nock_at:=p+UP*HIGH+way*(pull-.5)
 var long:=1.5
 Kit.put(b,"arrow",nock_at,Kit.along(way,long*.8,long),Color(1.05*smoothstep(0.,.75,u),t,b.salt%97,.35+.65*u),Kit.GOLD)
 Kit.motes(b,0,nock_at+way*long*.85,1.3,1.3,t+.02,life+.06,b.salt,Color(2.4,1.7,.8,1.2))
 b.lamp(p+way,LIT,3.6,2.4*u)

## The bow is raised to the sky and the fire answers.
static func gather(b,p:Vector3,q:Vector3,t:float,life:float)->void:
 var way:=(aim(p,q)*.55+UP).normalized()
 var u:=clampf(t/life,0.,1.)
 var from:=p+UP*1.5+aim(p,q)*.35
 Kit.put(b,"arrow",from+way*(16.*maxf(0.,u-.45)),Kit.along(way,1.1,1.4),Color(1.05*smoothstep(0.,.4,u),t,b.salt%97,
  1.),Color(2.8,1.05,.22))
 Kit.motes(b,0,from+way*.8,1.1,1.1,t+.02,life+.05,b.salt,Color(2.8,1.,.25,1.1))
 b.lamp(p,Impact.LIGHT[Impact.SUN],3.4,2.*u)

static func bolt(b,from:Vector3,way:Vector3,span:float,t:float,flight:float,long:float,wide:float,seed:int)->void:
 var speed:=span/flight
 var flown:=minf(t*speed,span)
 var after:=maxf(0.,t-flight)
 if t<flight+.03:
  Kit.put(b,"arrow",from+way*(flown-long*.75),Kit.along(way,long*.75,long),Color(1.1,t,posmod(seed,97),
   1.-smoothstep(flight,flight+.03,t)),Kit.GOLD)
 if after<.62 and flown>.2:
  var half:=flown*.5
  Kit.put(b,"gleam",from+way*half,Kit.along(way,wide,half),Color(0.,after,posmod(seed,97),speed),Color(1.5,1.12,.6,1.))

static func pierce(b,p:Vector3,q:Vector3,r:float,t:float)->void:
 var way:=aim(p,q)
 var span:=Vector2(q.x-p.x,q.z-p.z).length()
 if span<.1:return
 var seed:int=b.salt
 var from:=p+UP*HIGH+way*REACH
 var to:=q+UP*.55
 var fly:=from.direction_to(to)
 bolt(b,from,fly,from.distance_to(to),t,FLIGHT,LONG,r*1.05,seed)
 var u:=clampf(t/FLIGHT,0.,1.)
 b.lamp(from.lerp(to,u)-UP*.6,LIT,4.2,1.3*Kit.window(t,.1,.42))
 if t<1.7:
  Kit.put(b,"furrow",(p+q)*.5,Kit.strip(way,r*.62,span*.5),Color(t,FLIGHT,seed%97,1.7))
 if t<.6:
  Kit.sunlit(b,from,1.9,1.2*exp(-t*14.),t,1.,seed)
 var side:=way.cross(UP)
 var n:=5 if b.distant else 13
 for i in n:
  var v:=Kit.dice(b,i*29)
  var f:=(i+.8+1.5*v.z)/(n+1.4)
  var a:=t-f*FLIGHT
  if a<=0.:continue
  var hand:=signf(v.x)
  var at:Vector3=b.on_ground(p+way*span*f+side*hand*(.15+(.5+.7*v.w)*(1.-exp(-a*5.))))
  Kit.blast(b,at,.6+.75*v.w*v.w,0.,a,.6+.6*v.z,seed+i*11,Color(SOIL.x,SOIL.y,SOIL.z,.2),.62)
  # Clods out of the trench stay dark: it was cut by light, not burnt.
  b.tint=Color(.25,.2,.12)
  if a<1.:Impact.Debris.toss(b,b.on_ground(p+way*span*f),r*.95,a,Impact.SUN,1.2,seed+i*7,Impact.Debris.SCATTER,12,1.1,
   .9)
  b.tint=Color.WHITE
 land(b,q,r,t-FLIGHT,seed)

static func land(b,q:Vector3,r:float,a:float,seed:int)->void:
 if a<=0.:return
 Kit.sunlit(b,q,r*1.9,1.3*exp(-a*7.),a,1.,seed)
 Impact.spray(b,q,r*1.7,r*1.7,a,Impact.SUN,.8,seed)
 Kit.blast(b,q,r*1.05,0.,a,1.1,seed,Color(SOIL.x,SOIL.y,SOIL.z,.42),.8)
 b.tint=Color(.3,.24,.14)
 if a<1.5:Impact.Debris.toss(b,q,r*1.3,a,Impact.SUN,1.5,seed,Impact.Debris.SCATTER,27,1.2,1.)
 b.tint=Color.WHITE

## 贯穿 and a critical shot: the arrow breaks on its mark. Its splinters are thrown up in handfuls, come down where they
## may and stand in the ground for a moment.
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
