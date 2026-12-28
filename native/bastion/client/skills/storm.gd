# An electrified blade, a wave across the ground and successive discharges into the moving front.
extends RefCounted
const Book=preload("res://skills/book.gd")
const Impact=preload("res://skills/impact.gd")
const Stroke=preload("res://skills/return_stroke.gd")
const Bolt=preload("res://skills/leader.gd")
const UP=Vector3.UP
const ARC=Impact.ARC

static func setup(b)->void:
 b.layer("flashover",b.parts(1043),preload("res://skills/flashover.gdshader"),18,2,b.parts(321))
 b.layer("wake_arc",b.bands(12,136,10),preload("res://skills/wake_arc.gdshader"),24,4,b.bands(7,51,4))
 b.layer("draw",b.sheet(127,18),preload("res://skills/draw.gdshader"),24,4)

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,hand:Vector3,tip:Vector3)->void:
 var dir:=Vector3(q.x-p.x,0.,q.z-p.z).normalized()
 if dir==Vector3.ZERO:dir=Vector3.RIGHT
 var side:=dir.cross(UP)
 var seed:int=b.salt
 b.tint*=Color(.639,.691,.793)
 if t<.24:
  var grip:=hand if hand.is_finite() else p+UP*r*.19
  var point:=tip if tip.is_finite() else grip+(dir*.19+side*.24)*r
  charge(b,grip,point,r,t,seed)
 if t>=-.07 and t<.54:sweep(b,p,q,r,t,dir,side,seed)
 if t<0.:return
 if t<.68:shock(b,p,r,t,dir,side,seed)
 if t<1.35 and not b.distant:throw_chips(b,p,r,t,dir,side,seed)
 if t<1.84:front(b,p,q,r,t,dir,side,seed)
 var beats:Array=Book.ROWS.storm.after
 if t>beats[0] and t<beats[-1]+.16:web(b,p,q,r,t,seed+73,dir,side)
 for j in beats.size():
  var a:float=t-beats[j]
  if j==beats.size()-1:
   Stroke.finale(b,q,r,a,seed+101,dir,side)
   return
  if a<-.047 or a>1.17:continue
  fork(b,p,q,r,a,seed+41*j,dir,side,j)

static func charge(b,hand:Vector3,tip:Vector3,r:float,t:float,seed:int)->void:
 var k:=smoothstep(-.48,-.21,t)*(1.-smoothstep(-.026,.233,t))
 for i in 4:
  var v:Vector4=b.randoms[(i+seed)%b.randoms.size()]
  var x:=tip+Vector3(v.x,.19,v.y)*r*.027
  Bolt.strike(b,hand,x,r*.0027,t,k*1.24,seed+i,.68)
  if i>0:
   var p:=tip+Vector3(v.x,.43*v.x,v.y)*r*(.074+.091*v.w)
   Bolt.strike(b,tip,p,r*.0018,t,k*.86,i*4+seed)
 Impact.glow(b,tip,r*.287,r*.23,ARC,k*.94,.89)
 Impact.glow(b,hand.lerp(tip,.44),r*.36,r*.28,ARC,k*.51)
 if t>=0.:Impact.radial(b,tip,r*.78,r*.219,t,ARC,.243,seed+36)
 b.lamp(hand-UP*.46,Impact.LIGHT[ARC]*b.tint,r*.56,3.1*k)

