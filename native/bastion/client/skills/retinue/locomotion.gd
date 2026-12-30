# Continuous gait, wingbeat and weight transfer between two immutable 20 Hz samples.
extends "res://skills/retinue/company.gd"
const CARRIER=.698
const FLY={"swift":2.21,"beacon":2.23,"ark":2.38}
const BEATS={"swift":1.727,"beacon":.783,"ark":.449}
const IDLE={"bastion":.397,"hunt":.556,"kitsune":.431,"coil":.428,"cavalry":.371,"howdah":.291,"sovereign":.338}

# The centre of a quadratic B-spline lies half a tick behind the simulation while moving.
# Position, heading and metres have the same derivative on either side of a tick and no lag at a planted strike.
static func track(b,m:Dictionary,n:Dictionary,u:float)->Vector3:
 var p:=Vector2(m.at[0],m.at[1])
 var a:=Vector2(m.travel[0],m.travel[1])
 var z:=Vector2(n.travel[0],n.travel[1])
 p+=.5*(z*u*u-a*(1.-u)*(1.-u))
 return b.on_ground(Vector3(p.x,.0,p.y))

static func heading(m:Dictionary,n:Dictionary,u:float)->float:
 return m.yaw+.5*(n.turn*u*u-m.turn*(1.-u)*(1.-u))

# The previous bank delta follows from the one-third filter in Member.steer.
static func roll(m:Dictionary,n:Dictionary,u:float)->float:
 var before:float=.5*(m.turn-m.bank)
 return m.bank+.5*((n.bank-m.bank)*u*u-before*(1.-u)*(1.-u))

static func metres(m:Dictionary,n:Dictionary,u:float)->float:
 var previous:=Vector2(m.travel[0],m.travel[1]).length()
 return m.metres+.5*((n.metres-m.metres)*u*u-previous*(1.-u)*(1.-u))

static func stride(b,key:String,run:float,t:float,j:int)->float:
 if key in FLY:return fposmod(t*BEATS[key]+j*.273,1.)
 if key=="coil":return fposmod(t*.341+.116*run,1.)
 if key=="sovereign":return fposmod(run/(SIZE[key]*.539),1.)
 var span:float=b.forms.specs[BODIES[key]].stride*SIZE[key]
 return fposmod(run/span+j*.091,1.)

# The planted and travelling clips continue under a gesture. Its contribution is one at contact.
static func support(key:String,action:String,u:float)->float:
 match action:
  "Arrive":return 1.-smoothstep(.556,1.,u)
  "Die":return smoothstep(.25,.563,u)
  "Hit":return window(u,.0,.32,.552,1.)
  "Attack":
   if key=="ark":return .141*window(u,.0,.274,.334,.54)
   if key=="beacon":return .293*window(u,.0,.491,.537,1.)
   if key=="howdah":return .437*window(u,.0,.381,.583,1.)
   if key=="swift":return window(u,.0,.469,.549,1.)
   if key=="coil":return window(u,.0,.263,.697,1.)
   return window(u,.0,.33,.724,1.)
 return .0

static func banked(key:String,p:Vector3,yaw:float,size:float,turn:float,t:float,j:int)->Transform3D:
 var base:=Basis(UP,yaw)
 if key in FLY:
  var pulse:float=TAU*(t*BEATS[key]+.273*j)
  var heave:float=.152 if key=="ark" else .078
  p.y+=FLY[key]-heave*cos(pulse-.791)+.114*sin(2.17*t+j)
  var bank:=clampf(-turn*1.17,-.552,.552)+.058*sin(2.113*t+j)
  base*=Basis(Vector3.BACK,bank)*Basis(Vector3.RIGHT,.047*sin(pulse-.48))
 elif key in ["hunt","cavalry","kitsune"]:
  base*=Basis(Vector3.BACK,clampf(-turn*.19,-.083,.083))
 return Transform3D(base.scaled_local(Vector3.ONE*size),p)

