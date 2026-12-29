# The same trajectory sampled in both directions. Optional intermediate positions give the caller its own history.
extends "res://skills/arts.gd"
const Reflections=preload("res://skills/doubles.gd")
const Clock=preload("res://skills/clockwork.gd")
const CYAN_GOLD=Color(.25,1.218,1.965)

static func setup(b)->void:
 Reflections.prepare(b)
 Clock.setup(b)
 b.layer("shrapnel",b.parts(247),preload("res://skills/shrapnel.gdshader"),57,2,b.parts(86))
 b.layer("timewarp",b.bands(23,72,4),preload("res://skills/timewarp.gdshader"),76,3,b.bands(9,31,2))

static func elapsed(t:float)->float:
 var row:Dictionary=Book.ROWS.rewind
 if t<=0.:return maxf(-.207,remap(t,row.launch,.0,.0,Book.RUN))
 if t>=row.after[1]:return maxf(-.207,-(t-row.after[1]))
 return Book.RUN*(1.-travel(t))

# Hold each recorded instant until the next tooth releases. All return times are relative to the wound.
static func travel(t:float)->float:
 var row:Dictionary=Book.ROWS.rewind
 var last:=.0
 for step in row["return"]:
  if t<step[1]:return lerpf(last,step[2],smoothstep(step[0],step[1],t))
  last=step[2]
 return last

static func shard_time(t:float)->float:
 var row:Dictionary=Book.ROWS.rewind
 return minf(row.arrest,minf(t,row.after[0]-t))

static func motion(t:float)->float:
 var row:Dictionary=Book.ROWS.rewind
 if t<.0:return t
 return minf(t,row.arrest)+travel(t)*(row.after[1]-row.arrest)+maxf(.0,t-row.after[1])

static func hands(t:float)->float:
 var row:Dictionary=Book.ROWS.rewind
 var snap:=smoothstep(-.56,.046,t)
 var tooth:=smoothstep(row.after[0]-row.arrest,row.after[0],t)
 return (1.-snap)*4.763+.33*tooth+TAU*1.814*travel(t)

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
 var k:=smoothstep(-.671,-.082,t)*(1.-smoothstep(.21,.677,end))
 var back:=smoothstep(row.after[0]-row.arrest,row.after[0],t)*(1.-smoothstep(-.076,.097,end))
 # Regather the last chip before the wounded actor starts to retrace the recorded run.
 var wound:=shard_time(t)
 if wound>=0.:b.emit("shrapnel",q+UP*1.23,scale_of(r),Color(wound,b.salt%131,0.,1.))
 if k>.003:
  var turn:=hands(t)
  # The moving reflection stops on the very first locked frame, including a seek right up to a tooth.
  var speed:=minf(absf(turn-hands(t-.009)),absf(hands(t+.009)-turn))
  Clock.show(b,p,q,r,turn,k,minf(1.,speed*6.97))
  var heartbeat:=exp(-absf(wound if wound>=0. or t<.0 else travel(t))*17.)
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
 var count_echo:=3 if b.distant else 5
 var player:Dictionary=b.doubles[b.image_set]
 var a:=trace(b,p,q,path,at)
 for i in count_echo:
  var time:=Book.RUN*(i+.45)/count_echo
  var d:=absf(at-time)
  var weight:=k*smoothstep(.132,.376,d)*(.589-.212*d)
  var pos:=trace(b,p,q,path,time)
  var phase:=Reflections.run_phase(player,time,.46)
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
  var m:=Motion.along(point-start,r*.191)
  colour(b,"timewarp",start,m,Color(at,k*.68,b.salt%157,i),CYAN_GOLD if i else BRASS)