static func sweep(b,p:Vector3,q:Vector3,r:float,t:float,dir:Vector3,side:Vector3,seed:int)->void:
 var f:=smoothstep(-.067,.063,t)
 var width:=r*(.091+1.26*f)*(.596+.404*smoothstep(.043,.071,t))
 var centre:=p.lerp(q,.067+1.816*smoothstep(-.013,.243,t))-side*r*.473*(1.-f)
 var y:=r*(.217+.159*smoothstep(.0,.161,t)-.207*smoothstep(.21,.481,t))
 var at:=centre+UP*y
 var opening:=1.-smoothstep(.069,.18,t)
 if opening>.01:
  Bolt.strike(b,at+UP*r*.91-side*r*.387,at,r*.0143,t,opening*2.41,seed+71,.973)
  Impact.glow(b,at-side*r*.307,r*.497,r*.512,ARC,.84*opening)
 var k:=sqrt(f)*(1.-smoothstep(.216,.493,t))
 k*=1.+.246*exp(-pow((t-.081)*22.,2.))-.217*smoothstep(.076,.158,t)
 var axis:=Basis(dir*r,UP*r,side*width)
 b.emit("draw",at,axis,Color(0.,t,seed%509,k*.971))
 var ends:=at+UP*.042*r
 for i in [-1.,1.]:
  var far:Vector3=ends+side*width*i
  var a:int=seed+int(i)*13
  Bolt.strike(b,at,far,r*.0097,t,k*2.147,a,.48)
  Bolt.strike(b,at,far+dir*r*.26,r*.0043,t,k*1.41,a+1,.65)
 Impact.glow(b,at,r*2.47,r*.649,ARC,k*(.319+.46*(1.-smoothstep(.0,.041,t))),.781)
 b.lamp(centre,Impact.LIGHT[ARC]*b.tint,r*1.78,k*4.77)

# The first discharge runs around the caster. Its leading edge opens onto the target-facing fan.
static func shock(b,p:Vector3,r:float,t:float,dir:Vector3,side:Vector3,seed:int)->void:
 var force:=.593*smoothstep(.091,.284,t)*(1.-smoothstep(.264,.543,t))
 var u:=1.-exp(-t*6.83)
 var span:=r*(.13+.792*u)
 var axis:=Basis(dir*span,UP*r,side*span)
 var loc:=p+dir*r*(.017+.482*u)
 b.emit("wake_arc",loc,axis,Color(0.,t,seed%509,force*.674))
 Impact.spray(b,p+UP*r*.17,r*1.47,r*.29,t,ARC,.83,seed+33)
 var n:=5 if b.distant else 10
 for i in n:
  var a:=TAU*i/n+.27
  var v:Vector4=b.randoms[(seed+13*i)%b.randoms.size()]
  var next:=a+TAU/n
  var d:=dir*cos(a)+side*sin(a)
  var at:Vector3=b.on_ground(loc+d*span)+UP*(.16+.61*(1.-u))
  var end:Vector3=b.on_ground(loc+(dir*cos(next)+side*sin(next))*span)+UP*(.16+.61*(1.-u))
  var id:=seed+41*i+floori(12.*t)
  if i%2 and not b.distant:
   var flank:=at+UP*r*(.531+.541*v.z)-dir*r*.19+side*r*.31*v.x
   var k:=force*smoothstep(.017,.184,t)
   Bolt.strike(b,at,flank,r*.0081,t,k*1.81,id+2,1.74)
  Bolt.strike(b,at,end,r*.0051,t,force*1.16,id,1.17)
  var root:Vector3=b.on_ground(loc+d*span*(.29+.69*v.z)+side*r*.14*v.x)
  Bolt.strike(b,at,root,r*.0041,t,force*.942,id+11,1.44,true)
  if not b.distant and i%2:
   var birth:=.037+.179*v.z
   var point:=p+d*r*(.37+.517*v.z)
   Impact.smoke(b,b.on_ground(point),r*.397,r*.365,t-birth,ARC,.53,seed+i)
   Impact.spray(b,point,r*.35,r*.253,t-birth,ARC,.49,seed+i)

static func throw_chips(b,p:Vector3,r:float,t:float,dir:Vector3,side:Vector3,seed:int)->void:
 for i in 4:
  var across:=(-1. if i%2 else 1.)*(.191+.106*i)
  var root:Vector3=b.on_ground(p+dir*r*(.364+.163*i)+side*r*across)
  var age:=t-.029-.09*i
  Impact.scatter(b,root,r*.273,age,ARC,.97,seed+i*3,1.36,.981)
  Impact.smoke(b,root,r*.38,r*.249,age,ARC,.732,seed+83+i)
  if i<2:Impact.spray(b,root,r*.63,r*.29,age,ARC,.41,seed+i*47)

