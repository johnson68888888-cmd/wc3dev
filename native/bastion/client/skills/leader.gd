# A connected three-dimensional discharge. Every offshoot starts at a vertex of its parent.
extends RefCounted
const UP=Vector3.UP
const KEYS=["bolt0","bolt1","bolt2","bolt3","bolt4"]
var distant:=false
var dice:=RandomNumberGenerator.new()
var verts:=PackedVector3Array()
var along:=PackedVector3Array()
var sides:=PackedVector2Array()
var weights:=PackedVector2Array()
var indices:=PackedInt32Array()

func build(seed:int,low:=false)->ArrayMesh:
 distant=low
 dice.seed=seed*41171+702
 fork(Vector3.ZERO,Vector3.BACK,1.,0,8)
 var data:=[]
 data.resize(Mesh.ARRAY_MAX)
 data[Mesh.ARRAY_VERTEX]=verts
 data[Mesh.ARRAY_NORMAL]=along
 data[Mesh.ARRAY_TEX_UV]=sides
 data[Mesh.ARRAY_TEX_UV2]=weights
 data[Mesh.ARRAY_INDEX]=indices
 var mesh:=ArrayMesh.new()
 mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
 return mesh

func bend(a:Vector3,b:Vector3,level:int,points:PackedVector3Array)->void:
 if level<=0:
  points.append(b)
  return
 var d:=a.direction_to(b)
 var axis:=d.cross(UP if absf(d.y)<.93 else Vector3.RIGHT).normalized()
 var t:=dice.randf_range(.34,.63)
 var size:=a.distance_to(b)*dice.randf_range(.046,.213)
 var off:=axis.rotated(d,dice.randf()*TAU)*size
 var mid:=a.lerp(b,t)+off
 bend(a,mid,level-1,points)
 bend(mid,b,level-1,points)

func fork(a:Vector3,b:Vector3,w:float,depth:int,level:int)->void:
 var path:=PackedVector3Array([a])
 bend(a,b,level,path)
 var n:=path.size()-1
 var strength:=dice.randf_range(.71,1.)
 # Both meshes use the same path, including the roots of branches that are invisible at distance.
 var stride:=4 if distant else 1
 var count_path:=0 if distant and depth>1 else n
 for j in range(0,count_path,stride):
  var start:=path[j]
  var next:=path[mini(n,j+stride)]
  var length:=start.distance_to(next)
  if length<.000001:continue
  var tangent:=start.direction_to(next)
  var first:=verts.size()
  var f:=j/float(n)
  var width:=w*lerpf(1.,.052 if depth else .67,f*f)*strength
  for corner in [Vector2.ZERO,Vector2.RIGHT,Vector2.ONE,Vector2.DOWN]:
   verts.append(start)
   along.append(tangent)
   sides.append(corner)
   weights.append(Vector2(width,length))
  for off in [0,1,2,2,3,0]:indices.append(first+off)
 if depth>=3:return
 var count:=(11 if not depth else (dice.randi_range(2,5) if depth==1 else dice.randi_range(0,2)))
 for i in count:
  var j:=dice.randi_range(1,n-1)
  var v:=path[j]
  var dir:=a.direction_to(b)
  var side:=dir.cross(UP if absf(dir.y)<.93 else Vector3.RIGHT).normalized()
  side=side.rotated(dir,dice.randf()*TAU)
  var axis:=dir.rotated(side,dice.randf_range(.46,1.68))
  var scale_by:=a.distance_to(b)*dice.randf_range(.12,.42)
  var end:=v+axis*scale_by
  if i==0 and depth==0:
   end=path[mini(n,j+dice.randi_range(17,54))]
  var k:=dice.randf_range(.19,.44) if depth==0 else dice.randf_range(.26,.67)
  fork(v,end,w*k,depth+1,6 if not depth else (4 if depth==1 else 3))

static func shape(seed:int,low:bool)->ArrayMesh:return new().build(seed,low)

static func setup(b)->void:
 var ahead:GDScript=load("res://world/ahead.gd")
 for j in KEYS.size():
  b.layer(KEYS[j],ahead.take(KEYS[j]),preload("res://skills/bolt.gdshader"),114,5,ahead.take(KEYS[j]+"-low"))
  await b.rest()

static func strike(b,start:Vector3,end:Vector3,width:float,t:float,k:float,id:int,spread:=1.,flat:=false)->void:
 if k<.014 or width<=0.:return
 var len:=start.distance_to(end)
 if len<.035:return
 var axis:=start.direction_to(end)
 var side:=axis.cross(UP if absf(axis.y)<.93 else Vector3.RIGHT).normalized()
 if not flat:side=side.rotated(axis,id*1.911)
 var high:=axis.cross(side)
 var basis:=Basis(side*len*spread,high*len*spread*(.236 if flat else 1.),end-start)
 var seed:=float(posmod(id,4093)+1)
 if b.distant:width*=1.21
 b.emit(KEYS[posmod(id,KEYS.size())],start,basis,Color(width,t,-seed if flat else seed,k))
