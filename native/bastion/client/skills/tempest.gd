# Forks first search the cloud, then arc from one struck chest to the next and discharge to earth.
extends "res://skills/sequence.gd"
const Leader=preload("res://skills/leader.gd")
const FLASH=Color(.38,2.02,1.58)
const LIGHT=Color("#78e5ff")
## The cloud on the library's dark stage, and by daylight.
const CLOUD=Color(.218,.424,.793)
const SLATE=Color(.12,.13,.185)
## Turns the blue dust of the dark stage into earth.
const SOIL=Color(1.2,.62,.34)

static func setup(b)->void:
 vapour(b)
 b.layer("squall",b.parts(1171),preload("res://skills/squall.gdshader"),24,2,b.parts(271))
 b.layer("channel",b.bands(27,29,2),preload("res://skills/channel.gdshader"),72,4,b.bands(11,16))
 surface(b,"lichen",preload("res://skills/lichen.gdshader"),80)

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,_tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.tempest
 var end:float=t-row.after[-1]
 var strength:=opening("tempest",t,1.92)
 var src:=palm(grip,p,q)
 var top:=q+UP*r*(1.18+.33*(1.-strength))
 var n:=count(points)
 var high:=pulse(end)
 for j in n:high+=pulse(t-beat(row,j))*.57
 matter(b,func():cloud(b,top,r*1.29,t,CLOUD if b.sea else SLATE,strength*minf(1.,maxf(b.tint.r,b.tint.b)),high))
 if end<1.33:
  var axis:=Basis.from_scale(Vector3(r*1.15,top.y-q.y,r*1.15))
  b.emit("squall",q,axis,Color(high,t,b.salt%237,strength*(1.-smoothstep(.49,1.33,end))))
 if t<.11:warn(b,src,top,q,r,t,strength)
 var previous:=src
 for j in n:
  var at:=receiver(points,q,j)
  var age:float=t-beat(row,j)
  var a:float=2.39996*j+b.salt*.094
  var origin:=top+Vector3(cos(a),.07,sin(a))*r*.61
  strike(b,origin,at,r*.69,age,37*j)
  if j!=0 and age>=0. and age<.63:arc(b,previous,at,r,age,73+j,pulse(age),1.36)
  previous=at
  var foot:Vector3=b.on_ground(at)
  if end>=0. and end<.52:
   arc(b,q+UP*.38,at,r,end,87+j,pulse(end),1.04)
   arc(b,at,foot,r,end,69+j,pulse(end),.61)
 if end>=-.73:finish(b,q,top,r,end)

## Cloud and dust are lit by the storm. They do not take the colour of its bolts.
static func matter(b,paint:Callable,dye:=Color.WHITE)->void:
 var keep:Color=b.tint
 b.tint=dye
 paint.call()
 b.tint=keep

static func pulse(t:float)->float:
 if t<.0 or t>.61:return 0.
 return exp(-6.72*t)*(.56+.62*pow(cos(47.15*t),6.))+.44*exp(-pow((t-.18)*36.,2.))

static func arc(b,p:Vector3,q:Vector3,r:float,t:float,j:int,k:float,spread:float)->void:
 var keep:Color=b.tint
 b.tint*=FLASH
 Leader.strike(b,p,q,r*.0125,t,k*1.19,b.salt+j,spread)
 b.tint=keep

static func warn(b,p:Vector3,top:Vector3,q:Vector3,r:float,t:float,k:float)->void:
 var u:=smoothstep(-.97,-.07,t)
 var pivot:=top-Vector3.RIGHT*r*.43
 if t<0.:
  arc(b,p,p.lerp(pivot,u),r*.42,t,29,k*.93,.91)
  arc(b,pivot,pivot.lerp(top+Vector3.RIGHT*r*.57,u),r*.49,t,15,k*1.1,1.37)
  Glow.shine(b,p,.27*r,k*2.41,CYAN)
  Glow.fireflies(b,q,r*.93,r*.229,t+1.,1.12,CYAN,0,b.salt)
 b.lamp(p-UP*.4,LIGHT*b.tint,r*.67,k*.67)

static func strike(b,sky:Vector3,at:Vector3,r:float,t:float,j:int)->void:
 if t<-.36 or t>2.29:return
 var pos:Vector3=b.on_ground(at)
 var spark:=smoothstep(-.36,0.,t)*(1.-smoothstep(.0,.28,t))
 var k:=pulse(t)
 var code:=Color(k,t,(b.salt+j)%319,spark)
 var basis:=Basis.from_scale(Vector3(.52*r,1.,.52*r))
 b.emit("lichen",pos,basis,code)
 if t<0.:
  var tip:=sky.lerp(at,smoothstep(-.147,.01,t)*.89)
  arc(b,sky,tip,r*.47,t,j+7,spark*.91,1.23)
  return
 if k>.004:
  arc(b,sky,at,r*1.28,t,j,k*2.3,1.18)
  var fork:=sky+Vector3(.52,-.16,.21)*r
  arc(b,sky,fork,r*.67,t,j+11,k,1.43)
  Glow.shine(b,sky,r*1.16,k*.82,CYAN)
  arc(b,at,pos,r,t,j+21,k,.67)
  b.emit("channel",pos,Basis.from_scale(Vector3(r*.21,(sky.y-pos.y)*.717,r*.21)),code)
  Glow.shine(b,at,r*.84,k*1.29,CYAN)
  b.lamp(pos,LIGHT*b.tint,r*1.46,k*6.48)
 Impact.spray(b,pos,r*.56,r*.42,t,Impact.ICE,.76,b.salt+j)
 matter(b,func():Impact.smoke(b,pos,r*.44,r*.46,t,Impact.ICE,1.24,b.salt+j),Color.WHITE if b.sea else SOIL)

static func finish(b,q:Vector3,top:Vector3,r:float,t:float)->void:
 var k:=pulse(t)
 var charge:=smoothstep(-.73,-.03,t)*(1.-smoothstep(.0,.286,t))
 Glow.shine(b,top,r*1.74,charge*1.42,CYAN)
 for i in 3:
  var way:=Vector3(sin(i*2.09),0.,cos(i*2.09))
  var head:=top+way*r*.694
  if t<.0:arc(b,head,top,r*.66,t,i+23,charge,1.58)
  elif t<.56:arc(b,head,q,r,t,i+13,k*1.47,1.43)
 if t<.0:return
 strike(b,top,q+UP*.19,r*1.37,t,116)
 Impact.radial(b,q,r*1.3,r*.71,t,Impact.ICE,.58,b.salt)
 Impact.surge(b,q,r,r*.36,t,Impact.ICE,.71,b.salt)
 matter(b,func():Impact.scatter(b,q,r*.71,t,Impact.ICE,1.57,b.salt,.78,.96),Color.WHITE if b.sea else SOIL)
 Glow.shine(b,q+UP*.48,r*1.54,k*1.24,CYAN,1.74)
