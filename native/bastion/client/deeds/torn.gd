# Pieces of broken ground for the painters of moves. The shaders cut each one by its seed out of the shared meshes here.
extends RefCounted
const AROUND:=40
# Share of the outline, share of the thickness, bed. Two rows at one depth make a ledge.
const BEDS:=[[.45,0.,0],[.82,0.,0],[1.,0.,0],[1.,.03,0],[1.,.2,1],[1.,.2,2],[1.,.45,2],[1.,.45,3],[1.,.74,3],
 [1.,.74,4],[.96,1.,5],[.66,1.,7],[.34,1.,7]]
static var inks:=[]
static var worn:=[]

static func dress(world,shader:Shader)->ShaderMaterial:
 var m:=ShaderMaterial.new()
 m.shader=shader
 m.set_shader_parameter("fibre",preload("res://fire/hearth.gd").weave())
 m.set_shader_parameter("cliff",world.tex("cliff"))
 inks.append(m)
 worn=[]
 return m

static func slab(world,faces:bool,thick:float,narrow:float,broad:Vector2)->ShaderMaterial:
 var m:=dress(world,preload("res://deeds/torn.gdshader"))
 m.set_shader_parameter("faces",faces)
 m.set_shader_parameter("thick",thick)
 m.set_shader_parameter("narrow",narrow)
 m.set_shader_parameter("broad",broad)
 return m

static func chunk(world,tooth:bool,scale:float)->ShaderMaterial:
 var m:=dress(world,preload("res://deeds/chunk.gdshader"))
 m.set_shader_parameter("tooth",tooth)
 m.set_shader_parameter("scale",scale)
 return m

## The land lends its layers and weights. Maps change under a running client, and so does the keep's square.
static func borrow(world)->void:
 var field=world.field
 if field==null or inks.is_empty():return
 var land:ShaderMaterial=field.land
 var drill:=land==null
 var keep:=Vector2.ZERO
 if not drill:
  var at=land.get_shader_parameter("keep")
  if at!=null:keep=at
 var now:=[field.get_instance_id(),keep]
 if worn==now:return
 if drill:
  for node in field.get_children():
   if node is MeshInstance3D and node.material_override is ShaderMaterial \
    and node.material_override.shader==field.DRILL:land=node.material_override
 if land==null:return
 worn=now
 for m:ShaderMaterial in inks:
  for key in ["fine_alb","fine_nrm","coarse_alb","coarse_nrm"]:m.set_shader_parameter(key,
   land.get_shader_parameter(key))
  m.set_shader_parameter("weights",land.get_shader_parameter("weights" if drill else "paths"))
  m.set_shader_parameter("wide",256. if drill else float(land.get_shader_parameter("paths_width")))
  m.set_shader_parameter("square",Vector2.ZERO if drill else keep-Vector2(land.get_shader_parameter("plaza")))
  m.set_shader_parameter("reach",0. if drill else float(field.span))
  if drill:continue
  for key in ["realm","tundra","rainy"]:m.set_shader_parameter(key,land.get_shader_parameter(key))

## A disc in beds, unit radius: the shader cuts its outline. UV: share of the depth, bed.
static func tile()->ArrayMesh:
 var tool:=SurfaceTool.new()
 tool.begin(Mesh.PRIMITIVE_TRIANGLES)
 tool.set_normal(Vector3.UP)
 tool.set_uv(Vector2.ZERO)
 tool.add_vertex(Vector3.ZERO)
 for row in BEDS:
  for i in AROUND:
   var a:=TAU*i/AROUND
   tool.set_uv(Vector2(row[1],row[2]))
   tool.add_vertex(Vector3(sin(a)*row[0],-row[1],cos(a)*row[0]))
 tool.set_uv(Vector2(1.,7.))
 tool.add_vertex(Vector3(0.,-1.,0.))
 var last:=1+BEDS.size()*AROUND
 for i in AROUND:
  var j:=(i+1)%AROUND
  for v in [0,1+j,1+i,last,last-AROUND+i,last-AROUND+j]:tool.add_index(v)
  for k in BEDS.size()-1:
   var one:=1+k*AROUND
   var two:=one+AROUND
   for v in [one+i,one+j,two+i,two+i,one+j,two+j]:tool.add_index(v)
 return tool.commit()

## A round body whose corners are shared, for the shader to split into facets.
static func ball(around:int,up:int)->ArrayMesh:
 var s:=SphereMesh.new()
 s.radius=.5
 s.height=1.
 s.radial_segments=around
 s.rings=up
 var out:=ArrayMesh.new()
 out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,s.get_mesh_arrays())
 return out
