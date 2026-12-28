# Fractures grow along an irregular tree of cracks. Both edges of each join share a vertex.
extends RefCounted
var verts:=PackedVector3Array()
var tex:=PackedVector2Array()
var indices:=PackedInt32Array()
var dice:=RandomNumberGenerator.new()

func build()->ArrayMesh:
 dice.seed=32281
 for i in 14:
  var angle:=TAU*(i+dice.randf_range(-.29,.29))/14.
  var start:=Vector2.from_angle(angle)*dice.randf_range(.116,.41)
  var width:=dice.randf_range(.029,.072)
  branch(start,angle,dice.randf_range(.53,.98),width,2)
 var data:=[]
 data.resize(Mesh.ARRAY_MAX)
 data[Mesh.ARRAY_VERTEX]=verts
 data[Mesh.ARRAY_TEX_UV]=tex
 data[Mesh.ARRAY_INDEX]=indices
 var mesh:=ArrayMesh.new()
 mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
 return mesh

func branch(p:Vector2,direction:float,span:float,width:float,depth:int)->void:
 var count:=maxi(5,ceili(span*58.))
 var prev:=-1
 var turn:=direction
 for i in count+1:
  var f:=i/float(count)
  if dice.randf()<.29:turn=direction+dice.randf_range(-.97,.97)
  var a:=turn+dice.randf_range(-.64,.64)
  var tangent:=Vector2.from_angle(a)
  var normal:=Vector2.from_angle(.5*PI+turn)
  var r:=width*lerpf(1.,.021,pow(f,1.77))*dice.randf_range(.63,1.27)
  var first:=verts.size()
  for side in [-1.,1.]:
   var v:Vector2=p+normal*r*side
   verts.append(Vector3(v.x,0.,v.y))
   tex.append(Vector2(side,f))
  if prev>=0:
   for index in [prev,prev+1,first,first,first+1,prev+1]:indices.append(index)
  prev=first
  if depth>0 and f>.17 and f<.77 and dice.randf()<.078:
   var fork:=a+dice.randf_range(.65,1.36)*(-1. if dice.randf()<.5 else 1.)
   branch(p,fork,span*dice.randf_range(.23,.62),width*.44,depth-1)
  p+=tangent*span*dice.randf_range(.37,1.83)/count
