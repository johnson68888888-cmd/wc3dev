# Sample one point of a baked weapon while loading, without uploading or reading back a texture.
extends RefCounted
const TEXEL_BYTES=8
const ROW=16
const POSES=19.
const STEP=.05
var path:=PackedVector3Array()

func read(host,key:String,id:int)->void:
 var grid:Dictionary=host.tracks.get(key,host.meshes[key])
 if host.tracks.has(key):
  var mesh:Dictionary=host.meshes[key]
  var file:=FileAccess.open(host.folder+key+".meshbin",FileAccess.READ)
  file.seek_end((id-int(mesh.n))*4)
  id=roundi(file.get_float())
 var data:=FileAccess.open(host.folder+key+".vat",FileAccess.READ)
 var stride:=int(grid.width)*int(grid.rows)
 for i in int(host.meshes[key].poses):
  data.seek((i*stride+id)*TEXEL_BYTES)
  path.append(Vector3(data.get_half(),data.get_half(),data.get_half()))

func point(pose:float)->Vector3:
 var i:=floori(pose)
 return path[i].lerp(path[mini(i+1,path.size()-1)],pose-i)

static func place(rows:PackedFloat32Array,i:int,back:float)->Vector3:
 var p:=Vector3(rows[i+3],rows[i+7],rows[i+11])
 return p+Vector3(rows[i+13],rows[i+4],rows[i+14])*back

static func bearing(rows:PackedFloat32Array,i:int,back:float)->float:
 return atan2(rows[i+2],rows[i])-rows[i+1]*1e3*back

static func pose(clip:Dictionary,t:float)->float:
 return clip.base+POSES*clampf((clip.start+t*clip.speed)/clip.length,0.,1.)

static func release(spell:Dictionary)->float:
 return roundf(spell.release/STEP)*STEP
