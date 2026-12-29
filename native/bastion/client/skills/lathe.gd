# Machine small metal parts at equip time. Local +Z faces the wearer. UV.x is the finish on this facet.
extends RefCounted
const GILT=1
const EDGE=2
const BRASS=3
const BLACK=4
const LUME=5
const RUBY=6
const SILVER=7
const INK=8
var far:=false
var vertices:=PackedVector3Array()
var coat:=PackedVector2Array()
var faces:=PackedInt32Array()
var offset:=Vector2.ZERO
var angle:=.0

func mesh()->ArrayMesh:
 var data:=[]
 data.resize(Mesh.ARRAY_MAX)
 data[Mesh.ARRAY_VERTEX]=vertices
 data[Mesh.ARRAY_TEX_UV]=coat
 data[Mesh.ARRAY_INDEX]=faces
 var out:=ArrayMesh.new()
 out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
 return out

func quad(a:Vector3,b:Vector3,c:Vector3,d:Vector3,finish:int)->void:
 var at:=vertices.size()
 vertices.append(a)
 vertices.append(b)
 vertices.append(c)
 vertices.append(d)
 var style:=Vector2(finish,0.)
 for i in 4:coat.append(style)
 faces.append(at)
 faces.append(at+1)
 faces.append(at+2)
 faces.append(at)
 faces.append(at+2)
 faces.append(at+3)

func point(p:Vector2,z:float)->Vector3:
 var v:=(offset+p).rotated(angle)
 return Vector3(v.x,v.y,z)

# Vector3(radius, height, finish to the next point) runs around the cross section.
func turn(profile:Array,n:=160)->void:
 if far:n=maxi(8,n/2)
 for i in n:
  var a:=Vector2.from_angle(TAU*i/n)
  var b:=Vector2.from_angle(TAU*(i+1)/n)
  for j in profile.size()-1:
   var p:Vector3=profile[j]
   var q:Vector3=profile[j+1]
   quad(point(p.x*a,p.y),point(p.x*b,p.y),point(q.x*b,q.y),point(q.x*a,q.y),int(p.z))

func rim(r:float,w:float,z:float,finish:int,n:=128)->void:
 turn([Vector3(r-w,z,BRASS),Vector3(r-w*.63,z+w*.72,finish),
  Vector3(r+w*.46,z+w*.72,EDGE),Vector3(r+w,z,0.)],n)

# A tapered stroke built on a dark foot, with light-catching chamfers on all four sides.
func stroke(a:Vector2,b:Vector2,w:float,v:float,z:float,finish:=GILT,h:=.012)->void:
 var d:=(b-a).normalized()
 var n:=d.orthogonal()
 var bevel:=minf(.0043,minf(w,v)*.47)
 var x:=[a-n*w,b-n*v,b+n*v,a+n*w]
 var inner:=[a-n*(w-bevel)+d*bevel,b-n*(v-bevel)-d*bevel,b+n*(v-bevel)-d*bevel,a+n*(w-bevel)+d*bevel]
 for i in 4:
  var j:=(i+1)%4
  var foot:=z-h
  if not far:
   foot=z-bevel
   quad(point(x[i],z-h),point(x[j],z-h),point(x[j],foot),point(x[i],foot),BRASS)
  var side:=EDGE if finish!=BLACK and finish!=INK else BRASS
  quad(point(x[i],foot),point(x[j],foot),point(inner[j],z),point(inner[i],z),side)
 quad(point(inner[0],z),point(inner[1],z),point(inner[2],z),point(inner[3],z),finish)

func spoke(base:float,end:float,w:float,v:float,z:float,finish:=GILT,h:=.012)->void:
 stroke(Vector2(.0,base),Vector2(.0,end),w,v,z,finish,h)
