# Delaunay glass with per-face centres in UV2 and barycentric seam distances in UV.
extends RefCounted

func make(count:int)->ArrayMesh:
 var rng:=RandomNumberGenerator.new()
 rng.seed=8206
 var points:=PackedVector2Array()
 for i in count:
  var rad:=pow(rng.randf(),.686)
  var a:=rng.randf()*TAU
  var p:=Vector2.from_angle(a)*rad
  points.append(p*Vector2(.97,.814))
 for i in 27:
  var s:=Vector2.from_angle(i*2.39996)
  points.append(s*(.97+.136*rng.randf())*Vector2(1.,.829))
 var order:=Geometry2D.triangulate_delaunay(points)
 var verts:=PackedVector3Array()
 var centres:=PackedVector2Array()
 var coords:=PackedVector2Array()
 var tri:=[Vector2.ZERO,Vector2.RIGHT,Vector2.DOWN]
 for j in range(0,order.size(),3):
  var pivot:Vector2=(points[order[j]]+points[order[j+1]]+points[order[j+2]])/3.
  for k in 3:
   var p:=points[order[j+k]]
   verts.append(Vector3(p.x,p.y,.0))
   centres.append(pivot)
   coords.append(tri[k])
 var data:=[]
 data.resize(Mesh.ARRAY_MAX)
 data[Mesh.ARRAY_VERTEX]=verts
 data[Mesh.ARRAY_TEX_UV]=coords
 data[Mesh.ARRAY_TEX_UV2]=centres
 var mesh:=ArrayMesh.new()
 mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
 return mesh
