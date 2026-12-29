# Curved triangular panes with shared edges. The normal channel stores the facet centre for the fall.
extends RefCounted
var vertices:=PackedVector3Array()
var centres:=PackedVector3Array()
var weights:=PackedVector2Array()
var segments:int
var tiers:int

func build(w:int,h:int)->ArrayMesh:
 segments=w
 tiers=h
 vertices.clear()
 centres.clear()
 weights.clear()
 for j in h:
  for i in w:
   var a:=corner(i,j)
   var b:=corner(i+1,j)
   var c:=corner(i,j+1)
   var d:=corner(i+1,j+1)
   if (i+j)%3==0 and j<h-1:
    triangle(a,b,d)
    triangle(a,d,c)
   else:
    triangle(a,b,c)
    if j<h-1:triangle(b,d,c)
 var arrays:=[]
 arrays.resize(Mesh.ARRAY_MAX)
 arrays[Mesh.ARRAY_VERTEX]=vertices
 arrays[Mesh.ARRAY_NORMAL]=centres
 arrays[Mesh.ARRAY_TEX_UV]=weights
 var m:=ArrayMesh.new()
 m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays)
 return m

func corner(i:int,j:int)->Vector3:
 if j==tiers:return Vector3.UP
 var a:=TAU*posmod(i,segments)/segments
 var h:=lerpf(-.24,PI*.5,j/float(tiers))
 var swirl:=.32*sin(2.*a+.81*j)+.27*cos(3.*a-.69*j)
 h+=sin(9.*a+7.41*j)*.037+cos(a*13.-j*4.37)*.023
 a+=swirl*TAU/segments
 return Vector3(sin(a)*cos(h),sin(h),cos(a)*cos(h))

func triangle(a:Vector3,b:Vector3,c:Vector3)->void:
 var centre:=(a+b+c).normalized()
 vertices.append(a)
 vertices.append(b)
 vertices.append(c)
 for i in 3:centres.append(centre)
 weights.append(Vector2.ZERO)
 weights.append(Vector2.RIGHT)
 weights.append(Vector2.DOWN)
