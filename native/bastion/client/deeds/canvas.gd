# What every painter of moves shares: layers of strokes the simulation library fills, and ground that remembers.
extends Node3D
const REMEMBERS:=38.
var world
var layers:Array[MultiMeshInstance3D]=[]
var clocks:Array[ShaderMaterial]=[]
var ground:=MeshInstance3D.new()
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
