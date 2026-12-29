# A drawn solar arrow accelerates out of the nock. Its head, pressure cone, contact sparks and furrow share a path.
extends RefCounted
const Book=preload("res://skills/book.gd")
const Motion=preload("res://skills/motion.gd")
const Impact=preload("res://skills/impact.gd")
const Glow=preload("res://skills/filament.gd")
const Watcher=preload("res://hero/watcher/kit.gd")
const UP=Vector3.UP
const AMBER=Color("#ffb153")

static func setup(b)->void:
 b.layer("sunhead",Watcher.broadhead(),preload("res://hero/watcher/arrow.gdshader"),24,4)
 b.layer("trench",b.sheet(13,91),preload("res://hero/watcher/furrow.gdshader"),24,-5)
 b.layer("fletch",b.bands(83,41,5),preload("res://skills/fletch.gdshader"),24,4,b.bands(23,14,3))
 b.layer("bowshock",b.bands(45,71,6),preload("res://skills/bowshock.gdshader"),24,3,b.bands(18,28,3))
 b.layer("contrail",b.bands(41,93,6),preload("res://skills/contrail.gdshader"),24,1,b.bands(13,32,3))

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,nock:Vector3,handle:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.sunshot
 var from:=nock if nock.is_finite() else p+UP*1.34
 var to:=points[0] if points.size()>0 and points[0].is_finite() else q+UP*1.29
 if from.distance_to(to)<.01:return
 var fly:float=t-row.launch
 var age:float=t-row.after[-1]
 var tip:=Motion.arrow(from,to,r,t)
 var focus:=tip
 if handle.is_finite() and fly<0. and handle.distance_squared_to(from)>.001:
  var n:=from.direction_to(handle+UP*.051)
  focus=(from+n*r*1.19).lerp(tip,smoothstep(-.49,-.117,fly))
 if age<.19:shaft(b,from,focus,to,r,fly,age)
 if fly<.0:return
 var duration:float=row.after[-1]-row.launch
 var start:=Motion.arrow(from,to,r,row.launch)
 var path:=to-start
 if path.length_squared()<.00001:return
 if age<1.18:
  var axis:=Motion.along(path,r)
  var data:=Color(Motion.flight(t),fly,b.salt%221,age)
  b.emit("contrail",start,axis,data)
  if age<.29:b.emit("bowshock",tip,axis,data)
  Glow.fireflies(b,start,r*.84,r*.71,fly,.82,Glow.GOLD,3,b.salt)
 var mid:=(start+to)*.5
 var direction:=Motion.direction(start,to)
 var length:=Vector2(path.x,path.z).length()
 if length>.01:
  var stretch:=Watcher.strip(direction,r*.782,length*.5)
  b.emit("trench",mid,stretch,Color(fly,duration,b.salt%79,row.life-row.hit-row.launch))
 trail(b,start,to,r,fly,duration)
 for i in 3:
  var beat:float=.0 if i==0 else row.after[i-1]
  var contact:=Motion.arrow(from,to,r,beat)
  burst(b,contact,r,t-beat,i)

static func shaft(b,from:Vector3,head:Vector3,to:Vector3,r:float,fly:float,age:float)->void:
 var charge:=smoothstep(-.781,-.145,fly)
 var leave:=smoothstep(-.003,.14,fly)
 var fade:=1.-smoothstep(.0,.131,age)
 var dir:=from.direction_to(to) if fly>=0. else from.direction_to(head)
 if dir==Vector3.ZERO or charge<.001:return
 var size:=minf(from.distance_to(to),r*(1.19+leave*1.23))
 var tail:=head-dir*size
 var strength:=charge*fade
 var turn:=Motion.along(dir*size,r*(.71+leave*1.34))
 var keep:Color=b.tint
 b.tint*=Color(1.91,1.04,.13)
 b.emit("sunhead",tail,turn,Color(1.074*charge,fly,b.salt%97,strength))
 b.tint=keep
 if fly<=.18:
  var axis:=Motion.along(dir*r,r)
  b.emit("fletch",from,axis,Color(charge,fly,b.salt%97,1.-smoothstep(.0,.18,fly)))
 Glow.shine(b,head,r*(.59+1.08*leave),strength*(.68+.54*leave),Color(1.85,.96,.271),1.34)
 b.lamp(head-UP*.49,AMBER*b.tint,r*2.81,strength*(1.29+2.23*leave))

static func trail(b,p:Vector3,q:Vector3,r:float,fly:float,duration:float)->void:
 if fly>1.77:return
 var count:=5 if b.distant else 11
 for i in count:
  var u:=(i+.71)/(count+.1)
  var age:=fly-duration*u
  if age<.0 or age>1.24:continue
  var pos:Vector3=b.on_ground(p.lerp(q,u))
  var id:int=b.salt+i*31
  if i%2==0:
   Impact.smoke(b,pos,r*.85,r*.72,age,6,1.14,id)
   Impact.spray(b,pos,r*1.21,r*.94,age,Impact.SUN,.78,id)

static func burst(b,at:Vector3,r:float,t:float,i:int)->void:
 if t<0. or t>=2.21:return
 var seed:int=b.salt+38*i
 var k:=1.31 if i==2 else .63
 var size:=r*k
 Impact.radial(b,at,size*1.22,size*.749,t,Impact.SUN,.44,seed)
 Impact.spray(b,at,size*1.28,size*.91,t,Impact.SUN,1.04,seed)
 Glow.shine(b,at,size,1.98*exp(-10.3*t),Glow.GOLD,1.76)
 if i==2:
  var ground:Vector3=b.on_ground(at)
  Impact.scorch(b,ground,size*1.16,t,Impact.SUN,2.21,seed)
  Impact.scatter(b,ground,size,t,Impact.SUN,1.843,seed,.87,1.)
  Impact.smoke(b,ground,size*1.65,size*.91,t,6,1.9,seed)
  b.lamp(ground,AMBER*b.tint,r*3.67,6.31*exp(-t*5.81))
