# The backing plate and front lip part together. Close the revealed cross sections with torn steel.
extends "res://deeds/father/fracture.gd"
const HOURS=Clock.PIECES/2
const FACET=4
const WEB=.48
const CUT=0
var formed:=false
var fittings:=0

# Split the long underside at the same radius as the chapter ring. All raised work keeps the original tessellation.
func turn(profile:Array,n:=160)->void:
 if formed:
  super.turn(profile,n)
  return
 formed=true
 var split:=0
 for p in profile:
  if is_equal_approx(p.x,WEB):break
  split+=1
 assert(split<profile.size(),"chapter ring requires a backing plate")
 var back:=Vector3(WEB,profile.front().y,BLACK)
 var lip:Vector3=profile[split]
 var inner:=[profile.front(),Vector3(WEB,back.y,CUT)]
 inner.append_array(profile.slice(split))
 var outer:=[back]
 outer.append_array(profile.slice(1,split))
 outer.append(Vector3(WEB,lip.y,CUT))
 outer.append(back)
 section(inner,n,0)
 section(outer,n,HOURS)
 fittings=vertices.size()

func section(path:Array,n:int,base:int)->void:
 var first:=vertices.size()
 super.turn(path,n)
 var steps:=maxi(8,n/2) if far else n
 var span:=(path.size()-1)*FACET
 var polygon:=PackedVector2Array()
 for p in path:polygon.append(Vector2(p.x,p.y))
 if polygon[0]==polygon[-1]:polygon.resize(polygon.size()-1)
 var triangles:=Geometry2D.triangulate_polygon(polygon)
 assert(not triangles.is_empty(),"a cut must expose solid iron")
 for i in steps:
  var id:=base+roundi((i+.5)*HOURS/steps)%HOURS
  var start:=first+i*span
  for j in range(start,start+span):coat[j].y=id
  var previous:=base+posmod(roundi((i-.5)*HOURS/steps),HOURS)
  if previous!=id:
   var ray:=Vector2.from_angle(TAU*i/steps)
   cap(ray,polygon,triangles,id)
   cap(ray,polygon,triangles,previous)

func cap(ray:Vector2,polygon:PackedVector2Array,triangles:PackedInt32Array,id:int)->void:
 var first:=vertices.size()
 for p in polygon:
  vertices.append(Vector3(ray.x*p.x,ray.y*p.x,p.y))
  coat.append(Vector2(CUT,id))
 for j in triangles:faces.append(first+j)

func mesh()->ArrayMesh:
 for i in range(fittings,vertices.size(),FACET):
  var p:Vector3=(vertices[i]+vertices[i+2])*.5
  var id:=posmod(roundi(atan2(p.y,p.x)*HOURS/TAU),HOURS)
  if Vector2(p.x,p.y).length()>=WEB:id+=HOURS
  for j in FACET:coat[i+j].y=id
 return super.mesh()
