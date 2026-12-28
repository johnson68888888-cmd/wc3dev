# The water of the sunken court. The simulation library places every stroke. This only uploads the lists and draws them.
extends Node3D
const SHEET=preload("res://deeds/sheet.gdshader")
const GOB=preload("res://deeds/gob.gdshader")
const CARD=preload("res://deeds/card.gdshader")
const DOME=preload("res://deeds/dome.gdshader")
const HALF=3.75
enum {GOBS,CURTAINS,MISTS,DROPS,HALOS,THREADS,STONES,SPEARS}
var world
var layers:Array[MultiMeshInstance3D]=[]
var clocks:Array[ShaderMaterial]=[]
var ground:=MeshInstance3D.new()
var soil:=ShaderMaterial.new()
var marks:ImageTexture
var domes:=[]
var whale:MeshInstance3D
var ready_:=false
var shown:=false

func prepare(host)->void:
 world=host

func land()->void:
 world.sim.ink_land(world.world_h,world.height_side)
 if ready_:relief()

func relief()->void:
 var img:=Image.create_from_data(world.height_side+1,world.height_side+1,false,Image.FORMAT_RF,world.world_h.to_byte_array())
 var map:=ImageTexture.create_from_image(img)
 for m in [soil,layers[CURTAINS].material_override]:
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

# A ball whose lumps are in the mesh, one metre across.
func ball()->ArrayMesh:
 var s:=SphereMesh.new()
 s.radius=.5
 s.height=1.
 s.radial_segments=14
 s.rings=8
 var data:=s.get_mesh_arrays()
 var at:PackedVector3Array=data[Mesh.ARRAY_VERTEX]
 for i in at.size():
  var p:=at[i]
  at[i]=p*(1.+.034*(sin(6.*p.x+4.*p.y)+sin(7.*p.z-5.*p.y+1.)))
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

# A bell, not an egg: below its waist it falls outwards to the ground.
func bell()->ArrayMesh:
 var s:=SphereMesh.new()
 s.radius=1.
 s.height=2.
 s.radial_segments=72
 s.rings=47
 var data:=s.get_mesh_arrays()
 var at:PackedVector3Array=data[Mesh.ARRAY_VERTEX]
 for i in at.size():
  var p:=at[i]*Vector3(2.5,HALF,2.5)
  var flat_:=Vector2(p.x,p.z)
  if p.y<0. and flat_.length()>.0001:flat_=flat_.normalized()*2.5*(1.+.0315*p.y*p.y)
  at[i]=Vector3(flat_.x,p.y,flat_.y)
 data[Mesh.ARRAY_VERTEX]=at
 var out:=ArrayMesh.new()
 out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES,data)
 return out

func build()->void:
 ready_=true
 layer(ball(),ink(GOB,2))
 layer(wall(192,14),ink(SHEET,3))
 for kind in 3:
  var m:=ink(CARD,4+kind)
  m.set_shader_parameter("kind",kind)
  layer(QuadMesh.new(),m)
 layer(QuadMesh.new(),ink(preload("res://deeds/thread.gdshader"),6))
 var rock:=ShaderMaterial.new()
 rock.shader=preload("res://hero/solid.gdshader")
 rock.set_shader_parameter("paint",world.picture("schist"))
 layer(world.mesh_for("schist"),rock,true)
 var shaft:=ShaderMaterial.new()
 shaft.shader=preload("res://deeds/shaft.gdshader")
 shaft.set_shader_parameter("paint",world.picture("tide-spear"))
 layer(world.mesh_for("tide-spear"),shaft,true)
 soil.shader=preload("res://deeds/ground.gdshader")
 soil.render_priority=1
 clocks.append(soil)
 var sheet:=PlaneMesh.new()
 sheet.size=Vector2(38,38)
 sheet.subdivide_width=75
 sheet.subdivide_depth=75
 ground.mesh=sheet
 ground.material_override=soil
 ground.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 ground.custom_aabb=layers[0].multimesh.custom_aabb
 add_child(ground)
 var shell:=bell()
 for i in 2:
  var node:=MeshInstance3D.new()
  node.mesh=shell
  node.material_override=ink(DOME,5)
  node.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
  add_child(node)
  domes.append(node)
 whale=MeshInstance3D.new()
 whale.mesh=world.mesh_for("tide-whale")
 whale.material_override=world.material_for("tide-whale",true,Vector3.ONE)
 whale.custom_aabb=AABB(Vector3(-20,-20,-20),Vector3(40,40,40))
 add_child(whale)
 relief()

