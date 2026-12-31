# Build the working parts and materials of a horde building.
extends Node3D

const SURFACE=preload("res://colony/colony.gdshader")
const Surface=preload("res://world/prop_surface.gd")
const Hall=preload("res://colony/hall.gd")
const SITES={"R01":1,"R02":2,"R03":3,"R04":4,"R05":5,"R06":6,"T01":7,"T02":8,"T03":9,"T04":10,"T05":11}
# The light in the painting of a workshop.
const HUES={"F01":1,"B01":1,"B04":1,"B05":1,"F03":2,"F05":3,"E05":3,"B06":4,"F07":5,"B02":5}
# Metres at which the simpler mesh takes over.
const FAR:=95.
const NOZZLE=[Vector3(.0198,1.3899,-.3663),Vector3(-.0099,1.6334,.7682)]
const CORE:=Vector3(0.,2.4694,0.)
const AXLE=[Vector3(-.2368,1.1214,.429),Vector3(-.0207,2.2781,-1.317)]
const LAUNCH:=1.833
# Seconds a shot and what it leaves behind are seen.
const LASTS={"D03":2.6,"D04":2.2,"D05":2.4}
static var table:Dictionary
# Things that stand by themselves (tools/props.mjs): what they are made of, and how they hang and turn on show.
static var goods:Dictionary
var good:={}
static var shapes:={}
var view
var id:String
var row:Dictionary
var skin:ShaderMaterial
var parts:={}
var bodies:Array[GeometryInstance3D]=[]
var before:=-1.
# What it has been told to do.
var busy:=false
var open:=false
var target=null
# It stands in a match. A wall is one stretch of a run and a gun shoots when the rules say so.
var lone:=false
var spent:=0.
var labour:=0.
var lift:=0.
var next:=1.4
var aim:=0.
var shots:=[]
var fired:=0
var bone:MeshInstance3D

func raise(host,key:String,p:Vector2)->void:
 view=host
 id=key
 position=Vector3(p.x,view.elevation(p),p.y)
 if table.is_empty():table=view.read_json("colony")
 if goods.is_empty():goods=Surface.goods(view)
 if goods.props.has(id):stock()
 elif table.has(id):plan()
 else:
  for part in view.works.forms.form(id):
   add_level(self,part.near,part.skin,0.,FAR)
   add_level(self,part.far,part.skin,FAR,0.)
  labour=1.

func stock()->void:
 good=goods.props[id]
 for d in good.parts:
  var node:=Node3D.new()
  node.position=Vector3(d.x,d.y,d.z)
  node.rotation.y=d.yaw
  add_child(node)
  for piece in goods.meshes[d.mesh]:
   var pair:=shape(piece)
   add_level(node,pair[0],cloth(piece),0.,FAR*.35)
   add_level(node,pair[1],cloth(piece),FAR*.35,0.)
 labour=1.

# A cleared camp goes dark and cold.
var alight:=true
func burns(on:bool)->void:
 if on==alight:return
 alight=on
 for b in bodies:b.set_instance_shader_parameter("lit",1. if on else 0.)

static var cloths:={}
func cloth(piece:Dictionary)->ShaderMaterial:
 var key:String=piece.paint
 if not cloths.has(key):
  var m:=ShaderMaterial.new()
  if Hall.ROWS.has(key):Hall.dress(m,key)
  else:m.shader=preload("res://colony/good.gdshader")
  Surface.apply(m,key)
  view.prefetch([key,key+"-orm"]+([key+"-n"] if piece.relief else []))
  m.set_shader_parameter("paint",view.picture(key))
  m.set_shader_parameter("orm",view.picture(key+"-orm"))
  if piece.relief:m.set_shader_parameter("bumps",view.picture(key+"-n"))
  m.set_shader_parameter("glow",int(piece.glow))
  cloths[key]=m
 return cloths[key]

func add_level(node:Node3D,mesh:Mesh,m:Material,near:float,far:float)->void:
 var body:=MeshInstance3D.new()
 body.mesh=mesh
 body.material_override=m
 body.visibility_range_begin=near
 body.visibility_range_end=far
 # Wings and leaves reach out of the box of the model that stands still.
 if Hall.ROWS.has(id):body.extra_cull_margin=3.
 node.add_child(body)
 bodies.append(body)

