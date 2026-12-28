# What every painter of moves shares: layers of strokes the simulation library fills, and ground that remembers.
extends Node3D
const REMEMBERS:=38.
var world
var layers:Array[MultiMeshInstance3D]=[]
var clocks:Array[ShaderMaterial]=[]
var ground:MeshInstance3D
var soil:=ShaderMaterial.new()
var marks:ImageTexture
var ready_:=false
var shown:=false

func prepare(host)->void:
 world=host

func relief(inks:Array)->void:
 var img:=Image.create_from_data(world.height_side+1,world.height_side+1,false,Image.FORMAT_RF,world.world_h.to_byte_array())
 var map:=ImageTexture.create_from_image(img)
 for m in inks:
  m.set_shader_parameter("height_map",map)
  m.set_shader_parameter("span",float(world.height_side))

func ink(shader:Shader,order:int)->ShaderMaterial:
 var m:=ShaderMaterial.new()
 m.shader=shader
 m.render_priority=order
 m.set_shader_parameter("fibre",preload("res://fire/hearth.gd").weave())
 clocks.append(m)
 return m

func layer(mesh:Mesh,m:Material,shadow:=false)->void:
 var node:MultiMeshInstance3D=world.batch(mesh,m,shadow)
 node.multimesh.custom_aabb=AABB(Vector3(-600,-60,-600),Vector3(1200,200,1200))
 node.hide()
 layers.append(node)

func sheet(shader:Shader)->void:
 soil.shader=shader
 soil.render_priority=1
 clocks.append(soil)
 var plane:=PlaneMesh.new()
 plane.size=Vector2(REMEMBERS,REMEMBERS)
 plane.subdivide_width=75
 plane.subdivide_depth=75
 ground=MeshInstance3D.new()
 ground.mesh=plane
 ground.material_override=soil
 ground.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 ground.custom_aabb=AABB(Vector3(-600,-60,-600),Vector3(1200,200,1200))
 add_child(ground)

func remember(bytes:PackedByteArray)->void:
 ground.show()
 var img:=Image.create_from_data(128,128,false,Image.FORMAT_RGBA8,bytes)
 if marks:marks.update(img)
 else:
  marks=ImageTexture.create_from_image(img)
  soil.set_shader_parameter("field",marks)
 soil.set_shader_parameter("corner",world.focus.round())

func tick(back:float)->void:
 var now:float=maxf(0.,world.current.step-back)*.05
 for m in clocks:m.set_shader_parameter("clock",now)

# A ball whose lumps are in the mesh, one metre across.
func ball(lumps:float)->ArrayMesh:
 var s:=SphereMesh.new()
 s.radius=.5
 s.height=1.
 s.radial_segments=14
 s.rings=8
 var data:=s.get_mesh_arrays()
 var at:PackedVector3Array=data[Mesh.ARRAY_VERTEX]
 for i in at.size():
  var p:=at[i]
  at[i]=p*(1.+lumps*(sin(6.*p.x+4.*p.y)+sin(7.*p.z-5.*p.y+1.)))
 data[Mesh.ARRAY_VERTEX]=at
 var out:=ArrayMesh.new()
 out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
 return out

# A wall unrolled: UV.x runs round it in radians and UV.y up it.
func wall(around:int,up:int)->ArrayMesh:
 var at:=PackedVector3Array()
 var uv:=PackedVector2Array()
 var ix:=PackedInt32Array()
 for j in up+1:
  for i in around+1:
   var u:=Vector2(TAU*i/around-PI,float(j)/up)
   uv.append(u)
   at.append(Vector3(u.x,u.y,0.))
   if i<around and j<up:
    var k:=j*(around+1)+i
    ix.append_array([k,k+1,k+around+2,k+around+2,k+around+1,k])
 var data:=[]
 data.resize(Mesh.ARRAY_MAX)
 data[Mesh.ARRAY_VERTEX]=at
 data[Mesh.ARRAY_TEX_UV]=uv
 data[Mesh.ARRAY_INDEX]=ix
 var out:=ArrayMesh.new()
 out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
 return out
