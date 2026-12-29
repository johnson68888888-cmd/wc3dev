# The same trajectory sampled in both directions. Optional intermediate positions give the caller its own history.
extends "res://skills/arts.gd"
const Reflections=preload("res://skills/doubles.gd")
const BRONZE=preload("res://skills/brass.gdshader")
const CYAN_GOLD=Color(.25,1.218,1.965)
const WHEELS=[Vector3(-.281,.176,.226),Vector3(.081,.402,.207),Vector3(.401,.057,.271),
 Vector3(.136,-.319,.194),Vector3(-.347,-.284,.268)]

static func setup(b)->void:
 Reflections.prepare(b)
 b.layer("escapement",b.world.mesh_for("horde-hours"),BRONZE,234,1)
 b.layer("watchwork",b.bands(7,112,4),preload("res://skills/hourwork.gdshader"),168,0,b.bands(7,56,2))
 b.layer("needle",b.world.mesh_for("verdictBlade"),BRONZE,66,1)
 b.layer("pivot",b.world.mesh_for("starCore"),BRONZE,143,1)
 b.layer("dial",QuadMesh.new(),preload("res://skills/dial.gdshader"),28,-1)
 b.layer("shrapnel",b.parts(247),preload("res://skills/shrapnel.gdshader"),57,2,b.parts(86))
 b.layer("timewarp",b.bands(23,72,4),preload("res://skills/timewarp.gdshader"),76,3,b.bands(9,31,2))

static func elapsed(t:float)->float:
 var row:Dictionary=Book.ROWS.rewind
 if t<=0.:return maxf(-.207,remap(t,row.launch,.0,.0,Book.RUN))
 if t>=row.after[1]:return maxf(-.207,-(t-row.after[1]))
 return Book.RUN*(1.-clampf(inverse_lerp(row.after[0],row.after[1],t),.0,1.))

static func history(p:Vector3,q:Vector3,points:PackedVector3Array,u:float)->Vector3:
 var n:=points.size()+1
 var v:=clampf(u,.0,1.)*n
 var i:=mini(n-1,int(v))
 var a:=p if i==0 else points[i-1]
 var z:=q if i==n-1 else points[i]
 return a.lerp(z,v-i)

static func heading(p:Vector3,q:Vector3,path:PackedVector3Array,time:float)->float:
 var u:=Book.sprint(time)
 var dir:=Motion.direction(history(p,q,path,u-.012),history(p,q,path,u+.012))
 return atan2(dir.x,dir.z)

static func trace(b,p:Vector3,q:Vector3,points:PackedVector3Array,at:float)->Vector3:
 var loc:=history(p,q,points,Book.sprint(at))
 return b.on_ground(loc)+UP*Book.leap(at)

static func cast(b,p:Vector3,q:Vector3,r:float,t:float,grip:Vector3,tip:Vector3,points:PackedVector3Array)->void:
 var row:Dictionary=Book.ROWS.rewind
 var end:float=t-row.after[1]
 var at:=elapsed(t)
 var here:=trace(b,p,q,points,at)
 var d:=Motion.direction(p,q)
 var hand:=palm(grip,here,here+d)
 var k:=smoothstep(-.57,.17,t)*(1.-smoothstep(.0,.73,end))
 var back:=smoothstep(.0,.24,t)*(1.-smoothstep(-.14,.23,end))
 # Regather the last chip before the wounded actor starts to retrace the recorded run.
 var wound:=minf(t,row.after[0]-t)
 if wound>=0.:b.emit("shrapnel",q+UP*1.23,scale_of(r),Color(wound,b.salt%131,t-row.after[0],1.))
 if k>.003:
  clockwork(b,p,q,r,t,k)
  var heartbeat:=exp(-absf(wound)*17.)
  spark(b,q+UP*1.23,r*.61,heartbeat*2.13,SCARLET,.53)
  Glow.shine(b,hand,r*.257,k*.479,TEAL)
 if end>=0.:
  spark(b,p+UP*1.04,r*.831,exp(-end*8.),BRASS,.0)
  print_at(b,p,r*.84,end,1.328,CYAN_GOLD,.947)
  filings(b,p,r*.76,r*.61,end,BRASS,b.salt,1.21)
 if back>.002:retrace(b,p,q,points,r,at,back,tip)
 for j in Book.FEET.size():
  var age:float=at-Book.FEET[j]
  if age<0. or age>.607:continue
  var pos:=trace(b,p,q,points,Book.FEET[j])+d.cross(UP)*(.141 if j%2 else -.141)
  print_at(b,pos,r*.213,age,.607,CYAN_GOLD,.687)
  filings(b,pos,r*.146,r*.067,age,BRASS,b.salt+j,.59)