# Stop banking first, then settle on the folded wing. The lantern hangs below the crane's beak.
static func land(b,key:String,pose:Transform3D,p:Vector3,yaw:float,u:float,size:float)->Transform3D:
 var mesh:String=BODIES[key]
 var row:float=b.forms.time(mesh,"Die",u)
 var low:float=b.forms.socket(mesh,"Floor",row).y
 if key=="beacon":low=minf(low,b.forms.socket(mesh,"Beak",row).y-.197)
 var stop:float=.009-low*SIZE[key]*size
 var level:=pose.basis.orthonormalized().slerp(Basis(UP,yaw),smoothstep(.0,.465,u))
 pose.basis=level.scaled_local(Vector3.ONE*size)
 var height:=pose.origin.y-p.y
 pose.origin.y=p.y+maxf(stop,height*(1.-smoothstep(.079,.894,u)))
 return pose

static func seat(pose:Transform3D,base:Vector3)->Vector3:
 return base-pose.basis*Vector3(.0,.04,-.034)*SIZE.ark

# Reconstruct the carrier at the instant the controller hands the passenger back to its destination.
static func release_point(b,m:Dictionary,t:float,j:int)->Vector3:
 var root:=banked("ark",track(b,m,m,.0),heading(m,m,.0),CARRIER,roll(m,m,.0),t,j)
 var at:float=b.forms.time("kun","Walk",stride(b,"ark",.0,t,j))
 return seat(root,attach(b,"kun",root.scaled_local(Vector3.ONE*SIZE.ark),at,"Base"))

static func cue(m:Dictionary)->String:
 return "Attack" if m.has("release") else m.pose

static func progress(m:Dictionary)->float:
 if not m.has("release"):return m.phase
 var old:Dictionary=m.release
 return lerpf(old.phase,.0 if old.phase<.54 else 1.,smoothstep(.0,5.,old.age))

static func goal(b,m:Dictionary,p:Vector3,yaw:float)->Vector3:
 if not m.has("release"):return ground(b,m.aim)
 var release:Dictionary=m.release
 var offset:Vector3=Vector3.BACK.rotated(UP,yaw+release.angle)*release.radius
 return b.on_ground(p+offset)

static func ground(b,at:Array)->Vector3:
 return b.on_ground(Vector3(at[0],.0,at[1]))

# Recover recent contacts from distance travelled. Fade on turns, where the previous heading stops being reliable.
static func tracks(b,key:String,pose:Transform3D,m:Dictionary,n:Dictionary,u:float,walk:float,
 k:float,dye:Color)->void:
 if key in FLY or key in ["coil","sovereign"] or k<.01:return
 var motion:=Vector3(m.travel[0],.0,m.travel[1]).lerp(Vector3(n.travel[0],.0,n.travel[1]),u)
 var speed:=motion.length()*20.
 var turn:=absf(lerpf(m.turn,n.turn,u))
 var power:=k*smoothstep(.446,1.779,speed)*(1.-smoothstep(.051,.283,turn))
 if power<.012:return
 var mesh:String=BODIES[key]
 var stride_length:float=SIZE[key]*b.forms.specs[mesh].stride
 var radius:=clampf(float(SIZE[key])*.215,.388,1.217)
 for foot in 4:
  var age:=fposmod(walk+b.forms.specs[mesh].steps[foot],1.)*stride_length/speed
  var fade:=1.-smoothstep(.134,.352,age)
  if fade*power<.012:continue
  var before:=pose
  before.origin-=motion*(age*20.)
  step_dust(b,key,before,foot,age,radius,power*fade*.729,dye)

static func wing_light(b,key:String,pose:Transform3D,action:String,u:float,motion:Vector4,t:float,
 k:float,dye:Color)->void:
 var mesh:String=BODIES[key]
 var at:float=b.forms.time(mesh,action,u)
 var mix:Vector4=b.forms.layers(mesh,motion)
 var frame:=pose.scaled_local(Vector3.ONE*SIZE[key])
 var span:=frame.basis.x.length()
 var tail:=-frame.basis.z*(.742 if key=="swift" else .49)
 for side in [-1,1]:
  var point:=attach(b,mesh,frame,at,"Tips"+str(side),mix)
  var curl:=UP*(span*.104*sin(t*BEATS[key]*TAU-.6))
  var end:=point+tail+curl*.694-DOWN*.029
  var mid:Vector3=point+.5*tail+curl*.429+frame.basis.x*(.043*side)
  var gain:=1.481 if key=="swift" else .814
  ribbon(b,point,mid,end,(.082 if key=="swift" else .049)*span,t,k*gain,dye,side)
  Glow.shine(b,point,minf(.427,.168*span),k*gain*.682,dye)