static func node(b,p:Vector3,q:Vector3,t:float,r:float,dir:Vector3,side:Vector3,x:float)->Vector3:
 var f:=smoothstep(-.019,1.384,t)
 var at:=p.lerp(q,.137+f*1.517)+side*r*x*(.487+.933*smoothstep(-.061,.824,t))
 at-=dir*r*x*x*(.073+1.284*f)
 return b.on_ground(at)+UP*.046

static func front(b,p:Vector3,q:Vector3,r:float,t:float,dir:Vector3,side:Vector3,seed:int)->void:
 var k:=smoothstep(.027,.348,t)*(1.-smoothstep(1.497,1.851,t))
 var peak:=node(b,p,q,t,r,dir,side,0.)
 var edge:=node(b,p,q,t,r,dir,side,1.)-peak
 var axis:=Basis(dir*r,UP*r,side*edge.dot(side))
 var wave:=1.-.21*exp(-pow((t-.816)*10.74,2.))
 b.emit("flashover",peak,axis,Color(-edge.dot(dir)/r,t,seed%379,k*wave))
 k*=wave*(.68+.493*smoothstep(.27,.64,t))
 var n:=6 if b.distant else 13
 var last:=node(b,p,q,t,r,dir,side,-1.)
 var step:=floori(t*8.)
 for j in range(1,n+1):
  var x:=j*2./n-1.
  var next:=node(b,p,q,t,r,dir,side,x)
  var width:=r*(.0067+.00311*sin(j*.71+t*9.14))
  Bolt.strike(b,last,next,width,t,k*1.85,seed+j*11+step,1.16,true)
  if not b.distant:
   var v:Vector4=b.randoms[(j*11+seed)%b.randoms.size()]
   var length:=minf((.47+.16*v.x)*r,maxf(.0,(next-p).dot(dir)-.61))
   var root:Vector3=b.on_ground(next-dir*length+side*r*.29*v.y)
   Bolt.strike(b,next,root,r*.0056,t,k*1.3,seed+j*2+21,1.27,true)
   if j%2==0:
    Impact.glow(b,next+UP*.21,r*.58,r*.347,ARC,k*.829)
  last=next
 for i in 6:
  var a:=t-.034-.129*i
  if a<0. or a>.83:continue
  var x:float=(1. if i%2 else -1.)*(.19+.11*i)
  var here:=node(b,p,q,t-a,r,dir,side,x)
  Impact.smoke(b,here,r*.31,r*.569,a,ARC,.81,seed+i)
  if not b.distant:Impact.spray(b,here,r*.37,r*.34,a,ARC,.61,seed+3*i)