static func retrace(b,p:Vector3,q:Vector3,path:PackedVector3Array,r:float,at:float,k:float,tip:Vector3)->void:
 var count_echo:=4 if b.distant else 8
 var player:Dictionary=b.doubles[b.image_set]
 var a:=trace(b,p,q,path,at)
 for i in count_echo:
  var time:=Book.RUN*(i+.45)/count_echo
  var d:=absf(at-time)
  var weight:=k*smoothstep(.096,.32,d)*(.76-.19*d)
  var pos:=trace(b,p,q,path,time)
  var phase:=inverse_lerp(-.207,Book.RUN,time) if player.has("record") else fposmod(time/.46,1.)
  var yaw:=heading(p,q,path,time)
  var colouration:=CYAN_GOLD if time>at else BRASS
  Reflections.duplicate_at(b,pos,yaw,phase,time,weight,1,colouration)
 var point:=tip if tip.is_finite() else a+UP*1.18
 Glow.shine(b,a+UP*.83,r*.37,k*.417,CYAN_GOLD)
 b.lamp(a,CYAN_GOLD*b.tint,r*.81,k*2.13)
 for i in 2:
  var to:=p if i==0 else q
  var start:=to+UP*(1.13 if i else .93)
  if start.distance_squared_to(point)<.01:continue
  var m:=Motion.along(point-start,r*.37)
  colour(b,"timewarp",start,m,Color(at,k,b.salt%157,i),CYAN_GOLD if i else BRASS)

static func clockwork(b,p:Vector3,q:Vector3,r:float,t:float,k:float)->void:
 var row:Dictionary=Book.ROWS.rewind
 var frame:=wings(p,q)*Basis(UP,.184)*Basis(Vector3.RIGHT,-.21)
 var at:=p.lerp(q,.535)+UP*r*.914-frame.z*r*.63
 var s:=r*(.72+.28*k)
 var turn:=clampf(inverse_lerp(row.after[0],row.after[1],t),.0,1.)
 var rot:=-.622-minf(t,.0)*3.1+turn*TAU*1.81
 var f:=Color(t,k,turn,0.)
 b.emit("dial",at,frame.scaled_local(Vector3.ONE*s*2.16),f)
 for j in WHEELS.size():
  var v:Vector3=WHEELS[j]
  var size:=s*v.z
  var side:=frame*Vector3(v.x,v.y,.018+.016*j)*s
  var gear:=frame*Basis(Vector3.BACK,rot*(.517 if j%2 else -.517)+j*.137)
  b.emit("watchwork",at+side,gear.scaled_local(Vector3.ONE*size),Color(t,k,turn,1.))
  b.emit("pivot",at+side,gear.scaled_local(Vector3.ONE*size*.473),Color(t,k,turn,2.))
 var large:=frame*Basis(Vector3.BACK,-.036*rot)
 b.emit("escapement",at-frame.z*.068*s,large.scaled_local(Vector3.ONE*s*1.117),f)
 for i in 2:
  var axis:=frame*Basis(Vector3.BACK,rot if i else 1.191+rot*.081)
  var span:=s*(.998 if i else .64)
  var m:=axis.scaled_local(Vector3(.167*s,span,.347*s))
  b.emit("needle",at+frame.z*s*(.081+.042*i)+axis.y*span*.339,m,Color(t,k,turn,3.+i))
 b.emit("pivot",at+frame.z*s*.153,frame.scaled_local(Vector3.ONE*s*.176),Color(t,k,turn,4.))
 Glow.shine(b,at,s*.573,k*.861,BRASS)
 b.lamp(at,Color("#37ceff")*b.tint,s*2.96,k*3.782)
