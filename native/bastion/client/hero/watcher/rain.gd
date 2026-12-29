# 火雨: one great star opens it, then burning stones of every size keep falling into the circle the rule burns.
# When a stone lands and where follows from the number of the stone, so any moment can be drawn on its own.
extends RefCounted
const Kit=preload("res://hero/watcher/kit.gd")
const Impact=preload("res://skills/impact.gd")
const UP=Vector3.UP
const SUN=Impact.SUN
## Seconds after the release at which the star strikes, its speed, and the stones a second for a circle of 4 m.
const LAND=.16
const FAST=40.
const RATE=8.5
const SPEED=31.
const FROM=19.
## The slant all of them come in on, and how much flatter their way is for each metre further back.
const FALL=Vector3(.78,-1.,.16)
const BEND=.014
const EARTH=Color(.13,.09,.06,.3)

static func below(way:Vector3)->Vector3:
 return (way*way.y-UP).normalized()

## A stone `d` metres before its mark: where it is and which way it flies there.
static func on_way(foot:Vector3,way:Vector3,d:float)->Array:
 var down:=below(way)
 return [foot-way*d+down*BEND*d*d,(way-down*2.*BEND*d).normalized()]

static func tail(b,at:Vector3,way:Vector3,rho:float,speed:float,passed:float,long:float,soot:float,heat:float,
 seed:int)->void:
 var cap:=rho*1.4
 var half:=(long+cap)*.5
 var sag:=BEND*long*long*.5
 var side:=way.cross(UP).normalized()
 var down:=below(way)
 Kit.put(b,"tail",at+way*(cap-half)+down*sag,Basis(side*rho*2.35,down*(rho*2.35+sag),way*half),Color(maxf(passed,0.),
  long,posmod(seed,97),speed),Color(rho,heat,cap,soot))

static func rock(b,at:Vector3,way:Vector3,rho:float,spin:float,heat:float,front:float,seed:int,small:=false)->void:
 var axis:=Basis(Vector3(sin(seed*1.7),.4,cos(seed*2.3)).normalized(),spin+seed)
 var shape:=Vector3(1.,1.16+.2*sin(seed*3.1),.92)*rho*1.12
 Kit.put(b,("shard%d" if small else "rock%d")%posmod(seed,2),at,axis.scaled_local(shape),Color(heat,0.,
  posmod(seed,97),front),Color(way.x,way.y,way.z))

## Pieces of a stone that broke on the ground: they fly, skid, lie there glowing, go dark and sink in.
static func shards(b,p:Vector3,rho:float,a:float,n:int,seed:int,stay:=1.5)->void:
 for i in ceili(n*.5) if b.distant else n:
  var v:=Kit.dice(b,seed+i*29)
  var w:=Kit.dice(b,seed*3+i*53+7)
  var sunk:=smoothstep(stay+.4*w.z,stay+.8+.4*w.z,a)
  if sunk>=1.:continue
  var turn:=TAU*(i+.9*v.w)/n+seed
  # The slant throws most of them on in the way the stone came.
  var out:=Vector3(sin(turn),0.,cos(turn))*(1.+2.1*v.z)+Vector3(FALL.x,0.,FALL.z)*1.3
  var lift:=2.4+3.2*w.w
  var air:=lift/8.5
  var fly:=minf(a,air)
  var skid:=.16*(1.-exp(-7.*maxf(0.,a-air)))
  var size:=rho*(.2+.24*w.z*w.z)
  var at:Vector3=p+out*(rho+.35)*1.1*(fly+skid)
  at.y=b.floor_at(at)+lift*fly-8.5*fly*fly+size*(.55-1.9*sunk)
  rock(b,at,FALL,size,(fly+skid*.5)*(9.+8.*v.w),(.55+.45*w.w)*exp(-a*1.05),0.,seed+i*3,true)