# Ascending streamers and the distinct return strokes meet along one moving contact line.
static func web(b,p:Vector3,q:Vector3,r:float,t:float,seed:int,dir:Vector3,side:Vector3)->void:
 var beats:Array=Book.ROWS.storm.after
 var a:float=t-beats[0]
 var end:float=t-beats[-1]
 var weight:=smoothstep(.0,.33,a)*(1.-smoothstep(-.337,-.183,end))
 if weight<=.01:return
 var drop:=1.-.366*exp(-pow((t-.811)*10.7,2.))
 var pulse:=weight*(1.037+.176*sin(t*48.1))*drop
 var apex:=node(b,p,q,t,r,dir,side,.0)
 var amount:=4 if b.distant else 8
 for i in amount:
  var v:Vector4=b.randoms[(seed+13*i)%b.randoms.size()]
  var along:=(-1. if i%2 else 1.)*(.067+.81*v.w)
  var root:=node(b,p,q,t,r,dir,side,along)
  var foot:Vector3=b.on_ground(root-dir*r*(.24+.53*v.z)+side*r*.13*v.x)
  var arch:=root.lerp(foot,.477)+UP*r*(.051+.114*v.w)
  var id:=seed+i*71+floori(9.*t+v.w)
  var flick:=pulse*(.79+.32*cos(53.*t+i*4.31))
  Bolt.strike(b,root,arch,r*.0073,t,flick*1.89,id,1.67)
  if not b.distant:
   Bolt.strike(b,arch,foot,r*.0054,t,flick*1.56,id+11,1.69)
   var v2:=node(b,p,q,t,r,dir,side,along*.67)
   if i%3==0:Bolt.strike(b,foot,v2,r*.0042,t,flick*1.67,id+12,1.49,true)
   if i<4:
    var sign_x:=signf(along)
    var base:Vector3=b.on_ground(p+side*r*sign_x*(.47+.465*v.w)-dir*r*v.z*.646)
    var mid:=base.lerp(foot,.54)+side*sign_x*.141*r+UP*r*.039
    var surge:=flick*(.397+2.31*exp(-pow((t-.843)*9.3,2.)))
    Bolt.strike(b,foot,mid,r*.0072,t,surge*2.216,id+17,1.41,true)
    Bolt.strike(b,mid,base,r*.007,t,surge*2.312,id+41,1.29,true)
 Impact.glow(b,apex+UP*r*.174,r*1.63,r*.91,ARC,pulse*.271)
 if not b.distant:Impact.smoke(b,q,r*.861,r*.51,a,5,1.43,seed)

static func fork(b,p:Vector3,q:Vector3,r:float,t:float,seed:int,dir:Vector3,side:Vector3,j:int)->void:
 var count:=3 if b.distant else (6 if j else 5)
 var beat:float=Book.ROWS.storm.after[j]
 var age:=t+beat
 var weight:=1.-smoothstep(.19,.73,t)
 for i in count:
  var v:Vector4=b.randoms[(seed+23*i)%b.randoms.size()]
  var across:=(-1. if i%2 else 1.)*(.051+.791*(i+.52*v.z)/count)
  if not j:across=-across+.131
  var start:=beat+.036*i
  var root:=node(b,p,q,minf(age,start),r,dir,side,across)
  var high:=root+r*(UP*(1.16+.62*v.w)+side*(across*1.174+v.y*.411)+dir*v.y*.731)
  var u:=age-start
  var pulse:=Stroke.energy(u)*(1.071 if j else .931)
  if j==1:pulse*=(.619+.592*smoothstep(.121,.247,t))*(.951+.243*sin((age-.992)*45.2))
  if j==2:pulse*=1.39*(1.-smoothstep(.128,.327,t))
  if j==0:pulse*=(1.-smoothstep(.343,.476,t))*(2.163 if i==3 else .784)
  if pulse>.015:
   var wide:=r*(.0146+.0099*v.z)
   if not j and i==3:wide*=1.832
   if not j:pulse*=1.-.44*smoothstep(.01,.059,t)*(1.-smoothstep(.107,.185,t))
   if j==1:wide*=1.161
   if j==2:wide*=1.26
   Bolt.strike(b,high,root,wide,u*(1.67 if j==1 else 1.12),pulse*2.39,seed+7*i,.982)
   if not b.distant:
    var branch:=root-side*r*across*.443+UP*r*(.34+.591*v.z)
    Bolt.strike(b,root,branch,r*.0054,u,pulse*1.627,seed+i+33,1.21)
   var centre:=node(b,p,q,age,r,dir,side,across*.33)
   Bolt.strike(b,root,centre,r*.0079,u,pulse*1.73,seed+7*i+1,1.1,true)
   Impact.glow(b,root+UP*.213,r*.72,r*.521,ARC,pulse*.86)
  if i<2 and u>=0.:
   Impact.contact(b,root,r*(.28+.028*j),u,ARC,.96,seed+7*i,.94,.832)
 if weight>.01:b.lamp(q,Impact.LIGHT[ARC]*b.tint,r*1.37,3.319*weight)
