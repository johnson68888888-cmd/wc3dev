# Cut the glass on the actual strokes first. Branch shorter fractures across each remaining convex pane.
extends RefCounted
var rng:=RandomNumberGenerator.new()
var vertices:=PackedVector3Array()
var centres:=PackedVector2Array()
var coords:=PackedVector2Array()
var indices:=PackedInt32Array()
var close:=false
var cuts:=PackedVector2Array()
var offsets:Vector3

func make(count:int,angles:Vector3,heights:Vector3,detail:bool)->ArrayMesh:
 rng.seed=8206
 close=detail
 offsets=heights
 var outline:=PackedVector2Array()
 for i in 35:
  outline.append(Vector2.from_angle(i*TAU/35.)*Vector2(1.017,.857))
 var panes:=[outline]
 for j in 3:
  var normal:=Vector2(-sin(angles[j]),cos(angles[j]))
  cuts.append(normal)
  var next:=[]
  for cell in panes:next.append_array(split(cell,normal,offsets[j]))
  panes=next
 var area:=measure(outline)
 for cell in panes:
  fracture(cell,maxi(1,roundi(count*measure(cell)/area)))
 var data:=[]
 data.resize(Mesh.ARRAY_MAX)
 data[Mesh.ARRAY_VERTEX]=vertices
 data[Mesh.ARRAY_TEX_UV]=coords
 data[Mesh.ARRAY_TEX_UV2]=centres
 data[Mesh.ARRAY_INDEX]=indices
 var mesh:=ArrayMesh.new()
 mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
 return mesh

func split(cell:PackedVector2Array,normal:Vector2,h:float)->Array:
 var left:=PackedVector2Array()
 var right:=PackedVector2Array()
 var prior:=cell[-1]
 var side:=prior.dot(normal)-h
 for point in cell:
  var d:=point.dot(normal)-h
  if side*d<.0:
   var border:=prior.lerp(point,side/(side-d))
   left.append(border)
   right.append(border)
  if d>=.0:right.append(point)
  if d<=.0:left.append(point)
  prior=point
  side=d
 if left.size()<3 or right.size()<3:return [cell]
 return [left,right]

func measure(cell:PackedVector2Array)->float:
 var area:=.0
 for i in cell.size():area+=cell[i-1].cross(cell[i])
 return absf(.5*area)

func middle(cell:PackedVector2Array)->Vector2:
 var sum:=Vector2.ZERO
 for point in cell:sum+=point
 return sum/cell.size()

# Finer splinters form near the blade and in the compressed region between all three seams.
func load_at(cell:PackedVector2Array)->float:
 var p:=middle(cell)
 var d:=INF
 for i in cuts.size():d=minf(d,absf(cuts[i].dot(p)-offsets[i]))
 return pow(measure(cell),.89)*(.61+.79*exp(-d*6.7)+.38*exp(-p.length()*3.))

func fracture(cell:PackedVector2Array,count:int)->void:
 var p:=middle(cell)
 if count<2 or measure(cell)<.000283:
  pane(p,cell)
  return
 var normal:=p.normalized().rotated(rng.randf_range(-.617,.617))
 if rng.randf()>.41:normal=normal.orthogonal()
 # Split long, narrow cells across their length so a radial fracture cannot become a strip of wire.
 var far:=Vector2.ZERO
 for v in cell:
  if (v-p).length_squared()>far.length_squared():far=v-p
 if far.length_squared()>measure(cell)*1.73:
  normal=far.normalized().rotated(rng.randf_range(-.741,.741))
 var chosen:=cell[rng.randi_range(0,cell.size()-1)]
 var slice:=p.lerp(chosen,rng.randf_range(.049,.551))
 var parts:=split(cell,normal,slice.dot(normal))
 if parts.size()<2:
  pane(p,cell)
  return
 var a:=load_at(parts[0])
 var b:=load_at(parts[1])
 var n:=clampi(roundi(count*a/(a+b)),1,count-1)
 fracture(parts[0],n)
 fracture(parts[1],count-n)

func point(v:Vector2,z:float,uv:Vector2,pivot:Vector2)->int:
 var at:=vertices.size()
 vertices.append(Vector3(v.x,v.y,z))
 centres.append(pivot)
 coords.append(uv)
 return at

# The fan centre is the only vertex with UV.x = 1. Internal diagonals never pick up a specular edge.
func pane(pivot:Vector2,cell:PackedVector2Array)->void:
 var root:=point(pivot,.0,Vector2.RIGHT,pivot)
 for p in cell:point(p,.0,Vector2.ZERO,pivot)
 for i in cell.size():
  var a:=root+1+i
  var b:=root+1+(i+1)%cell.size()
  indices.append_array(PackedInt32Array([root,a,b]))
  if not close:continue
  var x:=cell[i]
  var y:=cell[(i+1)%cell.size()]
  var uv:=Vector2(-1.,(y-x).angle())
  var z:=point(x,.0,uv,pivot)
  point(y,.0,uv,pivot)
  point(y,-.0061,uv,pivot)
  point(x,-.0061,uv,pivot)
  indices.append_array(PackedInt32Array([z,z+1,z+2,z,z+2,z+3]))