func shape(d:Dictionary)->Array:
 if not shapes.has(d.mesh):shapes[d.mesh]=view.works.forms.shape(d)
 return shapes[d.mesh]

static func knows(host,key:String)->bool:
 if table.is_empty():table=host.read_json("colony")
 return table.has(key)

func plan()->void:
 row=table[id]
 rotation.y=row.yaw
 scale=Vector3.ONE*row.size
 skin=ShaderMaterial.new()
 skin.shader=SURFACE
 var key:="colony-"+id
 view.prefetch([key,key+"-n",key+"-orm"])
 skin.set_shader_parameter("paint",view.picture(key))
 skin.set_shader_parameter("relief",view.picture(key+"-n"))
 skin.set_shader_parameter("orm",view.picture(key+"-orm"))
 skin.set_shader_parameter("site",12 if id[0]=="D" else SITES.get(id,0))
 # Only a wall segment may lose its top. A working tower still supports a projectile or a gem.
 skin.set_shader_parameter("wall",id=="D01")
 skin.set_shader_parameter("hue",HUES.get(id,0))
 if row.has("local"):
  skin.set_shader_parameter("local_scale",Vector3(row.local[0],row.local[1],row.local[2]))
  skin.set_shader_parameter("local_off",Vector3(row.local[3],row.local[4],row.local[5]))
 for d in row.parts:
  var node:=Node3D.new()
  node.position=Vector3(d.pivot[0],d.pivot[1],d.pivot[2])
  add_child(node)
  parts[d.get("name","body")]=node
  var m:Material=skin
  if d.get("name","")=="payload":
   m=skin.duplicate()
   m.set_shader_parameter("site",13)
  var pair:=shape(d)
  add_level(node,pair[0],m,0.,FAR)
  add_level(node,pair[1],m,FAR,0.)
 if id=="D02":parts.upper.scale.y=1.57
 if id=="D04":gem()
 if id=="D05":
  bone=parts.payload.get_child(0).duplicate()
  bone.top_level=true
  bone.visibility_range_end=0.
  bone.hide()
  add_child(bone)
 if id=="T05":pane()
 if id=="T04":wake()

# How a stretch of wall stands once it has been fought over: hardly touched, cracked, or broken down.
const STRETCH=[.2,.62,.95,.74,.12]
# A wall is judged as a run of its segments, joined rib to rib.
func stretch(hurt:bool)->void:
 for i in STRETCH.size():
  var loss:float=STRETCH[i] if hurt else 0.
  var node:Node3D=parts.body if i==2 else null
  if not node:
   if not parts.has("run%d"%i):
    parts["run%d"%i]=parts.body.duplicate()
    add_child(parts["run%d"%i])
   node=parts["run%d"%i]
  node.position=Vector3((i-2)/scale.x,-(.23 if loss>.65 else .072 if loss>.35 else 0.)/scale.x,0.)
  node.rotation.x=.1*sin(i*2.4)*loss
  for b in node.get_children():b.set_instance_shader_parameter("worn",loss)

func wear(loss:float)->void:
 if id=="D01" and not lone:return stretch(loss>0.)
 for b in bodies:b.set_instance_shader_parameter("worn",loss)

# Where a wall turns, a second stretch lies across it as the first arm of a city wall does.
func corner(across)->void:
 if across and not parts.has("arm"):
  parts.arm=parts.body.duplicate()
  add_child(parts.arm)
  for b in parts.arm.get_children():bodies.append(b)
 if not parts.has("arm"):return
 parts.arm.visible=across!=null
 if across:parts.arm.transform=across.transform

