# Separate hand releases, low bounces on terrain and three ground-locked high explosive charges.
extends "res://skills/arts.gd"
const FUSE=Color(3.71,1.32,.083)
const SHOCK=Color(2.413,.416,.037)
const REBOUND=.208

static func setup(b)->void:
 tongues(b)
 prop(b,"grenade","shell",preload("res://skills/grenade.gdshader"),81)
 b.layer("powder",b.parts(56),preload("res://skills/powder.gdshader"),72,2,b.parts(21))
 b.layer("ejecta",b.bands(58,24,5),preload("res://skills/ejecta.gdshader"),51,3,b.bands(22,14,2))
 surface(b,"shockwave",preload("res://skills/shockwave.gdshader"),71,0)

static func destination(b,p:Vector3,q:Vector3,r:float,points:PackedVector3Array,i:int)->Vector3:
 if i<points.size():return b.on_ground(points[i])
 var d:=Motion.direction(p,q)
 var side:=d.cross(UP)
 var delta:Vector3=side*[-1.06,1.03,-.146][i]*r+d*[-.76,.019,.89][i]*r
 return b.on_ground(q+delta)

static func flight(b,hand:Vector3,at:Vector3,r:float,age:float,travel:float)->Vector3:
 var dir:=Motion.direction(hand,at)
 var knee:Vector3=b.on_ground(at-dir*minf(.42*r,hand.distance_to(at)*.16))
 var h:=r*.068
 var pos:Vector3
 if age< -REBOUND:
  var u:=inverse_lerp(-travel,-REBOUND,age)
  pos=arch(hand,knee+UP*h,r*.87,u)
 else:pos=arch(knee,at,r*.124,(age+REBOUND)/REBOUND)+UP*h
 pos.y=maxf(pos.y,b.floor_at(pos)+h)
 return pos

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.salvo
 for i in 3:
  var landing:=beat(row,i)
  var age:=t-landing
  var at:=destination(b,p,q,r,points,i)
  if age>=0.:
   blast(b,at,r,age,b.salt+17*i,row.life-row.hit-landing)
   continue
  var start:float=row.draw[i]
  if t<start-.293:continue
  var hand:=palm(tip if i==1 else grip,p,q,i==1)
  if t>=start and i<b.release_points.size():hand=b.release_points[i]
  var delta:=landing-start
  var centre:=flight(b,hand,at,r,age,delta)
  var grow:=smoothstep(-.293,-.096,t-start)
  var size:=r*grow*.146
  var f:=Basis(UP,t*13.1)*Basis(Vector3.RIGHT,t*7.36+i)
  b.emit("grenade",centre,f.scaled_local(Vector3.ONE*size),Color(t,age,i,grow))
  var hot:=centre+f.y*size*.41
  spark(b,hot,r*.191,grow*(.73+.387*sin(92.*age)),FUSE,t*.81)
  Glow.shine(b,hot,.451,.831*grow,SHOCK)
  var tail:=flight(b,hand,at,r,age-.149,delta)
  if t>start:Glow.line(b,tail,centre,.234,t,1.,FUSE,.067,1.)
  var bounced:=age+REBOUND
  if bounced>=0.:
   var foot:Vector3=b.on_ground(flight(b,hand,at,r,-REBOUND,delta))
   filings(b,foot,r*.286,r*.114,bounced,BRASS,13*i,.243)

static func blast(b,p:Vector3,r:float,t:float,id:int,life:float)->void:
 if t>=life:return
 var info:=Color(t,id%431,t/life,1.)
 if t<2.617:
  b.emit("powder",p,scale_of(r),info)
  if t<1.12:b.emit("ejecta",p,scale_of(r),info)
 if t<.712:b.emit("shockwave",p,Basis.from_scale(Vector3(1.38*r,1.,1.38*r)),info)
 var k:=exp(-t*7.93)
 spark(b,p+UP*.4,r*1.37,k*1.76,FUSE,.07)
 Glow.shine(b,p+UP*r*.34,r*1.61,k,SHOCK,1.71)
 filings(b,p,r*1.41,r*1.24,t,FUSE,id,1.629)
 Impact.scorch(b,p,r,t,Impact.SUN,life,id)
 b.lamp(p,Color("#ff8027")*b.tint,r*2.261,10.1*k+1.61*exp(-t*2.201))
 if t<1.926:Fracture.toss(b,p,r,t,Impact.SUN,1.926,id,Fracture.SCATTER,27 if b.distant else 65,1.53,.681)
 var burn:=smoothstep(.046,.261,t)*(1.-smoothstep(.731,life-.168,t))
 if burn>.004:b.emit("torch",p,scale_of(r*.784),Color(burn,t,id%317,life-t))