## The great star, from the moment the archer looks up. `t` counts from the release.
static func star(b,q:Vector3,r:float,t:float)->void:
 var way:=FALL.normalized()
 var rho:=minf(.66,r*.2)
 var a:=t-LAND
 if a<0.:
  var where:=on_way(q+UP*rho*.4,way,-a*FAST)
  rock(b,where[0],where[1],rho,t*8.,1.,1.,3)
  tail(b,where[0],where[1],rho,FAST,0.,10.,1.,1.1,b.salt)
  b.lamp(where[0]-UP*r*.5,Impact.LIGHT[SUN],r*2.4,4.*smoothstep(-.42,-.05,a)+1.)
  return
 if a<.55:tail(b,q,way,rho,FAST,a,10.,.8,.7,b.salt)

static func rain(b,q:Vector3,r:float,t:float,life:float)->void:
 star(b,q,r,t)
 var rest:=1.7
 var a:=t-LAND
 if a>=0.:
  strike(b,q,r,a,life)
  var hot:=smoothstep(0.,1.1,a)*(1.-smoothstep(life-.4,life+1.2,t))
  Kit.put(b,"char",q,Basis.from_scale(Vector3(r,1.,r)),Color(hot,a,posmod(b.salt,97),t/(life+rest)),Color(1.,0.,0.))
 stones(b,q,r,t,life)
 # A few fires that have taken hold, low enough to look over.
 var n:=2 if b.distant else 4
 for i in n:
  var v:=Kit.dice(b,i*23+5)
  var born:=LAND+.3+.7*i*v.z
  var turn:=TAU*(i+.7*v.w)/n
  var at:Vector3=b.on_ground(q+Vector3(sin(turn),0.,cos(turn))*r*(.5+.35*v.z))
  var k:=smoothstep(born,born+.5,t)*(1.-smoothstep(life-.5+.5*v.w,life+.5+.9*v.w,t))
  k*=.45+.25*sin(t*(1.1+v.w)+i*2.1)
  Kit.pyre(b,at,r*(.15+.08*v.w),.55+.3*v.z,k,t,i*7+b.salt)
 var flicker:=3.1+.5*sin(t*17.)+.4*sin(t*29.+1.)
 b.lamp(q,Impact.LIGHT[SUN],r*2.1,flicker*smoothstep(LAND,LAND+.4,t)*(1.-smoothstep(life-.3,life+1.,t)))

static func strike(b,q:Vector3,r:float,a:float,life:float)->void:
 var seed:int=b.salt
 Kit.blast(b,q,r*.5,1.1,a,.42,seed,Color(.08,.06,.046,.5),.85)
 Kit.blast(b,q+Vector3(.5,0.,.25)*r*.4,r*.32,1.,a-.03,.42,seed+31,Color(.08,.06,.046,.5),.8)
 for i in 3 if b.distant else 7:
  var v:=Kit.dice(b,i*41+7)
  var turn:=(i+.9*v.w)*TAU/7.+seed
  var out:=r*(.25+(.25+.4*v.z)*(1.-exp(-5.*a)))
  Kit.blast(b,b.on_ground(q+Vector3(sin(turn),0.,cos(turn))*out),r*(.16+.14*v.w),0.,a-.03-.04*v.z,.7+.4*v.w,seed+i*9,
   EARTH,.62)
 Impact.spray(b,q,r*1.05,r*1.1,a,SUN,.9,seed)
 soil(b,q,r*.62,a,1.5,seed,27)
 shards(b,q,minf(.66,r*.2),a,13,seed,2.1)
 Kit.put(b,"char",q,Basis.from_scale(Vector3.ONE*r*.5),Color(1.25*exp(-a*.9),a+.05,posmod(seed+3,97),a/(life+1.4)),
  Color(0.,0.,0.))
 b.lamp(q,Impact.LIGHT[SUN],r*2.6,10.*exp(-9.*a))

## Clods of the ground itself, dark and cold.
static func soil(b,p:Vector3,r:float,a:float,life:float,seed:int,n:int)->void:
 b.tint=Color(.2,.17,.12)
 if a<life:Impact.Debris.toss(b,p,r,a,SUN,life,seed,Impact.Debris.SCATTER,n,1.15,.85)
 b.tint=Color.WHITE

