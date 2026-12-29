# Shared Tripo surfaces. A near mesh and its lower index buffers live in one ArrayMesh.
extends RefCounted
const Surface=preload("res://world/prop_surface.gd")
const INK=preload("res://world/salvage.gdshader")
const WIND={"banner":1,"shrub":2,"reeds":3}
var shapes:={}
var paints:={}
var positions:=[]

static func finish(view,mat:ShaderMaterial,key:String)->void:
 mat.set_shader_parameter("painted",view.picture(key))
 mat.set_shader_parameter("polish",view.picture(key+"-orm"))
 mat.set_shader_parameter("carved",view.picture(key+"-n"))

func material(view,id:String)->ShaderMaterial:
 if not paints.has(id):
  var m:ShaderMaterial=view.field.paint(INK)
  finish(view,m,"siege-"+id)
  Surface.apply(m,"siege-"+id)
  m.set_shader_parameter("bend",WIND.get(id,0))
  m.set_shader_parameter("exhibit",view.field.atlas==null)
  paints[id]=m
 return paints[id]

func mesh(view,id:String,distant:=false)->ArrayMesh:
 var tag:=id+"-field" if distant else id
 if shapes.has(tag):return shapes[tag]
 var key:="siege-"+id
 var spec:Dictionary=view.meshes[key]
 var src:ArrayMesh=view.mesh_for(key)
 var arrays:=src.surface_get_arrays(0)
 var file:=FileAccess.open(view.folder+key+".levels",FileAccess.READ)
 var lods:={}
 var steps:=[.003,.008,.021,.054] if id=="shrub" else [.006,.019,.054]
 for i in spec.levels.size():
  var count:=int(spec.levels[i])
  lods[steps[i]]=file.get_buffer(count*4).to_int32_array()
 arrays[Mesh.ARRAY_TEX_UV2]=file.get_buffer(int(spec.n)*8).to_vector2_array()
 if distant:
  arrays[Mesh.ARRAY_INDEX]=lods[steps[-2]]
  lods={steps[-1]:lods[steps[-1]]}
 var out:=ArrayMesh.new()
 out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,arrays,[],lods)
 shapes[tag]=out
 return out

func tick(seconds:float)->void:
 for id in WIND:
  if paints.has(id):paints[id].set_shader_parameter("seconds",seconds)

func show(view,id:String)->MeshInstance3D:
 var part:=MeshInstance3D.new()
 part.mesh=mesh(view,id)
 part.material_override=material(view,id)
 return part

# Only a plateau already reserved for solid decoration can take a wreck. Never reserve another ground cell.
func reserved(view,p:Vector2)->bool:
 var field=view.field
 var map:PackedByteArray=field.extras.shapes
 var span:int=view.span
 var centre:=Vector2i((p+Vector2.ONE*(span/2.)).floor())
 for z in range(-1,2):
  for x in range(-1,2):
   var cell:=centre+Vector2i(x,z)
   if cell.x<0 or cell.y<0 or cell.x>=span or cell.y>=span:return false
   if map[(cell.x+cell.y*span)*4]!=5:return false
   if absf(view.elevation(p+Vector2(x,z))-view.elevation(p))>.23:return false
 for old:Vector2 in positions:
  if old.distance_squared_to(p)<48.*48.:return false
 return true

func battlefield(view,parent:Node3D,row:Array)->bool:
 if row[0]!="basalt":return false
 var p:=Vector2(row[1],row[2])
 if not reserved(view,p):return false
 positions.append(p)
 # Preserve the 3x3 rock footprint with a wreck and a banner behind it. The sword leans against the left wheel.
 place(view,parent,"wreck",p+Vector2(.16,.1),2.3,-.91,.085)
 place(view,parent,"banner",p+Vector2(-1.,-.98),2.68,-.24,.16)
 place(view,parent,"arms",p+Vector2(-1.,.75),1.02,.27,.1)
 return true

func place(view,parent:Node3D,id:String,p:Vector2,size:float,yaw:float,bury:float)->void:
 var part:=show(view,id)
 part.position=Vector3(p.x,view.elevation(p)-bury,p.y)
 part.rotation.y=yaw
 part.scale=Vector3.ONE*size
 part.visibility_range_end=125.
 parent.add_child(part)
