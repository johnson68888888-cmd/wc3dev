# 破晓: raven wings break open on the watcher and beat down once. Lances of light leave her on every side, and daybreak
# runs out over the ground to the rim of the blow. Nothing burns and nothing cracks: the ground is lit, not hurt.
extends RefCounted
const Kit=preload("res://hero/watcher/kit.gd")
const Form=preload("res://hero/form/form.gd")
const UP=Vector3.UP
## The rule strikes the whole circle at the release, so the wind sets out before it and is at the rim right after.
const SET_OUT=.12
## The height of his chest.
const BACK=1.22
const RIM=.24
const LIT=Color("#ffdf9e")
const DUST=Color(.2,.165,.125,.2)

## The raven wings break out of him for the length of the blow. Awakened, he uses the ones he wears.
static func wings(b,p:Vector3,t:float)->void:
 var cast:=Form.fling(t)
 if cast.x<.01 or Form.winged(p):return
 var row:=Form.row_at(b.world,b.world.Ids.heroes[0],Vector2(p.x,p.z))
 var turn:=Basis(UP,atan2(row[2],row[0]) if row.size() else b.world.bearing)
 var size:float=row[5] if row.size() else 1.
 for side in [-1.,1.]:
  Kit.put(b,"raven",p+turn*Vector3(side*Form.HINGE.x,BACK+Form.HINGE.y,Form.HINGE.z)*size,turn*Basis.from_scale(Vector3(side,1.,1.)*Form.SPAN*size),Color(cast.y,1.-cast.x,-cast.x,side*.7))

static func gather(b,p:Vector3,t:float,life:float)->void:
 var u:=clampf(t/life,0.,1.)
 wings(b,p,t-life)
 Kit.motes(b,0,p+UP*1.5,1.9,1.7,t+.02,life+.05,b.salt,Color(1.9,1.5,1.,1.))
 Kit.sunlit(b,p,2.2,.5*u,t,1.,b.salt)

## The front of light and what springs out of it.
static func light(b,q:Vector3,r:float,high:float,t:float,rim:float,life:float,seed:int)->void:
 if t<=0. or t>life:return
 Kit.put(b,"daybreak",q,Basis.from_scale(Vector3(r,1.,r)),Color(t,rim,posmod(seed,97),life))
 Kit.put(b,"morning",q,Basis.from_scale(Vector3(r,high,r)),Color(t,rim,posmod(seed,97),0.))

static func dawn(b,q:Vector3,r:float,t:float)->void:
 var seed:int=b.salt
 wings(b,q,t)
 light(b,q,r,3.4,t+.04,RIM*1.25,1.7,seed)
 for i in 2:Kit.motes(b,1,q,r*.9,2.6,t-.1-.25*i,1.5,seed+5+i*9,Color(2.2,1.45,.6,1.1))
 dust(b,q,r,t,24 if not b.distant else 10,seed)
 for i in 2:Kit.motes(b,5,q,r,1.6,t+SET_OUT-.05*i,.62,seed+i*31,Color(1.,.85,.6,1.))
 # What the wings leave: their tips come down as specks of light.
 var turned:=Basis(UP,b.world.bearing)
 for i in 2:Kit.motes(b,2,q+UP*1.1+turned*Vector3(-1.7 if i else 1.7,0.,-.2),1.7,1.1,t-.12,.8,seed+i*17,Color(1.5,1.2,.8,.8))
 b.lamp(q+UP*1.5,LIT,r*1.1,4.5*exp(-t*3.4))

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

## A hero grows, or comes back: a small daybreak at the feet, light winding up round the body, a breath of air at the feet.
static func ascend(b,q:Vector3,r:float,t:float,life:float,back:=false)->void:
 var seed:int=b.salt
 var u:=t/maxf(life,.01)
 var k:=smoothstep(0.,.12,t)*Kit.window(u,.4,1.)
 light(b,q,r*1.5,2.6,t,.3,life,seed)
 Kit.sunlit(b,q,r*1.3,.6*k,t,smoothstep(0.,.2,t),seed)
 Kit.motes(b,3,q,r*.62,2.9,t,life,seed,Color(2.8,2.,.95,1.1))
 Kit.motes(b,1,q,r,2.2,t-.08,life,seed+9,Color(2.2,1.5,.7,.9))
 Kit.skirt(b,q,r*.25,r*1.15,t,.9,9,r*.34,DUST,seed)
 if back:light(b,q,r*2.4,3.6,t-.18,.4,life,seed+7)
 b.lamp(q,LIT,r*2.4,2.*k)