func gem()->void:
 var at:=PackedVector3Array()
 var rings:=[[-.51,.008],[-.22,.246],[.016,.317],[.24,.241],[.51,.008]]
 var spot:=func(i:int,j:int)->Vector3:
  var a:=(j+.5*(i%2))*PI/4.
  return Vector3(rings[i][1]*sin(a),rings[i][0],rings[i][1]*cos(a))
 for i in 4:
  for j in 8:
   var d:=1 if i%2==0 else -1
   for c in [[i,j],[i,j+d],[i+1,j],[i,j+d],[i+1,j+d],[i+1,j]]:at.append(spot.call(c[0],c[1]))
 var up:=PackedVector3Array()
 var lines:=PackedVector3Array()
 for i in range(0,at.size(),3):
  var n:=(at[i+2]-at[i]).cross(at[i+1]-at[i]).normalized()
  for j in 3:
   up.append(n)
   lines.append_array([at[i+j],at[i+(j+1)%3]])
 var data:=[]
 data.resize(Mesh.ARRAY_MAX)
 data[Mesh.ARRAY_VERTEX]=at
 data[Mesh.ARRAY_NORMAL]=up
 var mesh:=ArrayMesh.new()
 mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
 var node:=MeshInstance3D.new()
 node.mesh=mesh
 node.material_override=ShaderMaterial.new()
 node.material_override.shader=preload("res://colony/gem.gdshader")
 node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 node.position=CORE
 add_child(node)
 bodies.append(node)
 parts.core=node
 var edges:=[]
 edges.resize(Mesh.ARRAY_MAX)
 edges[Mesh.ARRAY_VERTEX]=lines
 var wire:=ArrayMesh.new()
 wire.add_surface_from_arrays(Mesh.PRIMITIVE_LINES,edges)
 var facets:=MeshInstance3D.new()
 facets.mesh=wire
 var ink:=StandardMaterial3D.new()
 ink.shading_mode=BaseMaterial3D.SHADING_MODE_UNSHADED
 ink.transparency=BaseMaterial3D.TRANSPARENCY_ALPHA
 ink.blend_mode=BaseMaterial3D.BLEND_MODE_ADD
 # Each edge is drawn from both of its faces.
 ink.albedo_color=Color(Color("#88faff"),.31)
 facets.material_override=ink
 facets.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 node.add_child(facets)

func pane()->void:
 var node:=MeshInstance3D.new()
 var quad:=QuadMesh.new()
 quad.size=Vector2(1.37,3.44)
 node.mesh=quad
 node.position.y=2.23
 node.rotation.y=PI*.5
 node.material_override=ShaderMaterial.new()
 node.material_override.shader=preload("res://colony/rift.gdshader")
 node.material_override.render_priority=1
 add_child(node)
 parts.pane=node

# Three fronts before each mouth of the horn.
func wake()->void:
 var at:=PackedVector3Array()
 var out:=PackedVector3Array()
 var axis:=PackedFloat32Array()
 var uv:=PackedVector2Array()
 var late:=PackedVector2Array()
 var ix:=PackedInt32Array()
 for side in 2:
  var dz:=Vector3(.63,.59,-.59 if side else .59).normalized()
  var dx:=Vector3(dz.z,0.,-dz.x).normalized()
  var dy:=dz.cross(dx)
  for i in 3:
   var n:=at.size()
   for c in [Vector2(-1,-1),Vector2(1,-1),Vector2(1,1),Vector2(-1,1)]:
    at.append(Vector3(-.12,2.37,-1.27) if side else Vector3(.24,2.37,1.09))
    out.append(dx*c.x+dy*c.y)
    axis.append_array([dz.x,dz.y,dz.z,0.])
    uv.append(c)
    late.append(Vector2(side*.108+i*.028,0.))
   ix.append_array([n,n+1,n+2,n,n+2,n+3])
 var data:=[]
 data.resize(Mesh.ARRAY_MAX)
 data[Mesh.ARRAY_VERTEX]=at
 data[Mesh.ARRAY_NORMAL]=out
 data[Mesh.ARRAY_CUSTOM0]=axis
 data[Mesh.ARRAY_TEX_UV]=uv
 data[Mesh.ARRAY_TEX_UV2]=late
 data[Mesh.ARRAY_INDEX]=ix
 var mesh:=ArrayMesh.new()
 mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data,[],{},
  Mesh.ARRAY_CUSTOM_RGBA_FLOAT<<Mesh.ARRAY_FORMAT_CUSTOM0_SHIFT)
 mesh.custom_aabb=AABB(Vector3(-3,-1,-5),Vector3(7,8,10))
 var node:=MeshInstance3D.new()
 node.mesh=mesh
 node.material_override=ShaderMaterial.new()
 node.material_override.shader=preload("res://colony/wake.gdshader")
 node.material_override.render_priority=6
 node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 add_child(node)
 bodies.append(node)
 parts.wake=node
