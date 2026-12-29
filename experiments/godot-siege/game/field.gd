# Native height field, sparse forest and central command post from the same battle.
extends Node3D
const shader=preload("res://field.gdshader")
var sun:DirectionalLight3D
var env:Environment
var trunks:=[]

func build_world(actors,fortress:=true)->void:
 env=Environment.new()
 env.background_mode=Environment.BG_COLOR
 env.background_color=Color("#34394a")
 env.ambient_light_source=Environment.AMBIENT_SOURCE_COLOR
 env.ambient_light_color=Color("#becde9")
 env.ambient_light_energy=0.61
 env.tonemap_mode=Environment.TONE_MAPPER_ACES
 env.tonemap_exposure=.89
 env.glow_enabled=true
 env.glow_blend_mode=Environment.GLOW_BLEND_MODE_ADDITIVE
 env.glow_intensity=.72
 env.glow_hdr_threshold=1.15
 env.glow_bloom=.0
 env.ssao_enabled=true
 env.ssao_radius=1.05
 env.ssao_intensity=1.35
 env.volumetric_fog_enabled=true
 env.volumetric_fog_density=0.0
 env.volumetric_fog_length=265.0
 env.volumetric_fog_detail_spread=1.1
 env.volumetric_fog_temporal_reprojection_enabled=false
 var e:=WorldEnvironment.new()
 e.environment=env
 add_child(e)
 sun=DirectionalLight3D.new()
 sun.light_color=Color("#f8ebe1")
 sun.light_energy=1.72
 sun.shadow_enabled=true
 sun.directional_shadow_max_distance=265
 sun.directional_shadow_mode=DirectionalLight3D.SHADOW_ORTHOGONAL
 sun.rotation_degrees=Vector3(-55,135,0)
 add_child(sun)
 await terrain(actors)
 forest(actors,not fortress)
 if not fortress:return
 var fort:=MeshInstance3D.new()
 fort.mesh=actors.mesh_for("cc")
 fort.position=Vector3(.5,0,.5)
 var mat:=StandardMaterial3D.new()
 mat.albedo_texture=actors.picture("cc")
 fort.material_override=mat
 add_child(fort)

func terrain(actors)->void:
 var h:=FileAccess.get_file_as_bytes(actors.folder+"terrain.bin").to_float32_array()
 var a:=PackedVector3Array()
 var normal:=PackedVector3Array()
 var ix:=PackedInt32Array()
 for j in 321:
  for i in 321:
   var p:=i+j*321
   a.push_back(Vector3(i-160,h[p],j-160))
   normal.push_back(Vector3(h[maxi(0,p-1)]-h[mini(p+1,h.size()-1)],2,h[maxi(0,p-321)]-h[mini(p+321,h.size()-1)]).normalized())
   if i<320 and j<320:ix.append_array([p,p+1,p+321,p+1,p+322,p+321])
 var b:=[]
 b.resize(Mesh.ARRAY_MAX)
 b[Mesh.ARRAY_VERTEX]=a
 b[Mesh.ARRAY_NORMAL]=normal
 b[Mesh.ARRAY_INDEX]=ix
 var geo:=ArrayMesh.new()
 geo.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,b)
 var node:=MeshInstance3D.new()
 node.mesh=geo
 var m:=ShaderMaterial.new()
 m.shader=shader
 m.set_shader_parameter("grass",tile(actors,"grass"))
 m.set_shader_parameter("dirt",tile(actors,"dirt"))
 m.set_shader_parameter("road",tile(actors,"cobble"))
 var bytes:=FileAccess.get_file_as_bytes(actors.folder+"splat.bin")
 m.set_shader_parameter("weights",ImageTexture.create_from_image(Image.create_from_data(768,768,false,Image.FORMAT_RGBA8,bytes)))
 node.material_override=m
 node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 add_child(node)

func tile(a,key:String)->Texture2D:
 var raw:=FileAccess.get_file_as_bytes(a.folder+key+".rgba")
 var width:=roundi(sqrt(raw.size()*.25))
 var img:=Image.create_from_data(width,width,false,Image.FORMAT_RGBA8,raw)
 img.generate_mipmaps()
 return ImageTexture.create_from_image(img)

func forest(actors,track:bool)->void:
 var forest_info:Array=actors.read_json("forest")
 actors.meshes["distant"]=actors.read_json("distant")
 var geo:ArrayMesh=actors.mesh_for("distant")
 var mat:=ShaderMaterial.new()
 mat.shader=preload("res://needles.gdshader")
 mat.set_shader_parameter("fir",tile(actors,"needles"))
 var cells:={}
 for tree in forest_info[1]:
  if tree[5]:continue
  var key:=Vector2i(floori(tree[0]/26.),floori(tree[2]/26.))
  if not cells.has(key):cells[key]=[]
  if track and absf(tree[0])<96. and absf(tree[2])<96.:
   tree.append(trunks.size())
   trunks.append(null)
  else:tree.append(-1)
  cells[key].append(tree)
 for list in cells.values():
  var m:=MultiMesh.new()
  m.transform_format=MultiMesh.TRANSFORM_3D
  m.mesh=geo
  m.instance_count=list.size()
  for i in list.size():
   var t:Array=list[i]
   var k:float=t[3]
   var turn:=Basis(Vector3.UP,t[4]).scaled(Vector3.ONE*k)
   var transform_at_tree:=Transform3D(turn,Vector3(t[0],t[1],t[2]))
   m.set_instance_transform(i,transform_at_tree)
   if t[-1]>=0:trunks[t[-1]]=[m,i,transform_at_tree]
  var inst:=MultiMeshInstance3D.new()
  inst.multimesh=m
  inst.material_override=mat
  add_child(inst)