func present(back:float,dt:float)->void:
 var busy:bool=world.sim.paint(back,dt,world.focus)
 if not busy:
  if shown:
   for node in layers:node.hide()
   for node in domes:node.hide()
   ground.hide()
   whale.hide()
   shown=false
  return
 if not ready_:build()
 shown=true
 var now:float=maxf(0.,world.current.step-back)*.05
 for m in clocks:m.set_shader_parameter("clock",now)
 for i in layers.size():world.upload(layers[i],world.sim.strokes(i))
 floor_marks()
 veils(world.sim.stroke_domes(),world.sim.stroke_dents())
 leviathan(world.sim.stroke_whale())
 var hit:Vector3=world.sim.stroke_jolt()
 if hit.z>.06:world.jolt(Vector2(hit.x,hit.y),minf(.75,hit.z)*1.4)

func floor_marks()->void:
 ground.show()
 var img:=Image.create_from_data(128,128,false,Image.FORMAT_RGBA8,world.sim.wet_map())
 if marks:marks.update(img)
 else:
  marks=ImageTexture.create_from_image(img)
  soil.set_shader_parameter("field",marks)
 soil.set_shader_parameter("corner",world.focus.round())
 var rows:PackedFloat32Array=world.sim.stroke_zones()
 var box:=PackedVector4Array()
 var way:=PackedVector4Array()
 var state:=PackedVector4Array()
 var n:=rows.size()/10
 for i in 10:
  var j:=i*10
  var on:=i<n
  box.append(Vector4(rows[j],rows[j+1],rows[j+4],rows[j+5]) if on else Vector4.ZERO)
  way.append(Vector4(rows[j+2],rows[j+3],rows[j+6],rows[j+7]) if on else Vector4.ZERO)
  state.append(Vector4(rows[j+8],rows[j+9],0,0) if on else Vector4.ZERO)
 soil.set_shader_parameter("box",box)
 soil.set_shader_parameter("way",way)
 soil.set_shader_parameter("state",state)
 soil.set_shader_parameter("zones",n)
 var r:PackedFloat32Array=world.sim.stroke_rift()
 soil.set_shader_parameter("rift",Vector4(r[0],r[1],r[4],r[5]))
 soil.set_shader_parameter("rift_way",Vector2(r[2],r[3]))
 soil.set_shader_parameter("shade",Vector4(r[6],r[7],r[8],r[9]))

func veils(rows:PackedFloat32Array,hits:PackedFloat32Array)->void:
 var used:=0
 for i in domes.size():
  var j:=i*8
  domes[i].visible=j<rows.size()
  if j>=rows.size():continue
  domes[i].position=Vector3(rows[j],rows[j+1]+2.9,rows[j+2])
  var up:=1.-pow(1.-clampf(rows[j+3]/.55,0.,1.),3.)
  var list:=PackedVector4Array()
  for k in 6:
   if k>=int(rows[j+5]):
    list.append(Vector4(0,1,0,0))
    continue
   var yaw:float=hits[used*2]
   var age:float=maxf(0.,hits[used*2+1])
   used+=1
   # It gives, springs back past its place and settles.
   var way:=Vector3(sin(yaw),-.25+.2*sin(yaw*5.+k),cos(yaw)).normalized()
   list.append(Vector4(way.x,way.y,way.z,exp(-age*4.5)*cos(age*15.)))
  var m:ShaderMaterial=domes[i].material_override
  m.set_shader_parameter("dents",list)
  m.set_shader_parameter("life",Vector2(-HALF+up*(HALF*2.+.6),.55+.45*maxf(.2,rows[j+4])))

func leviathan(w:PackedFloat32Array)->void:
 whale.visible=w[5]>=0.
 if not whale.visible:return
 var info:Dictionary=world.meshes["tide-whale"]
 whale.transform=Transform3D(Basis(Vector3.UP,w[3]-PI*.5)*Basis(Vector3.BACK,w[4]),Vector3(w[0],w[1],w[2]))
 # Under the ground it throws no shadow on it.
 whale.cast_shadow=GeometryInstance3D.SHADOW_CASTING_SETTING_ON if w[1]>-3. else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
 whale.material_override.set_shader_parameter("pose",clampf(w[5]/info.seconds,0.,1.)*(info.poses-1.))
