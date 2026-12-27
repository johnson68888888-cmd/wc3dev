# The strategic tree level is measured from the near fir: the same height, girth and painted needles in four skirts.
extends RefCounted
const TIERS:=4
const POINTS:=7

static func reduce(source:ArrayMesh)->ArrayMesh:
 var from:=source.surface_get_arrays(0)
 var verts:PackedVector3Array=from[Mesh.ARRAY_VERTEX]
 var coords:PackedVector2Array=from[Mesh.ARRAY_TEX_UV]
 var top:=0.
 for v in verts:top=maxf(top,v.y)
 var low:=top*.13
 var band:=(top-low)/TIERS
 var girth:=PackedFloat32Array()
 for t in TIERS:
  var wide:=.12
  for v in verts:
   if v.y>=low+band*(t-.3) and v.y<low+band*(t+.7):wide=maxf(wide,Vector2(v.x,v.z).length())
  girth.append(wide)
 var out:=PackedVector3Array()
 var normal:=PackedVector3Array()
 var uv:=PackedVector2Array()
 for t in TIERS:
  var y:=low+band*t
  var peak:=Vector3(0.,minf(top,y+band*(1.75 if t<TIERS-1 else 1.)),0.)
  for i in POINTS*2:
   var ring:=[]
   for k in 2:
    var j:=(i+k)%(POINTS*2)
    var a:=TAU*(j+t*.7)/(POINTS*2)
    var r:=girth[t]*(.98 if j%2==0 else .62)
    ring.append(Vector3(cos(a)*r,y+(0. if j%2==0 else band*.3),sin(a)*r))
   var face:=[peak,ring[0],ring[1]]
   var n:Vector3=(ring[0]-peak).cross(ring[1]-peak).normalized()
   if n.y<0.:
    n=-n
    face=[peak,ring[1],ring[0]]
   for p in face:
    out.append(p)
    # Boughs droop flatter than these cones, so snow and sky light need the raised normal.
    normal.append((n+Vector3.UP*.8).normalized())
    uv.append(coords[nearest(verts,p)])
 var data:=[]
 data.resize(Mesh.ARRAY_MAX)
 data[Mesh.ARRAY_VERTEX]=out
 data[Mesh.ARRAY_NORMAL]=normal
 data[Mesh.ARRAY_TEX_UV]=uv
 var mesh:=ArrayMesh.new()
 mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
 return mesh

static func nearest(verts:PackedVector3Array,p:Vector3)->int:
 var best:=0
 for i in verts.size():
  if verts[i].distance_squared_to(p)<verts[best].distance_squared_to(p):best=i
 return best
