# A three-sickle throwing wheel. The same interpolant drives its hub, the blade wake and each point of contact.
extends "res://skills/arts.gd"
const METAL=preload("res://skills/metal.gdshader")
const BODY=preload("res://skills/spindle.gdshader")
const FLARE=Color(.04,1.732,2.35)
const TRAIL=15

static func setup(b)->void:
 dye_mesh(b,"wheel","cannonRing",METAL,42,0,true)
 dye_mesh(b,"sickles","wingBlade",METAL,126,0,true)
 dye_mesh(b,"hub","starCore",METAL,42)
 prop(b,"wheel_spokes","barb",METAL,126,0,true)
 b.layer("spindle",b.bands(18,48,4),BODY,42,4,b.bands(9,26,2))
 b.layer("slipstream",b.bands(12,4,3),preload("res://skills/slipstream.gdshader"),384,3,b.bands(5,3,2))

static func route(start:Vector3,dest:Vector3,q:Vector3,points:PackedVector3Array,r:float)->PackedVector3Array:
 var dir:=Motion.direction(start,q)
 var side:=dir.cross(UP)
 var first:=receiver(points,q,0)
 var next:=receiver(points,q,1) if points.size()>=2 else first+dir*1.361*r
 var last:=receiver(points,q,2) if points.size()>=3 else next+(dir+side*.61)*1.093*r
 var tip:=last+side*r*2.27+dir*r*1.28+UP*r*.53
 var bend:=last.lerp(dest,.44)+side*r*3.41+UP*r*.71
 return PackedVector3Array([start,first,next,last,tip,bend,dest])

static func lane(path:PackedVector3Array,t:float)->Vector3:
 var data:Dictionary=Book.ROWS.glaive
 var beats:Array=data.after
 var time:=PackedFloat64Array([data.launch,0.,beats[0],beats[1],beats[1]+.237,beats[1]+.573,beats[2]])
 if t<=time[0]:return path[0]
 if t>=time[-1]:return path[-1]
 var i:=0
 while t>time[i+1]:i+=1
 return path[i].cubic_interpolate(path[i+1],path[maxi(0,i-1)],path[mini(6,i+2)],inverse_lerp(time[i],time[i+1],t))

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.glaive
 var turn:float=row.after[2]
 var u:=smoothstep(row.launch-.33,row.launch,t)
 var back:=smoothstep(turn-.19,turn+.051,t)
 var a:=palm(grip,p,q)
 var z:=palm(tip,p,q)
 var path:=route(a,z,q,points,r)
 var now:=lane(path,t)
 var travel:=clampf(inverse_lerp(row.launch,turn,t),.0,1.)
 var wake:=u-back
 var pitch:=.47*(1.-wake)+.317*sin(TAU*travel*1.41)+.23*travel
 var energy:=smoothstep(-row.hit,-.67,t)*(1.-smoothstep(.34,1.011,t-turn))
 var axis:=passage(p,q)*Basis(Vector3.BACK,pitch)*Basis(Vector3.RIGHT,.27*sin(travel*PI))
 var spin:=travel*TAU*11.+.87*(u-back)
 if energy>.002:wheel(b,now,axis,r,t,energy,spin,wake)
 if t>row.launch and t<turn+.487:trail(b,path,r,t)
 for i in 3:
  var age:=t-beat(row,i)
  if i<count(points):
   cut(b,path[i+1],Motion.direction(path[i],path[i+2]),age,r*.957,i,BRASS)
 var catch_time:=t-turn
 if catch_time>=0.:
  spark(b,z,r*.77,exp(-catch_time*10.),FLARE,-.38)
  filings(b,z,r*.61,r*.38,catch_time,BRASS,b.salt,.5)

static func wheel(b,p:Vector3,axis:Basis,r:float,t:float,k:float,spin:float,power:float)->void:
 var f:=axis*Basis(UP,spin)
 var data:=Color(t,k,power,0.)
 var s:=r*(.72+.28*power)*smoothstep(.0,.79,k)
 b.emit("wheel",p,(f*Basis(Vector3.RIGHT,-PI*.5)).scaled_local(Vector3.ONE*s*.681),data)
 b.emit("hub",p,f.scaled_local(Vector3(.264,.186,.264)*s),Color(t,k,power,1.))
 for i in 3:
  var edge:=f*Basis(UP,i*TAU/3.)
  var join:=edge*Basis(Vector3.BACK,PI*.5)*Basis(UP,PI*.5)
  b.emit("wheel_spokes",p+edge.x*s*.438,join.scaled_local(Vector3(.91,.813,1.04)*s),data)
  var yaw:=edge*Basis(Vector3.BACK,-PI*.5)*Basis(UP,-.364)
  b.emit("sickles",p+edge.x*s*.479,yaw.scaled_local(Vector3(.827,1.185,.936)*s),data)
 colour(b,"spindle",p,axis.scaled_local(Vector3.ONE*s),Color(spin,t,k,power),FLARE)
 Glow.shine(b,p,s*.46,k*.72,FLARE)
 b.lamp(p,Color("#49e4ff")*b.tint,r*2.23,k*1.184)
 print_at(b,p,r*1.28,.14,1.,FLARE,k*.34)

static func trail(b,path:PackedVector3Array,r:float,t:float)->void:
 var n:=8 if b.distant else TRAIL
 var prev:=lane(path,t)
 var row:Dictionary=Book.ROWS.glaive
 for i in n:
  var u:=float(i+1)/n
  var next:=lane(path,t-.477*u)
  if prev.distance_squared_to(next)>.00001:
   var mat:=Motion.along(next-prev,r)
   colour(b,"slipstream",prev,mat,Color(u-1./n,u,t,b.salt),FLARE)
  prev=next
 if t<row.after[2]:filings(b,lane(path,t-.066),r*.57,r*.37,.182,FLARE,b.salt,.79)
