# 火雨: one great star opens it, then burning stones of every size keep falling into the circle the rule burns.
# When a stone lands and where follows from the number of the stone, so any moment can be drawn on its own.
extends RefCounted
const Kit=preload("res://hero/watcher/kit.gd")
const Impact=preload("res://skills/impact.gd")
const UP=Vector3.UP
const SUN=Impact.SUN
## Seconds after the release at which the star strikes, its speed, and the stones a second for a circle of 4 m.
const LAND=.16
const FAST=42.
const RATE=10.
const SPEED=29.
const FROM=16.
## The wind all of them come down on.
const LEAN=.45
const FALL=Vector3(.33,-1.,.24)
const EARTH=Color(.13,.09,.06,.3)

static func tail(b,at:Vector3,way:Vector3,rho:float,speed:float,passed:float,long:float,soot:float,heat:float,seed:int)->void:
 var cap:=rho*1.5
 var wide:=rho*(2.1+1.9*sqrt(clampf(passed+long/speed,0.,1.)))
 var half:=(long+cap)*.5
 Kit.put(b,"tail",at+way*(cap-half),Kit.along(way,wide,half),Color(0.,maxf(passed,0.),posmod(seed,97),speed),Color(rho,soot,heat,cap))

static func rock(b,at:Vector3,way:Vector3,rho:float,spin:float,heat:float,front:float,seed:int)->void:
 var axis:=Basis(Vector3(sin(seed*1.7),.4,cos(seed*2.3)).normalized(),spin+seed)
 var shape:=Vector3(1.,1.18+.3*sin(seed*3.1),.9)*rho
 Kit.put(b,"hot%d"%(posmod(seed,2)),at,axis.scaled_local(shape),Color(heat,0.,posmod(seed,97),front),Color(way.x,way.y,way.z))

## The great star, from the moment the archer looks up. `t` counts from the release.
static func star(b,q:Vector3,r:float,t:float)->void:
 var way:=FALL.normalized()
 var rho:=r*.21
 var a:=t-LAND
 if a<0.:
  var at:=q-way*(-a*FAST)+UP*rho*.4
  rock(b,at,way,rho,t*7.,1.,1.,3)
  tail(b,at,way,rho,FAST,0.,11.,1.,1.15,b.salt)
  b.lamp(at-UP*r*.5,Impact.LIGHT[SUN],r*3.2,7.*smoothstep(-.42,-.05,a)+1.)
  # The ground reddens under it before it is there.
  Kit.sunlit(b,q,r*.6,.22*smoothstep(-.3,0.,a),t,1.,b.salt,Color(1.5,.5,.14))
  return
 if a<.8:tail(b,q,way,rho,FAST,a,10.,.8,.6,b.salt)

static func rain(b,q:Vector3,r:float,t:float,life:float)->void:
 star(b,q,r,t)
 var rest:=1.7
 var a:=t-LAND
 if a>=0.:
  strike(b,q,r,a,life)
  var hot:=smoothstep(0.,1.1,a)*(1.-smoothstep(life-.4,life+1.2,t))
  Kit.put(b,"char",q,Basis.from_scale(Vector3(r,1.,r)),Color(hot,a,posmod(b.salt,97),t/(life+rest)),Color(1.,0.,0.))
 stones(b,q,r,t,life)
 # Fire that has taken hold, most of it towards the rim of the circle.
 var n:=3 if b.distant else 7
 for i in n:
  var v:=Kit.dice(b,i*23+5)
  var born:=LAND+.25+.5*i*v.z
  var turn:=TAU*(i+.7*v.w)/n
  var at:Vector3=b.on_ground(q+Vector3(sin(turn),0.,cos(turn))*r*(.45+.38*v.z))
  var k:=smoothstep(born,born+.5,t)*(1.-smoothstep(life-.5+.5*v.w,life+.5+.9*v.w,t))
  k*=.5+.25*sin(t*(1.1+v.w)+i*2.1)
  Kit.pyre(b,at,r*(.2+.12*v.w),.85+.45*v.z,k,t,i*7+b.salt)
 var flicker:=3.1+.5*sin(t*17.)+.4*sin(t*29.+1.)
 b.lamp(q,Impact.LIGHT[SUN],r*2.1,flicker*smoothstep(LAND,LAND+.4,t)*(1.-smoothstep(life-.3,life+1.,t)))