static func stones(b,q:Vector3,r:float,t:float,life:float)->void:
 var rate:=RATE*r*r/16.*(.55 if b.distant else 1.)
 var first:=maxi(0,floori((t-2.3)*rate)-2)
 var last:=mini(ceili((t+FROM/SPEED)*rate)+1,floori((life-.1)*rate))
 for i in range(first,last+1):
  var v:=Kit.dice(b,i*47)
  var w:=Kit.dice(b,i*83+19)
  # A crowd at once, then a gap: the falls bunch up instead of keeping time.
  var land:=LAND+.1+(i+2.4*(v.w-.5)+1.1*sin(i*.83+b.salt))/rate
  if land<LAND+.07 or land>life-.05:continue
  var turn:=TAU*w.w+.7*i
  var big:=v.z*v.z*v.z
  var rho:=.15+.1*w.z+.36*big
  var foot:Vector3=b.on_ground(q+Vector3(sin(turn),0.,cos(turn))*(r-rho*2.)*sqrt(w.z)*.97)
  var way:=(FALL+Vector3(v.x,0.,v.y)*.13).normalized()
  var a:=t-land
  var seed:int=b.salt+i*13
  var long:=2.6+11.*rho
  if a<0.:
   var far:=-a*SPEED
   if far>FROM:continue
   var where:=on_way(foot,way,far)
   var enter:=minf(1.,(FROM-far)/2.5)
   rock(b,where[0],where[1],rho*enter,t*(8.+5.*w.w),1.,1.,seed)
   tail(b,where[0],where[1],rho*(.6+.4*enter),SPEED,0.,long*(.3+.7*enter),.8,1.,seed)
   continue
  if a<.4:tail(b,foot,way,rho,SPEED,a,long,.7,.6,seed)
  impact(b,foot,rho,big,a,seed)

static func impact(b,p:Vector3,rho:float,big:float,a:float,seed:int)->void:
 var r:=.45+rho*2.6
 Kit.blast(b,p,r*.8,1.05,a,.24+.16*big,seed,Color(.075,.055,.042,.45),.85)
 # Soil goes up in a fan, thrown on the way the stone came.
 var on:=Vector3(FALL.x,0.,FALL.z)
 for i in 1 if b.distant else 3:
  var v:=Kit.dice(b,seed+i*17)
  var way:=(on+Vector3(v.x,0.,v.y)*.9)*(.35+.9*(1.-exp(-6.*a)))*r
  Kit.blast(b,b.on_ground(p+way*.6)+UP*.25*r*(1.-exp(-7.*a)),r*(.42+.3*v.w),0.,a-.02*i,.45+.35*v.z,seed+i*5,EARTH,.8)
 Impact.spray(b,p,r*1.3,r*1.3,a,SUN,.55,seed)
 soil(b,p,r*.9,a,1.1,seed,6 if b.distant else 12)
 shards(b,p,rho,a,3+roundi(5.*big+rho*4.),seed)
 Kit.put(b,"char",p,Basis.from_scale(Vector3.ONE*r*.85),Color(1.1*exp(-a*1.7),a+.05,posmod(seed,97),a/2.25),
  Color(0.,0.,0.))

## The talent's star: the whole circle breaks open where the great stone struck.
static func crash(b,q:Vector3,r:float,t:float)->void:
 var a:=t-LAND
 if a<0.:return
 var seed:int=b.salt
 Impact.ridge(b,q,r*.96,a,SUN,1.9,seed,.85)
 shards(b,q,minf(.66,r*.2),a,16,seed+77,1.2)
 Impact.heave(b,q,r*.8,a,seed+9)
 for i in 3 if b.distant else 8:
  var turn:=i*TAU/8.+seed*.3
  var at:Vector3=b.on_ground(q+Vector3(sin(turn),0.,cos(turn))*r*.68)
  Kit.blast(b,at,r*.3,.95,a-.05-.03*(i%3),.45,seed+i*17,Color(.08,.06,.046,.4),.8)
 Kit.put(b,"char",q,Basis.from_scale(Vector3(r,1.,r)),Color(1.3*exp(-a*1.1),a,posmod(seed,97),a/2.4),Color(0.,0.,0.))
 Impact.spray(b,q,r*1.3,r*1.1,a,SUN,1.2,seed+3)
 b.lamp(q,Impact.LIGHT[SUN],r*3.2,10.*exp(-4.*a))
