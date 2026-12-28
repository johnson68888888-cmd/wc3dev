# 破晓: wings of light open over the watcher, the sun breaks through in shafts, and the air under the wings is driven
# out to the rim of the blow. Nothing burns and nothing cracks: the ground is lit, not hurt.
extends RefCounted
const Kit=preload("res://hero/watcher/kit.gd")
const UP=Vector3.UP
const RIM=.38
const LIT=Color("#ffdf9e")
const SHAFT=Color(.8,.57,.28)
const VANE=Color(1.35,1.05,.6)
const DUST=Color(.21,.16,.105,.15)
## Where the sun stands for all shafts, metres sideways for each metre up.
const SLANT=Vector3(-.3,1.,-.22)

static func wings(b,p:Vector3,age:float,open:float,k:float,rise:float)->void:
 if k<.01:return
 var turn:=Basis(UP,b.world.bearing).scaled_local(Vector3.ONE*.95)
 Kit.put(b,"pinion",p+UP*rise,turn,Color(age,open,b.salt%97,k),VANE)

static func gather(b,p:Vector3,t:float,life:float)->void:
 var u:=clampf(t/life,0.,1.)
 wings(b,p,t-life,.42*u*u,.75*u,1.05+.35*u)
 Kit.motes(b,0,p+UP*1.6,2.6,2.2,t+.02,life+.05,b.salt,Color(2.6,1.9,1.,1.2))
 ray(b,p,.34+.2*u,12.,u*.9,t,smoothstep(0.,.8,u),b.salt)
 Kit.sunlit(b,p,2.6,1.1*u,t,1.,b.salt)
 b.lamp(p,LIT,5.,1.6*u)

static func ray(b,foot:Vector3,wide:float,high:float,k:float,t:float,down:float,seed:int)->void:
 if k<.01:return
 var axis:=SLANT*high
 var side:=axis.cross(Vector3.BACK).normalized()*wide
 Kit.put(b,"sunray",foot,Basis(side,axis,side.cross(axis).normalized()),Color(k,t,posmod(seed,97),down),SHAFT)

static func dawn(b,q:Vector3,r:float,t:float)->void:
 var seed:int=b.salt
 var out:=1.-exp(-t*9.)
 wings(b,q,t,.42+.58*smoothstep(0.,.24,t),(.75+.35*exp(-t*5.))*Kit.window(t,.95,1.75),1.4+.5*out+.35*t)
 # The middle shaft first, then one after another towards the rim.
 ray(b,q,.75+.35*out,15.,1.5*Kit.window(t,.5,1.5),t,1.,seed)
 Kit.sunlit(b,q,3.4,1.2*Kit.window(t,.35,1.7),t,1.,seed)
 var n:=8 if b.distant else 17
 for i in n:
  var v:=Kit.dice(b,i*19)
  var far:=.21+.7*fposmod(i*.618,1.)
  var turn:=i*2.4+.5*v.w
  var born:=.03+RIM*far*.8
  var a:=t-born
  if a<=0.:continue
  var foot:Vector3=b.on_ground(q+Vector3(sin(turn),0.,cos(turn))*r*far)
  var wide:=.35+.85*v.z*v.z
  var k:=smoothstep(0.,.07,a)*Kit.window(a,.35+.4*v.w,1.15+.5*v.w)
  ray(b,foot,wide,13.+3.*v.w,k*(.95-.3*v.z),t,smoothstep(0.,.1,a),seed+i*7)
  Kit.sunlit(b,foot,wide*1.75,2.*k,t,1.,seed+i*3)
 # Everything within reach of the blow grows warm as the front passes over it.
 Kit.sunlit(b,q,r*1.02,.55*Kit.window(t,.25,1.6),t,maxf(.1,1.-pow(1.-minf(1.,t/RIM),3.)),seed+1)
 if t<RIM*1.8:
  Kit.put(b,"gust",q,Basis.from_scale(Vector3.ONE*r),Color(t,RIM,seed%97,1.),Color(1.1,.86,.5))
 dust(b,q,r,t,38 if not b.distant else 14,seed)
 for i in 2:Kit.motes(b,1,q,r*.95,3.4+1.6*i,t-.08*i,1.75,seed+i*31,Color(2.4,1.7,.8,1.5))
 b.lamp(q+UP*1.5,LIT,r*1.35,3.2*exp(-t*2.6)+.6*Kit.window(t,.6,1.6))

static func dust(b,q:Vector3,r:float,t:float,n:int,seed:int)->void:
 for i in n:
  var v:=Kit.dice(b,i*37+11)
  var turn:=TAU*(i+.8*v.w)/n
  var a:=t-.06-.05*v.z
  if a<=0.:continue
  var run:=1.-pow(1.-minf(1.,t/(RIM*1.25)),3.)
  var at:Vector3=b.on_ground(q+Vector3(sin(turn),0.,cos(turn))*r*(.1+(.7+.16*v.z)*run))
  Kit.blast(b,at,(.9+1.*v.w)*(.55+.05*r),0.,a,.8+.6*v.z,seed+i*5,DUST,.55)

## A hero grows, or comes back: one slim shaft of sun, light winding up round the body, a breath of air at the feet.
static func ascend(b,q:Vector3,r:float,t:float,life:float,back:=false)->void:
 var seed:int=b.salt
 var u:=t/maxf(life,.01)
 var k:=smoothstep(0.,.12,t)*Kit.window(u,.4,1.)
 ray(b,q,r*.3,9.,k,t,smoothstep(0.,.1,t),seed)
 Kit.sunlit(b,q,r*1.3,.8*k,t,smoothstep(0.,.2,t),seed)
 Kit.motes(b,3,q,r*.62,2.9,t,life,seed,Color(2.8,2.,.95,1.1))
 Kit.motes(b,1,q,r,2.2,t-.08,life,seed+9,Color(2.2,1.5,.7,.9))
 Kit.skirt(b,q,r*.25,r*1.15,t,.9,9,r*.34,DUST,seed)
 # Whoever comes back is lit from more than one gap in the clouds.
 for i in 3 if back else 0:
  var v:=Kit.dice(b,i*19)
  ray(b,b.on_ground(q+Vector3(v.x,0.,v.y)*r*.75),r*.13,8.,k*.8*smoothstep(.05*i,.05*i+.2,t),t,1.,seed+i*7)
 b.lamp(q,LIT,r*2.4,2.*k)