static func strike(b,q:Vector3,r:float,a:float,life:float)->void:
 var seed:int=b.salt
 Kit.blast(b,q,r*.74,1.12,a,.95,seed,Color(.08,.06,.046,.7))
 Kit.blast(b,q+Vector3(.5,0.,.35)*r*.5,r*.42,1.,a-.05,.9,seed+31)
 Kit.blast(b,q-Vector3(.5,0.,.1)*r*.5,r*.4,1.,a-.08,.85,seed+57)
 for i in 0 if b.distant else 7:
  var v:=Kit.dice(b,i*41+7)
  var turn:=(i+.9*v.w)*TAU/7.+seed
  var out:=r*(.35+(.25+.35*v.z)*(1.-exp(-5.*a)))
  Kit.blast(b,b.on_ground(q+Vector3(sin(turn),0.,cos(turn))*out),r*(.24+.2*v.w),0.,a-.03-.04*v.z,1.1+.5*v.w,seed+i*9,EARTH,.75)
 Impact.spray(b,q,r*1.05,r*1.25,a,SUN,1.25,seed)
 Impact.spray(b,q,r*.7,r*1.7,a-.04,SUN,1.1,seed+5)
 Impact.ridge(b,q,r*.42,a,SUN,1.75,seed+9,.78)
 Impact.scatter(b,q,r*.72,a,SUN,1.6,seed,.95,.75)
 Kit.put(b,"char",q,Basis.from_scale(Vector3.ONE*r*.56),Color(1.25*exp(-a*.75),a+.05,posmod(seed+3,97),a/(life+1.4)),Color(0.,0.,0.))
 b.lamp(q,Impact.LIGHT[SUN],r*3.,13.*exp(-5.*a))
 # What is left of the star lies in its crater and goes dark.
 var sunk:=smoothstep(1.6,2.6,a)
 if sunk<1.:
  for i in 4:
   var v:=Kit.dice(b,i*31)
   var at:Vector3=b.on_ground(q+Vector3(v.x,0.,v.y)*r*(.05+.13*i*v.z))
   rock(b,at+UP*r*(.04-.2*sunk),FALL,r*(.12-.018*i),i*1.3,.95*exp(-a*.7),0.,i+seed)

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
  var rho:=.13+.29*big+.05*w.z
  var foot:Vector3=b.on_ground(q+Vector3(sin(turn),0.,cos(turn))*(r-rho*2.)*sqrt(w.z)*.97)
  var bend:=.7+.6*(v.z-.5)
  var way:=Vector3(LEAN*cos(bend),-1.,LEAN*sin(bend)).normalized()
  var a:=t-land
  var seed:int=b.salt+i*13
  if a<0.:
   var far:=-a*SPEED
   if far>FROM:continue
   var at:=foot-way*far
   var enter:=minf(1.,(FROM-far)/2.5)
   rock(b,at,way,rho*enter,t*(9.+4.*w.w),1.,1.,seed)
   tail(b,at,way,rho*(.6+.4*enter),SPEED,0.,(3.4+4.*big)*enter,.35,1.,seed)
   continue
  if a<.42:tail(b,foot,way,rho,SPEED,a,3.4+4.*big,.3,.4,seed)
  impact(b,foot,rho,big,a,seed)

static func impact(b,p:Vector3,rho:float,big:float,a:float,seed:int)->void:
 var r:=rho*(3.3+.8*big)
 Kit.blast(b,p,r,1.,a,.42+.4*big,seed,Color(.075,.055,.042,.7))
 Impact.spray(b,p,r*1.5,r*1.7,a,SUN,.75,seed)
 if a<.9:Impact.Debris.toss(b,p,r*1.1,a,SUN,1.1,seed,Impact.Debris.SCATTER,6 if b.distant else 11,.9,1.)
 Kit.put(b,"char",p,Basis.from_scale(Vector3.ONE*r*.95),Color(1.1*exp(-a*1.5),a+.05,posmod(seed,97),a/2.25),Color(0.,0.,0.))
 if big>.12 and a>.05:
  Kit.pyre(b,p,r*(.62+.3*big),.6+1.1*big,smoothstep(.05,.3,a)*(1.-smoothstep(.7+.5*big,1.5+.6*big,a)),a,seed)
 var sunk:=smoothstep(.9,1.7,a)
 if sunk<1. and big>.05:rock(b,p+UP*rho*(.1-1.3*sunk),FALL,rho*.72,0.,.9*exp(-a*1.7),0.,seed)

## The talent's star: the whole circle breaks open where the great stone struck.
static func crash(b,q:Vector3,r:float,t:float)->void:
 var a:=t-LAND
 if a<0.:return
 var seed:int=b.salt
 Impact.ridge(b,q,r*.96,a,SUN,1.9,seed,.85)
 Impact.heave(b,q,r*.8,a,seed+9)
 for i in 3 if b.distant else 8:
  var turn:=i*TAU/8.+seed*.3
  var at:Vector3=b.on_ground(q+Vector3(sin(turn),0.,cos(turn))*r*.68)
  Kit.blast(b,at,r*.36,.95,a-.05-.012*(i%3),.95,seed+i*17)
 Kit.put(b,"char",q,Basis.from_scale(Vector3(r,1.,r)),Color(1.3*exp(-a*1.1),a,posmod(seed,97),a/2.4),Color(0.,0.,0.))
 Impact.spray(b,q,r*1.3,r*1.1,a,SUN,1.2,seed+3)
 b.lamp(q,Impact.LIGHT[SUN],r*3.2,10.*exp(-4.*a))
