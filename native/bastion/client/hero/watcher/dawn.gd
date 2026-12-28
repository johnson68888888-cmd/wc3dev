# 破晓: wings of light open over the watcher, the sun breaks through in shafts, and the air under the wings is driven
# out to the rim of the blow. Nothing burns and nothing cracks: the ground is lit, not hurt.
extends RefCounted
const Kit=preload("res://hero/watcher/kit.gd")
const UP=Vector3.UP
## The rule strikes the whole circle at the release, so the wind sets out before it and is at the rim right after.
const SET_OUT=.12
const RIM=.24
const LIT=Color("#ffdf9e")
const SHAFT=Color(.62,.5,.34)
const DUST=Color(.2,.165,.125,.2)
## Where the sun stands for all shafts, metres sideways for each metre up.
const SLANT=Vector3(-.62,1.,-.4)

static func wings(b,p:Vector3,t:float)->void:
 var k:=smoothstep(-.32,-.16,t)*Kit.window(t,.3,.46)
 if k<.01:return
 var turn:=Basis(UP,b.world.bearing).scaled_local(Vector3.ONE*1.05)
 Kit.put(b,"pinion",p+UP*(1.35+.12*smoothstep(-.1,.2,t)),turn,Color(t,smoothstep(.08,.44,t),b.salt%97,k))

static func gather(b,p:Vector3,t:float,life:float)->void:
 var u:=clampf(t/life,0.,1.)
 wings(b,p,t-life)
 Kit.motes(b,0,p+UP*1.5,1.9,1.7,t+.02,life+.05,b.salt,Color(1.9,1.5,1.,1.))
 Kit.sunlit(b,p,2.2,.5*u,t,1.,b.salt)
 wind(b,p,b.ranked(4),t-life)

static func wind(b,q:Vector3,r:float,t:float)->void:
 var a:=t+SET_OUT
 if a<=0. or a>RIM*2.3:return
 Kit.put(b,"gust",q,Basis.from_scale(Vector3.ONE*r),Color(a,RIM,11.,1.),Color(1.,.88,.68))

static func ray(b,foot:Vector3,wide:float,high:float,k:float,t:float,down:float,seed:int)->void:
 if k<.01:return
 var axis:=SLANT*high
 var side:=axis.cross(Vector3.BACK).normalized()*wide
 Kit.put(b,"sunray",foot,Basis(side,axis,side.cross(axis).normalized()),Color(k,t,posmod(seed,97),down),SHAFT)

static func beam(b,foot:Vector3,wide:float,high:float,k:float,t:float,down:float,seed:int)->void:
 ray(b,foot,wide,high,k,t,down,seed)
 Kit.sunlit(b,foot,wide*1.5,.85*k,t,1.,seed)

static func dawn(b,q:Vector3,r:float,t:float)->void:
 var seed:int=b.salt
 wings(b,q,t)
 wind(b,q,r,t)
 # The clouds open over the hero first, then in a few places round about, never two alike.
 beam(b,q,1.5,10.,.95*smoothstep(-.02,.14,t)*Kit.window(t,.55,1.5),t,smoothstep(0.,.16,t),seed)
 var n:=3 if b.distant else 5
 for i in n:
  var v:=Kit.dice(b,i*19)
  var turn:=TAU*(i+.7*v.w)/n+.8
  var a:=t-.1-.13*i
  if a<=0.:continue
  var foot:Vector3=b.on_ground(q+Vector3(sin(turn),0.,cos(turn))*r*(.38+.45*v.z))
  var wide:=.55+1.5*fposmod(i*.618+.2,1.)
  var k:=smoothstep(0.,.25,a)*Kit.window(a,.45+.4*v.w,1.15+.35*v.w)
  beam(b,foot,wide,8.5+3.*v.w,k*(.9-.22*wide),t,smoothstep(0.,.22,a),seed+i*7)
  if i<3:Kit.motes(b,4,foot,wide,9.,a,1.6,seed+i*13,Color(.95,.8,.58,.7))
 Kit.motes(b,4,q,1.3,9.,t,1.7,seed+5,Color(1.,.85,.6,.7))
 dust(b,q,r,t,24 if not b.distant else 10,seed)
 for i in 2:Kit.motes(b,5,q,r,1.6,t+SET_OUT-.05*i,.62,seed+i*31,Color(1.,.85,.6,1.))
 # What the wings leave: their tips come down as specks of light.
 var turned:=Basis(UP,b.world.bearing)
 for i in 2:Kit.motes(b,2,q+UP*1.1+turned*Vector3(-1.7 if i else 1.7,0.,-.2),1.7,1.1,t-.12,.8,seed+i*17,Color(1.5,1.2,.8,.8))
 b.lamp(q+UP*1.5,LIT,r*.9,1.5*exp(-t*3.2))

static func dust(b,q:Vector3,r:float,t:float,n:int,seed:int)->void:
 var a:=t+SET_OUT
 for i in n:
  var v:=Kit.dice(b,i*37+11)
  var turn:=TAU*(i+1.4*v.w)/n
  var from:=.05+.06*v.z
  if a<=from:continue
  var run:=1.-pow(1.-minf(1.,a/(RIM*1.3)),2.)
  var at:Vector3=b.on_ground(q+Vector3(sin(turn),0.,cos(turn))*r*(.1+(.55+.3*v.z)*run))
  Kit.blast(b,at,(.5+.9*v.w*v.w)*(.5+.05*r),0.,a-from,.5+.5*v.z,seed+i*5,DUST,.42)

## A hero grows, or comes back: one slim shaft of sun, light winding up round the body, a breath of air at the feet.
static func ascend(b,q:Vector3,r:float,t:float,life:float,back:=false)->void:
 var seed:int=b.salt
 var u:=t/maxf(life,.01)
 var k:=smoothstep(0.,.12,t)*Kit.window(u,.4,1.)
 ray(b,q,r*.62,9.,k,t,smoothstep(0.,.1,t),seed)
 Kit.sunlit(b,q,r*1.3,.6*k,t,smoothstep(0.,.2,t),seed)
 Kit.motes(b,3,q,r*.62,2.9,t,life,seed,Color(2.8,2.,.95,1.1))
 Kit.motes(b,1,q,r,2.2,t-.08,life,seed+9,Color(2.2,1.5,.7,.9))
 Kit.skirt(b,q,r*.25,r*1.15,t,.9,9,r*.34,DUST,seed)
 # Whoever comes back is lit from more than one gap in the clouds.
 for i in 3 if back else 0:
  var v:=Kit.dice(b,i*19)
  ray(b,b.on_ground(q+Vector3(v.x,0.,v.y)*r*.75),r*.3,8.,k*.7*smoothstep(.05*i,.05*i+.2,t),t,1.,seed+i*7)
 b.lamp(q,LIT,r*2.4,2.*k)
