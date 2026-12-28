# Offline sockets are sampled on exactly the same two adjacent rig poses as the GPU.
extends "res://hero/pool.gd"
var tracks:={}
var mount_rows:={}
# Of the body asked for last: where it stands, its axes and its way in metres a second.
var stands:=Vector3.ZERO
var axes:=Basis.IDENTITY
var way:=Vector3.ZERO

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
  stands=Vector3(buf[i+3]+back*buf[i+13],buf[i+7],buf[i+11]+back*buf[i+14])
  way=Vector3(buf[i+13],0.,buf[i+14])*-20.
  # A charge or a body set down elsewhere is no wind.
  if way.length()>12.:way=way.normalized()*12.
  var pose:=buf[i+12]
  var base:=floori(pose)
  axes=Basis(Vector3(buf[i],0.,buf[i+8]),Vector3.UP*buf[i+5],Vector3(buf[i+2],0.,buf[i+10]))
  for j in frames[base].size():
   var p:Vector3=frames[base][j]
   var q:Vector3=frames[ceili(pose)][j]
   result.append(stands+axes*p.lerp(q,pose-base))
  return result
 return result
