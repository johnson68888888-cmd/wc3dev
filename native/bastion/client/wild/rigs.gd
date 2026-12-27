# Offline sockets are sampled on exactly the same two adjacent rig poses as the GPU.
extends "res://hero/pool.gd"
const STREAK=preload("res://wild/streak.gdshader")
var tracks:={}
var mount_rows:={}

func attach_wild()->void:
 var strip:=PlaneMesh.new()
 strip.subdivide_depth=28
 strip.subdivide_width=6
 group("streak",strip,STREAK,64)

func streak(a:Vector3,z:Vector3,w:float,t:float,seed:int,strength:float,sap:bool)->void:
 if a.distance_squared_to(z)<.001 or strength<.01:return
 var axis:=a.direction_to(z)
 var cam:Vector3=world.cam.global_basis.z
 if absf(axis.dot(cam))>.99:cam=Vector3.UP
 var across:=cam.cross(axis).normalized()
 var shape:=Basis(across*w,axis.cross(across),axis*a.distance_to(z)*.5)
 emit("streak",(a+z)*.5,shape,Color(1 if sap else 0,t,seed,strength))

func actor_marks(k:int,buf:PackedFloat32Array)->void:
 if buf.is_empty():return
 var unit:Dictionary=world.rules.units[k]
 var key:String=unit.get("model",unit.key)
 var info:Dictionary=world.meshes[key]
 if not info.has("anchors"):return
 if not tracks.has(key):
  var baked:Array=[]
  for row in info.anchors:
   var line:=PackedVector3Array()
   for a in row:line.append(Vector3(a[0],a[1],a[2]))
   baked.append(line)
  tracks[key]=baked
 mount_rows[k]=[buf,tracks[key]]

func body_points(a:Dictionary,back:float)->PackedVector3Array:
 var result:=PackedVector3Array()
 if not mount_rows.has(int(a.k)):return result
 var entry:Array=mount_rows[int(a.k)]
 var buf:PackedFloat32Array=entry[0]
 var frames:Array=entry[1]
 for i in range(0,buf.size(),16):
  if absf(buf[i+3]-a.p[0])>.003 or absf(buf[i+11]-a.p[1])>.003:continue
  var at:=Vector3(buf[i+3]+back*buf[i+13],buf[i+7],buf[i+11]+back*buf[i+14])
  var pose:=buf[i+12]
  var base:=floori(pose)
  var axes:=Basis(Vector3(buf[i],0.,buf[i+8]),Vector3.UP*buf[i+5],Vector3(buf[i+2],0.,buf[i+10]))
  for j in frames[base].size():
   var p:Vector3=frames[base][j]
   var q:Vector3=frames[ceili(pose)][j]
   result.append(at+axes*p.lerp(q,pose-base))
  return result
 return result

func vent_wake(a:Dictionary,points:PackedVector3Array,t:float)->void:
 if points.size()<5:return
 var casting:bool=a.slot>=0
 var intensity:=1.12 if casting else .49
 for j in [0,1,3,4]:
  var p:=points[j]
  for n in 3:
   var phase:float=t*4.+j*2.3+n*1.8
   var drift:=Vector3(.23*sin(phase),1.+.22*sin(phase*.57),.23*cos(phase))
   var start:=p+Vector3(sin(n*2.),.12,cos(n*2.))*.21
   streak(start-Vector3.UP*.28,start+drift*(1.2 if j>2 else .73),.52,t,4*j+n,intensity,false)
 lamp(points[2],LIGHT_FIRE,6.,intensity*2.4)

func horn_wake(a:Dictionary,points:PackedVector3Array,t:float)->void:
 if points.size()<5:return
 var w:Dictionary=world.rules.wild
 var active_time:float=-9.
 var away:=Vector3.ZERO
 if a.slot==2:
  for e in world.current.effects:
   if e.key!="rush":continue
   var q:=ground(e.q)
   var p:=ground(e.p)
   if q.distance_squared_to(points[4])>320.:continue
   active_time=t-e.start*.05-w.rush.warn
   away=q.direction_to(p)
 for j in 4:
  var v:=points[j]
  var ray:=Vector3.DOWN*(.32+.25*cos(4.1*t+j))
  if active_time>0. and active_time<w.rush.toss:
   var strength:=1.-smoothstep(w.rush.dash,w.rush.toss,active_time)
   streak(v,v+away*minf(5.,active_time*22.),.62,t,j,2.28*strength,true)
  streak(v+Vector3.UP*.12,v+ray,.18,t,j,1.83 if a.slot>=0 else 1.,true)
 lamp(points[4],Color("#f84439"),4.,1.64+.45*sin(t*7.4))
