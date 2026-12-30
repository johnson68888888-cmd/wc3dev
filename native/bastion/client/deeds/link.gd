# One link along Y, a metre long: a rounded loop of bent rod.
const STUDS=7
const RAD=.093
const SHANK=.196
static func mesh(riveted:=false)->ArrayMesh:
 var loop:=[]
 for p in [[.5,0.],[.43,.155],[.25,.196],[-.25,.196],[-.43,.155],[-.5,0.],[-.43,-.155],[-.25,-.196],[.25,-.196],
  [.43,-.155]]:loop.append(Vector3(-p[1],p[0],0.))
 var at:=PackedVector3Array()
 var up:=PackedVector3Array()
 var ix:=PackedInt32Array()
 var n:=loop.size()
 for i in 21:
  var f:=i*.5
  var k:=int(f)
  var spot:Vector3=loop[k%n].cubic_interpolate(loop[(k+1)%n],loop[(k+n-1)%n],loop[(k+2)%n],f-k)
  var out:Vector3=Vector3(spot.x*2.,spot.y*.5,0.).normalized()
  for j in 7:
   var a:=TAU*j/6.
   var way:=out*cos(a)+Vector3(0.,0.,sin(a))
   at.append(spot+way*.067)
   up.append(way)
   if i<20 and j<6:
    var q:=i*7+j
    ix.append_array([q,q+1,q+8,q+8,q+7,q])
 if riveted:
  for side in [-1.,1.]:rivet(at,up,ix,side)
 var data:=[]
 data.resize(Mesh.ARRAY_MAX)
 data[Mesh.ARRAY_VERTEX]=at
 data[Mesh.ARRAY_NORMAL]=up
 data[Mesh.ARRAY_INDEX]=ix
 return preload("res://world/batches.gd").triangles(data)

static func rivet(at:PackedVector3Array,up:PackedVector3Array,ix:PackedInt32Array,side:float)->void:
 var centre:=Vector3(SHANK,.0,.0)
 var normal:=Vector3.BACK*side
 var start:=at.size()
 at.append(centre+normal*RAD)
 up.append(normal)
 for i in STUDS:
  var rim:=Vector3.RIGHT.rotated(Vector3.BACK,TAU*i/STUDS)
  at.append(centre+rim*RAD)
  up.append(rim)
  var a:=start+1+i
  var b:=start+1+(i+1)%STUDS
  ix.append_array([start,a,b] if side<0. else [start,b,a])
